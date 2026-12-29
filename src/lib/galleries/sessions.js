// Sessions split one gallery into sets, such as one per couple. The registry
// lists them; each manifest entry names its own in `session`.

export const sessionPhotos = (images, session) => images.filter((image) => image.session === session);

/** The gallery's sessions that have photos, in registry order, each with its `photos`. */
export const sessionsWithPhotos = ({ sessions = [] }, images) =>
  sessions
    .map((session) => ({ ...session, photos: sessionPhotos(images, session.slug) }))
    .filter(({ photos }) => photos.length > 0);

/**
 * The `src` of each entry whose tag does not suit the gallery: no session or an
 * unknown one where sessions exist, any session where they do not.
 */
export const untaggedPhotos = ({ sessions }, images) => {
  const known = sessions?.map((session) => session.slug);
  return images
    .filter(({ session }) => (known ? !known.includes(session) : session !== undefined))
    .map(({ src }) => src);
};
