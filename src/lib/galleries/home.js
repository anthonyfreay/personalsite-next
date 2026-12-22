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
  '/live/DSC05584-live.webp',
  '/people/A7403286-people.webp',
  '/places/A7206508-Edit-places.webp',
  '/cars/A7408301-cars.webp',
  '/events/A7408052-events.webp',
  '/sports/A7404155-sports.webp',
  '/bw/DSC05585-bw.webp',
  '/live/A7206554-live.webp',
  '/people/A7408315-people.webp',
  '/places/A7205014-places.webp',
  '/cars/A7409382-cars.webp',
  '/events/A7400997-events.webp',
  '/sports/DSC02801-sports.webp',
  '/bw/A7405350-bw.webp',
  '/live/DSC02184-live.webp',
  '/people/A7408909-people.webp',
  '/places/A7407256-places.webp',
  '/cars/A7409342-cars.webp',
  '/events/A7409291-events.webp',
  '/sports/DSC09815-sports.webp',
  '/bw/A7202339-bw.webp',
];
