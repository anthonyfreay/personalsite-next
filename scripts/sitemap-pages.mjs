import { listedGalleries } from '../src/lib/galleries/registry.js';
import { sessionsWithPhotos } from '../src/lib/galleries/sessions.js';

/**
 * The sitemap's gallery pages, each with the `slug` of its gallery and the
 * photos it shows. A gallery split into sessions lists none itself: each
 * session is its own page and holds its photos.
 */
export const galleryPages = (list, imagesByRoute) =>
  listedGalleries(list).flatMap((gallery) => {
    const route = `/${gallery.slug}`;
    const images = imagesByRoute[route];
    if (!gallery.sessions) return [{ route, slug: gallery.slug, images }];
    return [
      { route, slug: gallery.slug, images: [] },
      ...sessionsWithPhotos(gallery, images).map((session) => ({
        route: `${route}/${session.slug}`,
        slug: gallery.slug,
        images: session.photos,
      })),
    ];
  });
