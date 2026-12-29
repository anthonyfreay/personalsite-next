'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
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

  const open = (event, href) => {
    // Leave "open in a new tab" and the like to the browser.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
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
          images={active.photos.map((image) => ({ ...image, caption: active.label }))}
          index={0}
          // Opening pushed an entry, so closing steps back off it.
          onClose={() => window.history.back()}
          captioned
          counter
        />
      )}
    </div>
  );
}
