'use client';

import { useCallback, useEffect, useRef, useState, useLayoutEffect } from 'react';
import Link from 'next/link';
import { FooterLine } from '@/components/SiteRule';
import { focusAt, keyframeScrolls, nearestToFocus, stripEnds } from './focus-effect';
import { photoClickIntent } from './photo-click';
import useLoopToStart from './useLoopToStart';
import { isPortraitViewport, prefersReducedMotion } from './viewport';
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
      // Upright screens also cap the height so the next photo peeks: keep in
      // step with --peek-limit in the CSS.
      `(orientation: portrait) min(${FRAME_MAX_WIDTH_PORTRAIT_VW}vw, ${heightBound}, calc((80vh - 7.5rem) * ${ratio.toFixed(4)}))`,
      `min(${FRAME_MAX_WIDTH_LANDSCAPE_VW}vw, ${heightBound})`,
    ].join(', '),
  };
};

// Layout positions along the scroll axis. The <li>s carry no transform, so
// these never change while scrolling.
const measureStrip = (track, portrait) => ({
  portrait,
  viewSize: portrait ? track.clientHeight : track.clientWidth,
  maxScroll: portrait
    ? track.scrollHeight - track.clientHeight
    : track.scrollWidth - track.clientWidth,
  geometry: [...track.children].map((item) => ({
    start: portrait ? item.offsetTop : item.offsetLeft,
    size: portrait ? item.offsetHeight : item.offsetWidth,
  })),
});

// A photo fades in once it has loaded. Done on the DOM, not in React state: the
// image may already be loaded when the page hydrates (its `load` event long
// gone), and a flag in the markup lets the CSS hold the fade until it is set.
const markLoaded = (image) => { image.dataset.loaded = 'true'; };
const markIfLoaded = (image) => {
  // `complete` is also true for an image that already failed, which must be
  // revealed too or its alt text stays invisible.
  if (image?.complete) markLoaded(image);
};

// How long the strip must be still before an arrow step counts as finished.
// Timed rather than `scrollend`, which older Safari lacks.
const STEP_SETTLE_MS = 150;

// How long the strip must be still before its photo is noted for Back.
const REMEMBER_SETTLE_MS = 500;

// A held arrow key repeats about 30 times a second, and each step restarts the
// smooth scroll: taking them all left the strip stalled far behind its target,
// then racing to it on release.
const HELD_KEY_STEP_MS = 250;

// Phones, tablets and upright windows only fade. Resizing could not be kept
// steady on iOS: the photo being scrolled to jumped, slid or shook.
const isFadeOnlyViewport = () =>
  window.matchMedia('(orientation: portrait), (pointer: coarse)').matches;

