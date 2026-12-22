import HomeCarousel from './HomeCarousel';
import { resolveHomePhotos } from '@/lib/galleries';
import {
  SITE_TITLE,
  SITE_DESCRIPTION,
  SITE_URL,
  shareTitle,
} from '@/lib/constants';
import {
  siteGraphJsonLd,
} from '@/lib/structured-data';

// The link preview (Messages, Slack, social cards) is deliberately not a single
// photograph: the work spans genres, so the card is a screenshot of /work.
// Its title says what the site is, where the tab title (SITE_TITLE) also names
// the engineering side.
//
const SHARE_TITLE = shareTitle('NYC Photographer');
const SHARE_IMAGE = `${SITE_URL}/covers/home_og.jpg`;

export const metadata = {
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    title: SHARE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: SHARE_IMAGE, width: 1200, height: 630 }],
    url: SITE_URL,
  },
  twitter: {
    title: SHARE_TITLE,
    description: SITE_DESCRIPTION,
    images: [SHARE_IMAGE],
  },
};

export default function Home() {
  // Home needs no page-specific node beyond the site graph itself.
  const jsonLd = siteGraphJsonLd();

  return (
    <>
      {/*
        Server-rendered so the scroll lock is in effect on the very first
        paint: only the carousel scrolls, never the page. Doing this from a
        useEffect (as it once was) applied `position: fixed` to <body> after
        hydration and shifted the whole page: CLS 0.41 on this route. React
        removes this <style> on navigation away, so the lock is scoped to the
        home page without any cleanup code.
      */}
      <style>{`
        html, body {
          overflow: hidden;
          overscroll-behavior: none;
          height: 100%;
        }
      `}</style>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <h1 className="sr-only">Anthony Freay | Photographer & Software Engineer</h1>
      <p className="sr-only">
        Anthony Freay is a photographer, software engineer, and designer based in New York, NY.
        His work focuses on collaboration and attention to detail to create clean, authentic
        imagery. This portfolio collects live music and concert photography, black and white
        work, portraits, travel and street scenes, automotive photography, and event coverage
        shot across New York City and beyond.
      </p>
      <HomeCarousel photos={resolveHomePhotos()} />
    </>
  );
}
