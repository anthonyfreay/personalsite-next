'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { sessionMetadata } from '@/lib/galleries/metadata';
import { findGallery } from '@/lib/galleries/registry';
import PhotoLightbox from './PhotoLightbox';
import workStyles from '@/app/work/WorkClient.module.css';
import styles from './SessionCards.module.css';

/**
 * One card per session, labelled like /work, showing each session's first photo
 * whole, and the viewer for whichever session the address names.
 *
 * A card changes the address without loading the session's page, so the cards
 * stay behind the viewer. Loading it removed them before the viewer was up.
 * The page itself still serves anyone arriving by that address.
 */
export default function SessionCards({ path, sessions }) {
  const pathname = usePathname();
  const active = sessions.find(({ slug }) => pathname === `${path}/${slug}`);

  // The address changes without a page load, so Next leaves the title and the
  // canonical link, which phones share, on the gallery's. Each is put back only
  // if it is still ours: another page may have set its own by then.
  useEffect(() => {
    if (!active) return undefined;
    const { title, alternates } = sessionMetadata(findGallery(path.slice(1)), active);
    const link = document.querySelector('link[rel="canonical"]');
    const previous = { title: document.title, canonical: link?.href };
    document.title = title;
    if (link) link.href = alternates.canonical;
    return () => {
      if (document.title === title) document.title = previous.title;
      if (link?.href === alternates.canonical) link.href = previous.canonical;
    };
  }, [active, path]);

  const open = (event, href) => {
    // Leave "open in a new tab" and the like to the browser.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // A second click before the viewer covers the card would push a second
    // entry, and closing steps back over only one.
    if (window.location.pathname === href) return;
    window.history.pushState(null, '', href);
  };

  return (
    <div className={styles.cards}>
      {sessions.map(({ slug, label, photos: [cover] }, index) => (
        <Link
          key={slug}
          href={`${path}/${slug}`}
          prefetch={false}
          onClick={(event) => open(event, `${path}/${slug}`)}
        >
          <figure
            className={`${workStyles.figure} ${workStyles.animateFadeInOpacity}`}
            style={{ animationDelay: `${Math.min(index * 0.08, 0.4)}s` }}
          >
            <Image
              src={cover.src}
              alt={cover.alt}
              width={cover.width ?? 1080}
              height={cover.height ?? 1620}
              className={styles.photo}
              priority={index < 3}
              sizes="(max-width: 999px) 50vw, 450px"
            />
            <figcaption className={workStyles.figcaption}>{label}</figcaption>
          </figure>
        </Link>
      ))}

      {active && (
        <PhotoLightbox
          images={active.photos}
          index={0}
          // Opening pushed an entry, so closing steps back off it.
          onClose={() => window.history.back()}
          counter
        />
      )}
    </div>
  );
}
