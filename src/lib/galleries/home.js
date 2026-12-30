// Single source of truth for the landing page (/) carousel.
//
// An ordered list of photos that already live in the gallery manifests, by
// `src`. The first entry is the opening frame. Nothing here is a new image
// file: `resolveHomePhotos` (index.js) looks each one up in its gallery and
// throws if it is gone, so a photo removed or renamed without updating this
// list fails loudly instead of leaving a hole in the landing page.
//
// One entry per line with no comments inside the array, like the gallery
// manifests, so manifest-io.js can rewrite it line by line.

export const picks = [
  '/live-music/A7400474-live-music.webp',
  '/engagement/A7409184-engagement.webp',
  '/bw/DSC05585-bw.webp',
  '/engagement/A7403286-engagement.webp',
  '/events/A7407745-events.webp',
  '/engagement/A7400789-engagement.webp',
  '/places/A7407476-places.webp',
  '/engagement/A7400465-engagement.webp',
  '/portraits/A7409449-portraits.webp',
  '/cars/A7408301-cars.webp',
  '/cars/A7409342-cars.webp',
  '/engagement/A7408909-engagement.webp',
  '/bw/A7202347-bw.webp',
  '/events/A7408052-events.webp',
  '/places/A7405233-places.webp',
  '/engagement/A7404306-engagement.webp',
  '/events/A7409291-events.webp',
  '/portraits/A7408315-portraits.webp',
  '/bw/A7202339-bw.webp',
  '/places/A7405906-places.webp',
  '/places/A7205014-places.webp',
  '/live-music/DSC02184-live-music.webp',
  '/live-music/RX704864-live-music.webp',
  '/places/A7407256-places.webp',
  '/bw/A7406696-bw.webp',
  '/sports/A7404155-sports.webp',
  '/sports/DSC02801-sports.webp',
  '/sports/DSC09815-sports.webp',
];
