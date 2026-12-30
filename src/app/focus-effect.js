// The landing carousel's focus effect as pure geometry, kept apart from the
// DOM so it can be reasoned about (and checked) on its own.
//
// Everywhere below, a context is { geometry, viewSize, portrait, fixedSize,
// maxScroll }: `geometry` is each frame's { start, size } along the scroll
// axis, and `fixedSize` marks frames that take the shift but never shrink.

// Frames shrink and fade as they leave the centre.
const MIN_SCALE = 0.35;
const MIN_OPACITY = 0.55;

/**
 * In portrait the opening frame is top-aligned, not centred, so at the start of
 * the strip it is the focused frame although it is nowhere near the middle.
 * The focus point slides from that frame's centre to the plain middle as the
 * strip scrolls to the second frame's snap position, so the opening frame is
 * full size at rest and hands over smoothly. This is that slide, or null where
 * there is none.
 */
const openingSlide = ({ geometry, viewSize, portrait }) => {
  if (!portrait || geometry.length < 2) return null;
  const offset = geometry[0].start + geometry[0].size / 2 - viewSize / 2;
  const until = geometry[1].start + geometry[1].size / 2 - viewSize / 2;
  return until > 0 && offset !== 0 ? { offset, until } : null;
};

/** The position along the strip that is in focus when scrolled to `scroll`. */
export const focusMiddle = (scroll, context) => {
  const slide = openingSlide(context);
  const middle = scroll + context.viewSize / 2;
  return slide ? middle + slide.offset * Math.max(0, 1 - scroll / slide.until) : middle;
};

/** The frame nearest the focus point. */
export const nearestToFocus = (scroll, context) => {
  const middle = focusMiddle(scroll, context);
  const distances = context.geometry.map(({ start, size }) => Math.abs(start + size / 2 - middle));
  return distances.indexOf(Math.min(...distances));
};

/**
 * How large, how far shifted and how faded each frame is when the strip is
 * scrolled to `scroll`.
 *
 * Frames shrink away from the centre, and each also shifts toward it by the
 * combined space lost by every frame between it and the centre (plus half its
 * own), so every gap stays the layout gap. CSS cannot express that shift: it
 * depends on other frames' widths.
 */
export const focusAt = (scroll, context) => {
  const { geometry, viewSize, fixedSize } = context;
  const middle = focusMiddle(scroll, context);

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
 * The scroll positions where the effect changes slope. It is linear between
 * them, so keyframes at just these positions reproduce it exactly.
 *
 * A slope changes where a frame's centre crosses the focus point, or where the
 * frame fully leaves the view, and where the opening slide ends.
 */
export const keyframeScrolls = (context) => {
  const { geometry, viewSize, maxScroll } = context;
  const slide = openingSlide(context);
  const slideEnd = slide ? Math.min(slide.until, maxScroll) : 0;
  const stops = new Set([0, slideEnd, maxScroll]);
  // The focus point moves linearly within each of these, but not across them.
  const segments = [[0, slideEnd], [slideEnd, maxScroll]];

  geometry.forEach(({ start, size }) => {
    const centre = start + size / 2;
    const reach = viewSize / 2 + size / 2;
    [centre - reach, centre, centre + reach].forEach((target) => {
      segments.forEach(([from, to]) => {
        const begin = focusMiddle(from, context);
        const span = focusMiddle(to, context) - begin;
        if (span === 0) return;
        const fraction = (target - begin) / span;
        if (fraction > 0 && fraction < 1) stops.add(from + (to - from) * fraction);
      });
    });
  });

  return [...stops].sort((a, b) => a - b);
};

// How close counts as there. Far less than the distance between two frames.
const END_SLACK_PIXELS = 100;

/** Whether the strip is scrolled as far back, or as far on, as it goes. */
export const stripEnds = (scroll, maxScroll) => ({
  atStart: scroll <= END_SLACK_PIXELS,
  atEnd: scroll >= maxScroll - END_SLACK_PIXELS,
});
