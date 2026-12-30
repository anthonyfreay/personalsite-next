import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

import { galleriesByRoute } from '../src/lib/galleries/index.js';
import { galleries } from '../src/lib/galleries/registry.js';
import { galleryEntryDate } from './gallery-entry-date.mjs';
import { galleryPages } from './sitemap-pages.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(__dirname, '..');

const SITE_URL = 'https://www.anthonyfreay.com';

const pages = galleryPages(galleries, galleriesByRoute);
const pageAt = new Map(pages.map((page) => [page.route, page]));

const routes = [
  '/',
  '/work',
  ...pageAt.keys(),
  '/contact',
  // The PDF, not the /resume shortcut that redirects to it: a sitemap should
  // list the URL that returns 200, or Search Console reports it as "Page with
  // redirect" and drops it.
  '/resume_anthony_freay.pdf',
];

// Map each route to the source that determines its content.
const routeSources = {
  '/': 'src/app/page.jsx',
  '/work': ['src/app/work', 'src/lib/galleries/registry.js'],
  // One folder builds every gallery and session page. :(literal) stops git
  // reading [] as a glob.
  ...Object.fromEntries(
    [...pageAt.keys()].map((route) => [route, ':(literal)src/app/[gallery]'])
  ),
  '/contact': 'src/app/contact',
  '/resume_anthony_freay.pdf': 'public/resume_anthony_freay.pdf',
};

// Gallery routes are driven by their manifest, so a change there should move
// the route's lastmod too.
const manifestFor = (route) =>
  pageAt.has(route) ? `src/lib/galleries/${pageAt.get(route).slug}.js` : null;

// Real last-modified date per route, from the last commit touching its source.
// A build-date stamp on every URL is a signal Google learns to ignore, so fall
// back to omitting <lastmod> rather than asserting something untrue.
function getLastMod(route) {
  const sources = [routeSources[route], manifestFor(route)].flat().filter(Boolean);
  if (!sources.length) return null;

  const dates = sources
    .map((source) => {
      try {
        const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', source], {
          cwd: repoRoot,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
        return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : null;
      } catch {
        return null;
      }
    })
    // A gallery's text lives in its registry block, not in a file of its own.
    .concat(pageAt.has(route) ? galleryEntryDate(pageAt.get(route).slug, repoRoot) : null)
    .filter(Boolean);

  if (!dates.length) return null;
  return dates.sort().at(-1); // most recent of the contributing sources
}

// Only the characters that are actually illegal in XML text content. Quotes and
// apostrophes are legal there and are left alone, which keeps titles like
// "Mom's Apartment" readable. Previously nothing was escaped at all, so an alt
// containing & or < would have produced a malformed sitemap.
const escapeXml = (value) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function buildImageEntries(route) {
  const images = pageAt.get(route)?.images;
  if (!images) return '';
  return images
    .map((image) => {
      // A deliberately empty alt (crowd and atmosphere frames on /live-music, which
      // name no artist) would otherwise emit an empty <image:title>. Omit the
      // element rather than advertising a blank title.
      const title = image.alt
        ? `\n      <image:title>${escapeXml(image.alt)}</image:title>`
        : '';
      return `    <image:image>
      <image:loc>${SITE_URL}${image.src}</image:loc>${title}
    </image:image>`;
    })
    .join('\n');
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${routes
    .map((route) => {
      const imageEntries = buildImageEntries(route);
      const lastMod = getLastMod(route);
      return `  <url>
    <loc>${SITE_URL}${route}</loc>
${lastMod ? `    <lastmod>${lastMod}</lastmod>\n` : ''}    <changefreq>${route === '/' ? 'weekly' : 'monthly'}</changefreq>
    <priority>${route === '/' ? '1.0' : '0.8'}</priority>
${imageEntries ? imageEntries + '\n' : ''}  </url>`;
    })
    .join('\n')}
</urlset>`;

const publicDir = path.join(repoRoot, 'public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemap);

const imageCount = routes.reduce(
  (total, route) => total + (pageAt.get(route)?.images.length ?? 0),
  0
);
console.log(
  `✓ Sitemap generated at public/sitemap.xml (${routes.length} urls, ${imageCount} images)`
);
