import { SITE_URL, shareTitle } from '../constants.js';

/** Tab title, link preview and indexing for the page at `path`. */
function pageMetadata({ path, name, description, ogImage, listed }) {
  const url = `${SITE_URL}${path}`;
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

export const galleryMetadata = ({ slug, ...gallery }) =>
  pageMetadata({ path: `/${slug}`, ...gallery });

/** A session shows the gallery's preview card until it has its own. */
export const sessionMetadata = (gallery, session) =>
  pageMetadata({
    path: `/${gallery.slug}/${session.slug}`,
    name: session.label,
    description: `${session.label}. ${gallery.name} photography by Anthony Freay.`,
    ogImage: session.ogImage ?? gallery.ogImage,
    listed: gallery.listed,
  });
