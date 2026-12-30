// What counts as asking to go on past the last photo, kept apart from the DOM.

// The strip can rest a few pixels short of its end.
const END_SLACK_PIXELS = 8;
// Further than a finger wanders in a tap, short enough for a flick.
const SWIPE_PIXELS = 50;

export const isAtEnd = (scroll, maxScroll) => scroll >= maxScroll - END_SLACK_PIXELS;

/** Whether a finger that moved by (dx, dy) swiped onward along the strip. */
export const isForwardSwipe = ({ portrait, dx, dy }) => {
  const travel = portrait ? -dy : -dx;
  const across = portrait ? dx : dy;
  return travel >= SWIPE_PIXELS && travel > Math.abs(across);
};

/** How far a wheel event goes along the strip; positive is onward. */
export const wheelTravel = ({ portrait, deltaX, deltaY }) =>
  portrait || Math.abs(deltaY) > Math.abs(deltaX) ? deltaY : deltaX;
