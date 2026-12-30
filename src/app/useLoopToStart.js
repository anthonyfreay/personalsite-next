import { useCallback, useEffect, useRef } from 'react';

import { isAtEnd, isForwardSwipe, wheelTravel } from './loop-gesture';
import { isPortraitViewport, prefersReducedMotion } from './viewport';

// Matches the .track fade in HomeCarousel.module.css.
const FADE_MS = 250;
const WHEEL_GESTURE_GAP_MS = 200;
const WHEEL_PIXELS = 40;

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
    if (prefersReducedMotion()) {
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
    let swallowing = false;

    const onTouchStart = (event) => {
      // A second finger means a pinch, not a swipe.
      const [finger] = event.touches;
      // Zoomed in, a drag is looking around the photo, not swiping on.
      const zoomed = window.visualViewport?.scale > 1.01;
      touch =
        event.touches.length === 1 && !zoomed && isStripAtEnd(track)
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
        swallowing = false;
      }
      lastWheelAt = event.timeStamp;
      // A trackpad's momentum outlasts the jump and would scroll on from the start.
      if (swallowing || restarting.current) {
        event.preventDefault();
        return;
      }
      if (wheeled === null) return;
      wheeled += wheelTravel({
        portrait: isPortraitViewport(),
        deltaX: event.deltaX,
        deltaY: event.deltaY,
      });
      if (wheeled < WHEEL_PIXELS) return;
      wheeled = null;
      swallowing = true;
      event.preventDefault();
      restart();
    };

    track.addEventListener('touchstart', onTouchStart, { passive: true });
    track.addEventListener('touchend', onTouchEnd, { passive: true });
    // Capture, so it runs before the carousel's own wheel mapping.
    track.addEventListener('wheel', onWheel, { capture: true, passive: false });
    return () => {
      clearTimeout(fadeTimer.current);
      track.removeEventListener('touchstart', onTouchStart);
      track.removeEventListener('touchend', onTouchEnd);
      track.removeEventListener('wheel', onWheel, { capture: true });
    };
  }, [trackRef, restart]);

  return restartIfAtEnd;
}
