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

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isPortraitViewport = () => window.matchMedia('(orientation: portrait)').matches;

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

  // Focus effect: the frame nearest the centre is full size and the rest shrink
  // away, packed against it with even gaps.
  //
  // This is script, not a CSS scroll-driven animation, because even gaps need
  // each frame to shift by the combined shrinkage of every frame between it and
  // the centre, which depends on their widths and which CSS cannot express.
  // A per-frame shift only closes the gap to the focused frame: the gap between
  // the second and third frames stays open by however much the second shrank.
  //
  // Only the content inside each <li> is transformed. Scroll-snap derives its
  // stops from the transformed geometry of the snapping box, so a transform on
  // the <li> itself moved the stops and frames rested off-centre.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const track = trackRef.current;
    const items = [...track.children];
    const targets = items.map((item) => item.firstElementChild);
    // The final "View galleries" frame keeps its size; it only takes the shift.
    const isFixedSize = items.map((item) => item.dataset.fixedSize === 'true');
    let geometry = [];
    let frameRequest = 0;

    // Layout positions along the scroll axis. The <li>s carry no transform, so
    // these never change while scrolling and are measured once per resize.
    const measure = () => {
      const portrait = isPortraitViewport();
      geometry = items.map((item) => ({
        start: portrait ? item.offsetTop : item.offsetLeft,
        size: portrait ? item.offsetHeight : item.offsetWidth,
      }));
    };

    const update = () => {
      frameRequest = 0;
      const portrait = isPortraitViewport();
      const scrollPosition = portrait ? track.scrollTop : track.scrollLeft;
      const viewSize = portrait ? track.clientHeight : track.clientWidth;
      let middle = scrollPosition + viewSize / 2;

      // In portrait the opening frame is top-aligned, not centred, so at the
      // start of the strip it is the focused frame although it is nowhere near
      // the middle. Slide the focus point from that frame's centre to the
      // plain middle as the strip scrolls to the second frame's snap position,
      // so the opening frame is full size at rest and hands over smoothly.
      if (portrait && geometry.length > 1) {
        const openingCentre = geometry[0].start + geometry[0].size / 2;
        const secondSnap = geometry[1].start + geometry[1].size / 2 - viewSize / 2;
        const startOffset = openingCentre - viewSize / 2;
        if (secondSnap > 0 && startOffset !== 0) {
          middle += startOffset * Math.max(0, 1 - scrollPosition / secondSnap);
        }
      }

      const frames = geometry.map((frame, index) => {
        const offset = frame.start + frame.size / 2 - middle;
        // Reaches 1 when the frame has fully left the view, as view() progress
        // does: symmetric around the middle whatever the frame's width.
        const distance = Math.min(1, Math.abs(offset) / (viewSize / 2 + frame.size / 2));
        const scale = isFixedSize[index] ? 1 : 1 - (1 - MIN_SCALE) * distance;
        return { offset, distance, scale, lost: (1 - scale) * frame.size };
      });

      // Walk outward from the centre on each side. A frame's shift is the
      // space lost by every frame nearer the centre; its own shrink is pinned
      // to the edge facing the centre, so it adds nothing to its own shift.
      const shifts = new Array(frames.length).fill(0);
      let lostSoFar = 0;
      for (let index = 0; index < frames.length; index += 1) {
        if (frames[index].offset <= 0) continue;
        shifts[index] = -lostSoFar;
        lostSoFar += frames[index].lost;
      }
      lostSoFar = 0;
      for (let index = frames.length - 1; index >= 0; index -= 1) {
        if (frames[index].offset > 0) continue;
        shifts[index] = lostSoFar;
        lostSoFar += frames[index].lost;
      }

      frames.forEach((frame, index) => {
        const target = targets[index];
        const afterMiddle = frame.offset > 0;
        const origin = portrait
          ? `50% ${afterMiddle ? '0%' : '100%'}`
          : `${afterMiddle ? '0%' : '100%'} 50%`;
        target.style.transformOrigin = origin;
        target.style.scale = String(frame.scale);
        target.style.translate = portrait ? `0 ${shifts[index]}px` : `${shifts[index]}px 0`;
        target.style.opacity = String(1 - (1 - MIN_OPACITY) * frame.distance);
      });
    };

    const requestUpdate = () => {
      if (!frameRequest) frameRequest = requestAnimationFrame(update);
    };
    const remeasure = () => {
      measure();
      requestUpdate();
    };

    remeasure();
    track.addEventListener('scroll', requestUpdate, { passive: true });
    const resizeObserver = new ResizeObserver(remeasure);
    resizeObserver.observe(track);
    return () => {
      track.removeEventListener('scroll', requestUpdate);
      resizeObserver.disconnect();
      cancelAnimationFrame(frameRequest);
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
      <div className={styles.root}>
        <ul
          ref={trackRef}
          className={styles.track}
          tabIndex={0}
          aria-label="Selected photographs"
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
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.src}
                  srcSet={srcSet}
                  sizes={sizes}
                  alt={photo.alt}
                  width={photo.width ?? DEFAULT_WIDTH}
                  height={photo.height ?? DEFAULT_HEIGHT}
                  className={styles.image}
                  // The opening frame and its neighbour are on screen at once;
                  // everything else waits until the strip is scrolled.
                  loading={index < 2 ? 'eager' : 'lazy'}
                  fetchPriority={index === 0 ? 'high' : undefined}
                  decoding="async"
                  draggable={false}
                />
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
