// Gallery manifests and the helpers shared by their consumers.
//
// Each manifest module exports the raw image list for one route. Consumers
// differ in what they need from it:
//   - route pages       -> `images` for JSON-LD (base src, no -hd)
//   - gallery components -> `withHd(...)` for rendering + lightbox
//   - generate-sitemap   -> `images` for <image:image> entries
//
// Keep the raw lists free of derived fields so each consumer opts in.

import { images as bw } from './bw.js';
import { images as liveMusic } from './live-music.js';
import { images as portraits } from './portraits.js';
import { images as cars } from './cars.js';
import { images as places } from './places.js';
import { images as events } from './events.js';
import { images as engagement } from './engagement.js';
import { images as sports } from './sports.js';
import { picks as homePicks } from './home.js';
import { galleries, findGallery } from './registry.js';

/**
 * Add the high-resolution variant path for an image list.
 *
 * Every gallery image ships as a base file plus an `-hd` sibling
 * (e.g. `/bw/x.webp` and `/bw/x-hd.webp`). The grid renders the base `src` and
 * only the lightbox uses `hdSrc`, at full size: with `images.unoptimized` there
 * is no downscaling step, so an `-hd` tile would be downloaded at full weight.
 */
export const withHd = (images) =>
  images.map((image) => ({
    ...image,
    hdSrc: image.src.replace(/(\.\w+)$/, '-hd$1'),
  }));

export {
  bw,
  liveMusic,
  portraits,
  cars,
  places,
  events,
  engagement,
  sports,
};

// Imports must be static for the bundler, so a new gallery needs its line here.
const manifests = { bw, 'live-music': liveMusic, portraits, cars, places, events, sports, engagement };

/** Route path -> image list, for every gallery, listed or not, in registry order. */
export const galleriesByRoute = Object.fromEntries(
  galleries.map(({ slug }) => [`/${slug}`, manifests[slug]])
);

/** Where a landing page photo leads: nowhere if its gallery is unlisted. */
export const galleryLink = ({ slug, label, listed }) => (listed ? { href: `/${slug}`, label } : null);

/**
 * The landing page photos: each `home.js` pick looked up in its gallery.
 * `sources` overrides the saved list, which is how the /curate preview shows
 * a selection that has not been saved yet.
 *
 * Returns manifest entries (with `hdSrc`) plus the `route` of the gallery they
 * came from and its `gallery` link (see `galleryLink`). Throws on a pick no gallery contains: `home.js` references photos
 * rather than owning them, so a removed or renamed photo must fail the build
 * instead of leaving a gap in the carousel.
 */
export const resolveHomePhotos = (sources = homePicks) => {
  const bySrc = new Map();
  for (const [route, entries] of Object.entries(galleriesByRoute)) {
    const gallery = galleryLink(findGallery(route.slice(1)));
    for (const entry of withHd(entries)) bySrc.set(entry.src, { ...entry, route, gallery });
  }
  return sources.map((src) => {
    const photo = bySrc.get(src);
    if (!photo) throw new Error(`home.js picks ${src}, which no gallery manifest contains`);
    return photo;
  });
};