export default function HomeCarousel({ photos }) {
  const trackRef = useRef(null);
  // Where an arrow step is heading. A second press during a smooth scroll must
  // count from there: the scroll position has barely moved yet.
  const pendingIndex = useRef(null);
  const settleTimer = useRef(0);
  // At the start there is nothing before; at the end "next" loops round. The
  // page opens on the first frame.
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  // Only the arrows use this, and they exist on landscape screens alone.
  const markEnds = useCallback(() => {
    const track = trackRef.current;
    // Leaving the page resizes the strip to nothing, and the observer reports
    // that after React has cleared the ref.
    if (!track) return;
    const ends = stripEnds(track.scrollLeft, track.scrollWidth - track.clientWidth);
    setAtStart(ends.atStart);
    setAtEnd(ends.atEnd);
  }, []);

  const settleLater = useCallback(() => {
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      pendingIndex.current = null;
      markEnds();
    }, STEP_SETTLE_MS);
  }, [markEnds]);

  // The frame in focus, judged as the focus effect judges it.
  const currentIndex = useCallback(() => {
    const track = trackRef.current;
    const portrait = isPortraitViewport();
    const scroll = portrait ? track.scrollTop : track.scrollLeft;
    return nearestToFocus(scroll, measureStrip(track, portrait));
  }, []);

  const scrollToFrame = useCallback(
    (next) => {
      const frames = [...trackRef.current.children];
      const target = frames[next];
      if (!target) return;
      pendingIndex.current = next;
      settleLater();
      // Known from where the step is heading, so an arrow fades as the strip
      // moves and not after it has stopped.
      setAtStart(next === 0);
      setAtEnd(next === frames.length - 1);
      target.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        inline: 'center',
        block: 'center',
      });
    },
    [settleLater]
  );

  // Where an arrow step is heading, else the frame in focus now.
  const targetIndex = useCallback(() => pendingIndex.current ?? currentIndex(), [currentIndex]);

  const step = useCallback(
    (direction) => scrollToFrame(targetIndex() + direction),
    [targetIndex, scrollToFrame]
  );

  // Noted on this history entry, so Back returns to the photo last looked at.
  const rememberFrame = useCallback((index) => {
    const homeFrame = trackRef.current.children[index].dataset.src;
    window.history.replaceState({ ...window.history.state, homeFrame }, '');
  }, []);

  // The photo in focus opens its gallery; a neighbour is brought into focus.
  const onPhotoClick = (event, index) => {
    const intent = photoClickIntent(event, index, targetIndex());
    if (intent === 'centre') {
      event.preventDefault();
      scrollToFrame(index);
    } else if (intent === 'open') {
      rememberFrame(index);
    }
  };

  // Before paint, and before the effects that measure the strip.
  useLayoutEffect(() => {
    const remembered = window.history.state?.homeFrame;
    if (!remembered) return;
    [...trackRef.current.children]
      .find((frame) => frame.dataset.src === remembered)
      ?.scrollIntoView({ behavior: 'instant', inline: 'center', block: 'center' });
  }, []);

  // Only the frame in focus shows its gallery name and can be tabbed to.
  // Focus moves with it, so a keyboard user is never left on a photo gone by.
  useEffect(() => {
    const track = trackRef.current;
    let frameRequest = 0;
    let rememberTimer = 0;
    const markCurrent = () => {
      frameRequest = 0;
      const current = targetIndex();
      const hadFocus = track.contains(document.activeElement) && document.activeElement !== track;
      [...track.children].forEach((frame, index) => {
        const link = frame.querySelector('a');
        frame.toggleAttribute('data-current', index === current);
        if (!link) return;
        link.tabIndex = index === current ? 0 : -1;
        if (index === current && hadFocus) link.focus({ preventScroll: true });
      });
    };
    const requestMark = () => {
      frameRequest ||= requestAnimationFrame(markCurrent);
      // Only once the strip is still: Safari limits how often history can change.
      clearTimeout(rememberTimer);
      rememberTimer = setTimeout(() => rememberFrame(currentIndex()), REMEMBER_SETTLE_MS);
    };
    markCurrent();
    track.addEventListener('scroll', requestMark, { passive: true });
    const resizeObserver = new ResizeObserver(requestMark);
    resizeObserver.observe(track);
    return () => {
      track.removeEventListener('scroll', requestMark);
      resizeObserver.disconnect();
      cancelAnimationFrame(frameRequest);
      clearTimeout(rememberTimer);
    };
  }, [currentIndex, targetIndex, rememberFrame]);

  const onRestart = useCallback(() => {
    pendingIndex.current = null;
    markEnds();
  }, [markEnds]);
  const restartIfAtEnd = useLoopToStart(trackRef, onRestart);

  // The arrow and arrow key for "next". A held key stops at the last photo.
  const stepForward = useCallback(
    (held = false) => {
      if (!held && restartIfAtEnd()) return;
      step(1);
    },
    [restartIfAtEnd, step]
  );

  // Scrolling keeps a step pending; the visitor taking over by hand ends it.
  useEffect(() => {
    const track = trackRef.current;
    const onScroll = () => {
      // An arrow step has already set the arrows; only a hand scroll is read.
      if (pendingIndex.current !== null) settleLater();
      else markEnds();
    };
    // The browser may restore a scroll position, and a resize moves the ends.
    markEnds();
    const resizeObserver = new ResizeObserver(markEnds);
    resizeObserver.observe(track);
    const takeOver = () => { pendingIndex.current = null; };
    const manualInputs = ['wheel', 'pointerdown', 'touchstart'];
    track.addEventListener('scroll', onScroll, { passive: true });
    manualInputs.forEach((type) => track.addEventListener(type, takeOver, { passive: true }));
    return () => {
      clearTimeout(settleTimer.current);
      resizeObserver.disconnect();
      track.removeEventListener('scroll', onScroll);
      manualInputs.forEach((type) => track.removeEventListener(type, takeOver));
    };
  }, [markEnds, settleLater]);

  // Focus effect (see focusAt). Two ways to apply it:
  //
  //   - Scroll-linked animations, where supported. The whole effect is baked
  //     into keyframes once and driven by the scroll position on the
  //     compositor, so it stays locked to the scroll.
  //   - A scroll handler, as the fallback. It trails a fast swipe by a frame or
  //     two on iOS, which scrolls off the main thread.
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

    if (prefersReducedMotion()) {
      markReady();
      return undefined;
    }

    const items = [...track.children];
    const targets = items.map((item) => item.firstElementChild);
    const canLinkToScroll =
      typeof ScrollTimeline !== 'undefined' &&
      typeof Element.prototype.animate === 'function';

    let context = null;
    let animations = [];
    let frameRequest = 0;

    const measure = () => {
      context = { ...measureStrip(track, isPortraitViewport()), fadeOnly: isFadeOnlyViewport() };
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
      const stops = keyframeScrolls(context);
      const states = stops.map((scroll) => focusAt(scroll, context));

      targets.forEach((target, index) => {
        // Inline styles from the fallback would stack with the animation.
        target.style.scale = '';
        target.style.translate = '';
        target.style.opacity = '';
        const keyframes = stops.map((scroll, stop) => {
          const { scale, shift, opacity } = states[stop][index];
          return {
            offset: scroll / context.maxScroll,
            scale: String(scale),
            translate: context.portrait ? `0 ${shift}px` : `${shift}px 0`,
            opacity: String(opacity),
          };
        });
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
      // Already prevented: the loop back is swallowing the rest of a gesture.
      if (event.ctrlKey || event.defaultPrevented) return;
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

  // On the window, not the strip, so the arrows work without focusing it first
  // and keep working after an on-screen arrow has taken the focus.
  useEffect(() => {
    let lastStepAt = 0;
    const onKeyDown = (event) => {
      // Modified arrows belong to the browser (Back and Forward, for one).
      if (event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
      const backward = event.key === 'ArrowLeft' || event.key === 'ArrowUp';
      if (!forward && !backward) return;
      event.preventDefault();
      // Repeats are paced; separate presses all count.
      if (event.repeat && event.timeStamp - lastStepAt < HELD_KEY_STEP_MS) return;
      lastStepAt = event.timeStamp;
      if (forward) stepForward(event.repeat);
      else step(-1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step, stepForward]);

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
        @layer base {
          html, body {
            overflow: hidden;
            overscroll-behavior: none;
            height: 100%;
          }
        }
      `}</style>
      {/* Without script nothing would ever reveal the hidden neighbours. */}
      <noscript>
        <style>{'@layer base { [data-carousel] > li, [data-carousel] img { opacity: 1 !important; pointer-events: auto !important; } }'}</style>
      </noscript>
      <div className={styles.root}>
        <ul
          ref={trackRef}
          className={styles.track}
          tabIndex={0}
          aria-label="Selected photographs"
          data-carousel
          style={{
            // Short windows give up photo height so the footer stays clear of it.
            // The stylesheet zeroes the room where there is no footer, and on
            // upright screens also caps the height so the next photo shows.
            '--frame-height': `min(${FRAME_HEIGHT_VH}dvh, 100dvh - var(--footer-room, 9rem), var(--peek-limit, 100dvh))`,
            '--frame-max-width-landscape': `${FRAME_MAX_WIDTH_LANDSCAPE_VW}vw`,
            '--frame-max-width-portrait': `${FRAME_MAX_WIDTH_PORTRAIT_VW}vw`,
          }}
        >
          {photos.map((photo, index) => {
            const { ratio, srcSet, sizes } = describeFrame(photo);
            const image = (
              // eslint-disable-next-line @next/next/no-img-element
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
            );
            return (
              <li
                key={photo.src}
                data-src={photo.src}
                className={styles.frame}
                style={{ '--ratio': ratio }}
              >
                {/*
                  The wrapper is what the focus effect transforms and fades;
                  the image inside fades on load. Separate elements because a
                  running animation overrides a CSS opacity on the same one.
                  It also carries the photo's dominant colour, so a frame that
                  has not loaded yet is a block of the right colour, not a hole.
                */}
                <span className={styles.photo} style={{ backgroundColor: photo.color }}>
                  {photo.gallery ? (
                    <Link
                      href={photo.gallery.href}
                      className={styles.link}
                      tabIndex={index === 0 ? 0 : -1}
                      draggable={false}
                      onClick={(event) => onPhotoClick(event, index)}
                    >
                      {image}
                      <span className={styles.galleryName}>{photo.gallery.label}</span>
                    </Link>
                  ) : (
                    image
                  )}
                </span>
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          className={`${styles.arrow} ${styles.arrowPrevious}`}
          aria-label="Previous photo"
          // Firefox restores a button's enabled state across reloads, which then
          // disagrees with the server's markup. This stops it.
          autoComplete="off"
          onClick={() => step(-1)}
          disabled={atStart}
        >
          <span aria-hidden="true">&larr;</span>
        </button>
        <button
          type="button"
          className={`${styles.arrow} ${styles.arrowNext}`}
          aria-label={atEnd ? 'Back to the first photo' : 'Next photo'}
          onClick={() => stepForward()}
        >
          <span aria-hidden="true">&rarr;</span>
        </button>

        {/* Desktop only: phones drop it (see the stylesheet). */}
        <FooterLine className={styles.fixedFooter} copyrightHolder="Anthony Freay" />
      </div>
    </>
  );
}
