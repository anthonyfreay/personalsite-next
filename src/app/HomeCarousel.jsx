'use client';

import { useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import styles from './HomeCarousel.module.css';

// Manifest entries without dimensions are portrait: ImageGallery applies the
// same 1080x1620 default, so the two stay in step.
const DEFAULT_WIDTH = 1080;
const DEFAULT_HEIGHT = 1620;

// Pixel widths of the two files every photo ships as (add-photos writes the
// short edge at 450 / long edge at 675 for the base, 1080 / 1620 for -hd).
// With images.unoptimized there is no srcset to pick between them, so the
// carousel declares both and lets the browser choose by frame size and DPR.
const BASE_LONG_EDGE = 675;
const BASE_SHORT_EDGE = 450;
const HD_LONG_EDGE = 1620;
const HD_SHORT_EDGE = 1080;

// Frames shrink and fade as they leave the centre.
const MIN_SCALE = 0.35;
const MIN_OPACITY = 0.55;

const FRAME_HEIGHT_VH = 70;
// A landscape photo is width-limited. On a landscape screen 70vw leaves room
// for its neighbours; on a portrait screen it would be barely wider than the
// portrait photos around it, so it gets nearly the full width to stand apart.
const FRAME_MAX_WIDTH_LANDSCAPE_VW = 70;
const FRAME_MAX_WIDTH_PORTRAIT_VW = 92;

const describeFrame = (photo) => {
  const width = photo.width ?? DEFAULT_WIDTH;
  const height = photo.height ?? DEFAULT_HEIGHT;
  const isLandscape = width > height;
  const ratio = width / height;
  const heightBound = `${(FRAME_HEIGHT_VH * ratio).toFixed(2)}vh`;
  return {
    ratio,
    srcSet: [
      `${photo.src} ${isLandscape ? BASE_LONG_EDGE : BASE_SHORT_EDGE}w`,
      `${photo.hdSrc} ${isLandscape ? HD_LONG_EDGE : HD_SHORT_EDGE}w`,
    ].join(', '),
    // The landscape layout sizes a frame by height (capped by width); the
    // portrait layout sizes it by width (capped by height). Both bounds are in
    // `sizes` so the browser's pick matches what the CSS will render.
    sizes: [
      `(orientation: portrait) min(${FRAME_MAX_WIDTH_PORTRAIT_VW}vw, ${heightBound})`,
      `min(${FRAME_MAX_WIDTH_LANDSCAPE_VW}vw, ${heightBound})`,
    ].join(', '),
  };
};

// A photo fades in once it has loaded. Done on the DOM, not in React state: the
// image may already be loaded when the page hydrates (its `load` event long
// gone), and a flag in the markup lets the CSS hold the fade until it is set.
const markLoaded = (image) => { image.dataset.loaded = 'true'; };
const markIfLoaded = (image) => {
  // `complete` is also true for an image that already failed, which must be
  // revealed too or its alt text stays invisible.
  if (image?.complete) markLoaded(image);
};

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isPortraitViewport = () => window.matchMedia('(orientation: portrait)').matches;

// Sampling step when baking the focus effect into scroll-linked animations.
const SAMPLE_STEP_PX = 1;
// How far a simplified keyframe track may stray from the sampled one.
const SCALE_TOLERANCE = 0.0005;
const SHIFT_TOLERANCE_PX = 0.05;
const OPACITY_TOLERANCE = 0.002;

/**
 * The focus effect as a pure function of scroll position: how large, how far
 * shifted and how faded each frame is when the strip is scrolled to `scroll`.
 *
 * Frames shrink away from the centre, and each also shifts toward it by the
 * combined space lost by every frame between it and the centre (plus half its
 * own), so every gap stays the layout gap. CSS cannot express that shift: it
 * depends on other frames' widths.
 *
 * `geometry` is each frame's { start, size } along the scroll axis, `fixedSize`
 * marks frames that take the shift but never shrink.
 */
const focusAt = (scroll, { geometry, viewSize, portrait, fixedSize }) => {
  let middle = scroll + viewSize / 2;

  // In portrait the opening frame is top-aligned, not centred, so at the start
  // of the strip it is the focused frame although it is nowhere near the
  // middle. Slide the focus point from that frame's centre to the plain middle
  // as the strip scrolls to the second frame's snap position, so the opening
  // frame is full size at rest and hands over smoothly.
  if (portrait && geometry.length > 1) {
    const openingCentre = geometry[0].start + geometry[0].size / 2;
    const secondSnap = geometry[1].start + geometry[1].size / 2 - viewSize / 2;
    const startOffset = openingCentre - viewSize / 2;
    if (secondSnap > 0 && startOffset !== 0) {
      middle += startOffset * Math.max(0, 1 - scroll / secondSnap);
    }
  }

  const frames = geometry.map((frame, index) => {
    const offset = frame.start + frame.size / 2 - middle;
    // Reaches 1 when the frame has fully left the view, as view() progress
    // does: symmetric around the middle whatever the frame's width.
    const distance = Math.min(1, Math.abs(offset) / (viewSize / 2 + frame.size / 2));
    const scale = fixedSize[index] ? 1 : 1 - (1 - MIN_SCALE) * distance;
    return { offset, distance, scale, lost: (1 - scale) * frame.size };
  });

  // Walk outward from the centre on each side. Scaling about the frame's
  // centre frees (1 - scale) / 2 of its size on each side; pinning the edge
  // that faces the centre means shifting by that half, on top of the space
  // lost by every nearer frame.
  const shifts = new Array(frames.length).fill(0);
  let lostSoFar = 0;
  for (let index = 0; index < frames.length; index += 1) {
    if (frames[index].offset <= 0) continue;
    shifts[index] = -(lostSoFar + frames[index].lost / 2);
    lostSoFar += frames[index].lost;
  }
  lostSoFar = 0;
  for (let index = frames.length - 1; index >= 0; index -= 1) {
    if (frames[index].offset > 0) continue;
    shifts[index] = lostSoFar + frames[index].lost / 2;
    lostSoFar += frames[index].lost;
  }

  return frames.map((frame, index) => ({
    scale: frame.scale,
    shift: shifts[index],
    opacity: 1 - (1 - MIN_OPACITY) * frame.distance,
  }));
};

/**
 * Drop sampled points that lie on the line between their neighbours. The
 * effect is piecewise linear in scroll, so this keeps only its kinks and turns
 * thousands of samples into a handful of keyframes per frame.
 */
const simplify = (points) => {
  const kept = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    const last = kept[kept.length - 1];
    const next = points[i + 1];
    const t = (points[i].offset - last.offset) / (next.offset - last.offset);
    const lerp = (key) => last[key] + (next[key] - last[key]) * t;
    const onLine =
      Math.abs(points[i].scale - lerp('scale')) <= SCALE_TOLERANCE &&
      Math.abs(points[i].shift - lerp('shift')) <= SHIFT_TOLERANCE_PX &&
      Math.abs(points[i].opacity - lerp('opacity')) <= OPACITY_TOLERANCE;
    if (!onLine) kept.push(points[i]);
  }
  kept.push(points[points.length - 1]);
  return kept;
};

