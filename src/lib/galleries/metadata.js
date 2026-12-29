import { SITE_URL, shareTitle } from '../constants.js';

/** Tab title, link preview and indexing for one gallery page. */
export function galleryMetadata({ slug, name, description, ogImage, listed }) {
  const url = `${SITE_URL}/${slug}`;
  const image = `${SITE_URL}${ogImage}`;
  return {
    title: `${name} | Anthony Freay`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: shareTitle(name),
      description,
      images: [{ url: image, width: 1200, height: 630 }],
      url,
    },
    twitter: { title: shareTitle(name), description, images: [image] },
    ...(listed ? {} : { robots: { index: false } }),
  };
}
