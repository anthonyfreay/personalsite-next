'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icons from './Icons';
import { isHomePath } from '@/lib/constants';
import styles from './SiteRule.module.css';

/**
 * The footer's one line. Every page gets it from SiteRule below; the home page,
 * which does not scroll as a document, places it itself (HomeCarousel).
 *
 * @param copyrightHolder  named after the year, where given
 */
export function FooterLine({ className = '', copyrightHolder }) {
  const pathname = usePathname();

  return (
    <div className={`${styles.rule} ${className}`}>
      <span className={styles.status}>New York, NY — booking now</span>

      <div className={styles.links}>
        <Link
          href="/contact"
          className={`${styles.textLink} ${pathname === '/contact' ? styles.current : ''}`}
        >
          Contact
        </Link>
        <a
          href="/resume"
          className={styles.textLink}
          target="_blank"
          rel="noopener noreferrer"
        >
          Résumé
        </a>

        {/* The résumé already has a text link here, so the icon row drops its duplicate. */}
        <Icons iconSize={17} className={styles.icons} gap="" showResume={false} />

        <span className={styles.copyright}>
          © {new Date().getFullYear()}
          {copyrightHolder && ` ${copyrightHolder}`}
        </span>
      </div>
    </div>
  );
}

/*
  The one-line rule that replaced the footer.

  The old footer listed every gallery a second time - the same seven names the
  /work tiles directly above it already carried - and repeated the five social
  icons from the home navbar, under a black slab in a green that appeared
  nowhere else on the site. Its only unique jobs were the social links, the
  résumé and the copyright, and those fit on one line.

  Gallery-to-gallery navigation did not disappear with it: it moved into the
  navbar's Work dropdown, which does that job properly rather than as a side
  effect of scrolling to the bottom.

  The home page is a full-screen carousel, so this is hidden there and the
  carousel places the same line itself.
*/
export default function SiteRule() {
  const pathname = usePathname();

  return isHomePath(pathname) ? null : <FooterLine />;
}
