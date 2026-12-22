import HomeClient from './HomeClient';
import {
  SITE_TITLE,
  SITE_DESCRIPTION,
  SITE_URL,
} from '@/lib/constants';
import {
  siteGraphJsonLd,
} from '@/lib/structured-data';

// The link preview (Messages, Slack, social cards) is deliberately not a single
// photograph: the work spans genres, so the card is a screenshot of /work.
// Its title says what the site is, where the tab title (SITE_TITLE) also names
// the engineering side.
//
// EXPERIMENT: Messages was observed showing only the text after
// "Anthony Freay |", apparently trimming a leading site name next to a
// separator. This uses U+FF5C (full-width vertical line), which looks like a
// pipe but is not one, to see whether the trim still fires. /work tests the
// other theory (a non-breaking space inside the name). Keep whichever survives
// in Messages and delete the other.
const SHARE_TITLE = 'Anthony Freay \uff5c NYC Photographer';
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
        Server-rendered so the dark ground and scroll lock are in effect on the
        very first paint. Doing this from a useEffect (as it was) applied
        `position: fixed` to <body> after hydration and shifted the whole page:
        CLS 0.41 on this route. React removes this <style> on navigation away,
        so the lock is scoped to the home page without any cleanup code.
      */}
      <style>{`
        html, body {
          background-color: #090909;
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
      <HomeClient />
    </>
  );
}