export default function HomeCarousel({ photos }) {
  const trackRef = useRef(null);

  // The frame whose centre is nearest the middle of the track.
  const currentIndex = useCallback(() => {
    const track = trackRef.current;
    const frames = [...track.children];
    const bounds = track.getBoundingClientRect();
    const portrait = isPortraitViewport();
    const middle = portrait ? bounds.top + bounds.height / 2 : bounds.left + bounds.width / 2;
    let nearest = 0;
    let nearestDistance = Infinity;
    frames.forEach((frame, index) => {
      const rect = frame.getBoundingClientRect();
      const centre = portrait ? rect.top + rect.height / 2 : rect.left + rect.width / 2;
      const distance = Math.abs(centre - middle);
      if (distance < nearestDistance) {
        nearest = index;
        nearestDistance = distance;
      }
    });
    return nearest;
  }, []);

  const step = useCallback(
    (direction) => {
      const frames = [...trackRef.current.children];
      const target = frames[currentIndex() + direction];
      if (!target) return;
      target.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        inline: 'center',
        block: 'center',
      });
    },
    [currentIndex]
  );

  // Focus effect (see focusAt). Two ways to apply it:
  //
  //   - Scroll-linked animations, where supported. The whole effect is baked
  //     into keyframes once and driven by the scroll position on the
  //     compositor, so it stays locked to the scroll. A scroll handler cannot
  //     do that on iOS: Safari scrolls off the main thread, the handler's
  //     positions arrive a frame or two stale, and a fast swipe visibly jitters.
  //   - A scroll handler, as the fallback.
  //
  // Only the content inside each <li> is transformed. Scroll-snap derives its
  // stops from the transformed geometry of the snapping box, so a transform on
  // the <li> itself moved the stops and frames rested off-centre.
  useEffect(() => {
    const track = trackRef.current;
    // Until this is set the neighbours are hidden (see .track in the CSS), so
    // they never show at full size before their real size is known. Set on
    // every path out of this effect, or they would stay hidden.
    const markReady = () => { track.dataset.ready = 'true'; };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      markReady();
      return undefined;
    }

    const items = [...track.children];
    const targets = items.map((item) => item.firstElementChild);
    // The final "View galleries" frame keeps its size; it only takes the shift.
    const fixedSize = items.map((item) => item.dataset.fixedSize === 'true');
    const canLinkToScroll =
      typeof ScrollTimeline !== 'undefined' && typeof Element.prototype.animate === 'function';

    let context = null;
    let animations = [];
    let frameRequest = 0;

    // Layout positions along the scroll axis. The <li>s carry no transform, so
    // these never change while scrolling and are measured once per resize.
    const measure = () => {
      const portrait = isPortraitViewport();
      context = {
        portrait,
        fixedSize,
        viewSize: portrait ? track.clientHeight : track.clientWidth,
        maxScroll: portrait
          ? track.scrollHeight - track.clientHeight
          : track.scrollWidth - track.clientWidth,
        geometry: items.map((item) => ({
          start: portrait ? item.offsetTop : item.offsetLeft,
          size: portrait ? item.offsetHeight : item.offsetWidth,
        })),
      };
    };

    const apply = (target, { scale, shift, opacity }) => {
      target.style.scale = String(scale);
      target.style.translate = context.portrait ? `0 ${shift}px` : `${shift}px 0`;
      target.style.opacity = String(opacity);
    };

    const clearAnimations = () => {
      animations.forEach((animation) => animation.cancel());
      animations = [];
    };

    const bake = () => {
      const timeline = new ScrollTimeline({
        source: track,
        axis: context.portrait ? 'y' : 'x',
      });
      const samples = [];
      for (let at = 0; ; at += SAMPLE_STEP_PX) {
        const position = Math.min(at, context.maxScroll);
        samples.push({ offset: position / context.maxScroll, states: focusAt(position, context) });
        if (position === context.maxScroll) break;
      }

      targets.forEach((target, index) => {
        // Inline styles from the fallback would stack with the animation.
        target.style.scale = '';
        target.style.translate = '';
        target.style.opacity = '';
        const keyframes = simplify(
          samples.map(({ offset, states }) => ({ offset, ...states[index] }))
        ).map(({ offset, scale, shift, opacity }) => ({
          offset,
          scale: String(scale),
          translate: context.portrait ? `0 ${shift}px` : `${shift}px 0`,
          opacity: String(opacity),
        }));
        animations.push(target.animate(keyframes, { timeline, fill: 'both', easing: 'linear' }));
      });
    };

    const update = () => {
      frameRequest = 0;
      const scroll = context.portrait ? track.scrollTop : track.scrollLeft;
      focusAt(scroll, context).forEach((state, index) => apply(targets[index], state));
    };

    const requestUpdate = () => {
      if (animations.length === 0 && !frameRequest) frameRequest = requestAnimationFrame(update);
    };

    const rebuild = () => {
      clearAnimations();
      measure();
      if (canLinkToScroll && context.maxScroll > 0) bake();
      else requestUpdate();
    };

    rebuild();
    // The first sizes are in place (baked animations apply immediately; the
    // fallback applies them on its next frame), so the neighbours can appear.
    requestAnimationFrame(markReady);
    track.addEventListener('scroll', requestUpdate, { passive: true });
    const resizeObserver = new ResizeObserver(rebuild);
    resizeObserver.observe(track);
    return () => {
      track.removeEventListener('scroll', requestUpdate);
      resizeObserver.disconnect();
      cancelAnimationFrame(frameRequest);
      clearAnimations();
    };
  }, []);

  // A mouse wheel only produces vertical deltas, which would otherwise be
  // swallowed by a track that scrolls sideways. React's onWheel is passive, so
  // this needs a native listener to be allowed to preventDefault.
  //
  // The decision is made once per gesture, from its first event. A trackpad
  // swipe is a stream of events, and its momentum tail and a reversal often
  // carry a larger vertical than horizontal delta; deciding per event meant
  // the script took over halfway through a native swipe and fought the
  // browser's own scrolling and snapping, which showed as a jump back.
  useEffect(() => {
    const track = trackRef.current;
    const GESTURE_GAP_MS = 200;
    let lastWheelAt = 0;
    let remapGesture = false;
    const onWheel = (event) => {
      // Trackpad pinch and Ctrl+wheel arrive as wheel events and mean zoom.
      if (event.ctrlKey) return;
      const startsGesture = event.timeStamp - lastWheelAt > GESTURE_GAP_MS;
      lastWheelAt = event.timeStamp;
      if (startsGesture) {
        remapGesture =
          !isPortraitViewport() && Math.abs(event.deltaY) > Math.abs(event.deltaX);
      }
      if (!remapGesture) return;
      event.preventDefault();
      track.scrollBy({ left: event.deltaY });
    };
    track.addEventListener('wheel', onWheel, { passive: false });
    return () => track.removeEventListener('wheel', onWheel);
  }, []);

  const onKeyDown = (event) => {
    // Modified arrows belong to the browser (Back and Forward, for one).
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      step(1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      step(-1);
    }
  };

  return (
    <>
      {/*
        The scroll lock lives here, not in the page: only the carousel scrolls,
        never the document, and /curate/preview renders this component too.

        Server-rendered so it is in effect on the very first paint. Doing this
        from a useEffect (as it once was) applied `position: fixed` to <body>
        after hydration and shifted the whole page: CLS 0.41 on this route.
        React removes this <style> on navigation away, so the lock is scoped
        to the route without any cleanup code.
      */}
      <style>{`
        html, body {
          overflow: hidden;
          overscroll-behavior: none;
          height: 100%;
        }
      `}</style>
      {/* Without script nothing would ever reveal the hidden neighbours. */}
      <noscript>
        <style>{'[data-carousel] > li, [data-carousel] img { opacity: 1 !important; }'}</style>
      </noscript>
      <div className={styles.root}>
        <ul
          ref={trackRef}
          className={styles.track}
          tabIndex={0}
          aria-label="Selected photographs"
          data-carousel
          onKeyDown={onKeyDown}
          style={{
            '--frame-height': `${FRAME_HEIGHT_VH}dvh`,
            '--frame-max-width-landscape': `${FRAME_MAX_WIDTH_LANDSCAPE_VW}vw`,
            '--frame-max-width-portrait': `${FRAME_MAX_WIDTH_PORTRAIT_VW}vw`,
          }}
        >
          {photos.map((photo, index) => {
            const { ratio, srcSet, sizes } = describeFrame(photo);
            return (
              <li key={photo.src} className={styles.frame} style={{ '--ratio': ratio }}>
                {/*
                  The wrapper is what the focus effect transforms and fades;
                  the image inside fades on load. Separate elements because a
                  running animation overrides a CSS opacity on the same one.
                  It also carries the photo's dominant colour, so a frame that
                  has not loaded yet is a block of the right colour, not a hole.
                */}
                <span className={styles.photo} style={{ backgroundColor: photo.color }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    ref={markIfLoaded}
                    onLoad={(event) => markLoaded(event.currentTarget)}
                    onError={(event) => markLoaded(event.currentTarget)}
                    src={photo.src}
                    srcSet={srcSet}
                    sizes={sizes}
                    alt={photo.alt}
                    width={photo.width ?? DEFAULT_WIDTH}
                    height={photo.height ?? DEFAULT_HEIGHT}
                    className={styles.image}
                    // The opening frame is the page's main image, so it must be
                    // visible from the first paint rather than waiting on script.
                    data-fade={index > 0 ? 'true' : undefined}
                    // The opening frame and its neighbour are on screen at once;
                    // everything else waits until the strip is scrolled.
                    loading={index < 2 ? 'eager' : 'lazy'}
                    fetchPriority={index === 0 ? 'high' : undefined}
                    decoding="async"
                    draggable={false}
                  />
                </span>
              </li>
            );
          })}
          <li className={`${styles.frame} ${styles.endFrame}`} data-fixed-size="true">
            <Link href="/work" className={styles.endLink}>
              View galleries <span aria-hidden="true">&rarr;</span>
            </Link>
          </li>
        </ul>

        <button
          type="button"
          className={`${styles.arrow} ${styles.arrowPrevious}`}
          aria-label="Previous photo"
          onClick={() => step(-1)}
        >
          <span aria-hidden="true">&larr;</span>
        </button>
        <button
          type="button"
          className={`${styles.arrow} ${styles.arrowNext}`}
          aria-label="Next photo"
          onClick={() => step(1)}
        >
          <span aria-hidden="true">&rarr;</span>
        </button>
      </div>
    </>
  );
}
