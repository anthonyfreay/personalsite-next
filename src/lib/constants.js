export const SITE_NAME = 'Anthony Freay';
export const SITE_TITLE = 'Anthony Freay | Photographer & Software Engineer';
export const SITE_DESCRIPTION = 'NYC-based photographer and software engineer. Explore portraits, concerts, and events captured by Anthony Freay.';
export const SITE_URL = 'https://www.anthonyfreay.com';
export const DEFAULT_IMAGE_PATH = '/covers/live_cover.jpg';
export const DEFAULT_IMAGE_ABS = `${SITE_URL}${DEFAULT_IMAGE_PATH}`;
export const DEFAULT_TWITTER = '@anthonyfreay';
export const GA_MEASUREMENT_ID = 'G-5RYLFVDX71';

/*
  `label` is the one name a route has. The footer, the /work tile captions, the
  404 list, the h1 and the navbar's centred title all render it, each
  uppercasing in its own CSS - so a gallery reads the same wherever it appears.

  Gallery order is by prominence, not by age: the strongest three lead, and the
  /work grid is three columns wide so each row is one tier. Changing this array
  moves the navbar, the footer, the 404 list and the tiles together.
*/
export const ROUTES = [
  { path: '/', label: 'Home' },
  { path: '/work', label: 'Work' },
  { path: '/live', label: 'Live Music' },
  { path: '/events', label: 'Events' },
  { path: '/people', label: 'People' },
  { path: '/sports', label: 'Sports' },
  { path: '/cars', label: 'Cars' },
  { path: '/bw', label: 'B & W' },
  { path: '/places', label: 'Places' },
  { path: '/contact', label: 'Contact' },
];

// The curate preview renders the landing page in an iframe, so anything that
// treats the home page differently has to treat the preview the same way.
export const isHomePath = (pathname) => pathname === '/' || pathname === '/curate/preview';

/*
  Link-preview titles ("Anthony Freay | Live Music" in Messages, Slack, cards).

  The separator is U+FF5C, the full-width vertical line, NOT an ASCII pipe.
  Messages trims a leading or trailing site name next to a normal `|`, so
  "Anthony Freay | NYC Photographer" arrived as just "NYC Photographer".
  Confirmed on the live site that the full-width bar survives; a non-breaking
  space inside the name did not help. Do not "fix" this back to `|`.

  Only openGraph/twitter titles use it. Browser tab titles keep the plain pipe.
*/
export const SHARE_TITLE_SEPARATOR = '\uff5c';
export const shareTitle = (topic) => `${SITE_NAME} ${SHARE_TITLE_SEPARATOR} ${topic}`;
