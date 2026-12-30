import { useCallback, useEffect, useRef } from 'react';

import { isAtEnd, isForwardSwipe, wheelTravel } from './loop-gesture';

// Matches the .track fade in HomeCarousel.module.css.
const FADE_MS = 250;
const WHEEL_GESTURE_GAP_MS = 200;
const WHEEL_PIXELS = 40;

const isPortraitViewport = () => window.matchMedia('(orientation: portrait)').matches;

const isStripAtEnd = (track) =>
  isPortraitViewport()
    ? isAtEnd(track.scrollTop, track.scrollHeight - track.clientHeight)
    : isAtEnd(track.scrollLeft, track.scrollWidth - track.clientWidth);

/**
 * Going on past the last photo fades back to the opening view. A swipe or wheel
 * gesture counts only if it began with the strip already at its end, so the one
 * that arrives there never resets it.
 *
 * @param onRestart  called once the strip is back at its start
 * @returns `restartIfAtEnd()`, for arrows and keys; true if it took the press
 */
export default function useLoopToStart(trackRef, onRestart) {
  const restarting = useRef(false);
  const fadeTimer = useRef(0);

  const restart = useCallback(() => {
    const track = trackRef.current;
    if (restarting.current) return;
    restarting.current = true;

    const jump = () => {
      track.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      track.style.overflow = '';
      delete track.dataset.restarting;
      restarting.current = false;
      onRestart();
    };

    // Ends any momentum or bounce, which would otherwise carry on after the jump.
    track.style.overflow = 'hidden';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      jump();
      return;
    }
    track.dataset.restarting = 'true';
    fadeTimer.current = setTimeout(jump, FADE_MS);
  }, [trackRef, onRestart]);

  const restartIfAtEnd = useCallback(() => {
    if (!restarting.current && !isStripAtEnd(trackRef.current)) return false;
    restart();
    return true;
  }, [trackRef, restart]);

  useEffect(() => {
    const track = trackRef.current;
    let touch = null;
    let lastWheelAt = 0;
    let wheeled = null;

    const onTouchStart = (event) => {
      // A second finger means a pinch, not a swipe.
      const [finger] = event.touches;
      touch =
        event.touches.length === 1 && isStripAtEnd(track)
          ? { x: finger.clientX, y: finger.clientY }
          : null;
    };
    const onTouchEnd = (event) => {
      if (!touch) return;
      const [finger] = event.changedTouches;
      const swipe = { dx: finger.clientX - touch.x, dy: finger.clientY - touch.y };
      touch = null;
      if (isForwardSwipe({ portrait: isPortraitViewport(), ...swipe })) restart();
    };
    const onWheel = (event) => {
      if (event.ctrlKey) return;
      if (event.timeStamp - lastWheelAt > WHEEL_GESTURE_GAP_MS) {
        wheeled = isStripAtEnd(track) ? 0 : null;
      }
      lastWheelAt = event.timeStamp;
      if (wheeled === null) return;
      wheeled += wheelTravel({
        portrait: isPortraitViewport(),
        deltaX: event.deltaX,
        deltaY: event.deltaY,
      });
      if (wheeled < WHEEL_PIXELS) return;
      wheeled = null;
      restart();
    };

    const listeners = { touchstart: onTouchStart, touchend: onTouchEnd, wheel: onWheel };
    Object.entries(listeners).forEach(([type, listener]) =>
      track.addEventListener(type, listener, { passive: true })
    );
    return () => {
      clearTimeout(fadeTimer.current);
      Object.entries(listeners).forEach(([type, listener]) =>
        track.removeEventListener(type, listener)
      );
    };
  }, [trackRef, restart]);

  return restartIfAtEnd;
}
