import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { galleries, listedGalleries, findGallery } from '../src/lib/galleries/registry.js';
import { galleriesByRoute, galleryLink, resolveHomePhotos } from '../src/lib/galleries/index.js';
import { GALLERY_LAYOUT } from '../src/lib/galleries/layout.js';

const root = new URL('../', import.meta.url);
const exists = (path) => fs.existsSync(new URL(path, root));
const slugs = galleries.map((gallery) => gallery.slug);

test('no slug is repeated or shadows another route', () => {
  assert.equal(new Set(slugs).size, slugs.length);
  for (const reserved of [
    // routes
    'work', 'contact', 'curate', 'api', 'resume',
    // modules in src/lib/galleries
    'home', 'home-file', 'index', 'layout', 'metadata', 'registry', 'sessions', 'manifest-io', 'reconcile-picks', 'dev-request',
    // folders in public
    'covers', 'me', 'favicon_io',
  ]) {
    assert.ok(!slugs.includes(reserved), reserved);
  }
});

test('every gallery has its manifest, photo folder and cover files', () => {
  for (const { slug, cover, ogImage, sessions = [] } of galleries) {
    for (const session of sessions) {
      if (session.ogImage) assert.ok(exists(`public${session.ogImage}`), `${session.slug} link preview`);
    }
    assert.ok(exists(`src/lib/galleries/${slug}.js`), `${slug} manifest`);
    // git does not keep an empty folder, so only a gallery with photos has one.
    if (galleriesByRoute[`/${slug}`]?.length) assert.ok(exists(`public/${slug}`), `${slug} folder`);
    assert.ok(exists(`public${cover.image}`), `${slug} cover`);
    assert.ok(exists(`public${ogImage}`), `${slug} link preview`);
    assert.ok(galleriesByRoute[`/${slug}`], `${slug} is not imported in index.js`);
  }
});

test('every gallery is complete', () => {
  const fields = ['slug', 'label', 'name', 'heading', 'description', 'intro', 'jsonLdName', 'ogImage'];
  for (const gallery of galleries) {
    for (const field of fields) assert.ok(gallery[field], `${gallery.slug}.${field}`);
    assert.ok(['grid', 'masonry'].includes(gallery.layout), `${gallery.slug}.layout`);
    assert.equal(typeof gallery.listed, 'boolean', `${gallery.slug}.listed`);
  }
});

test('an unlisted gallery drops out of the listed set but can still be found', () => {
  const list = [{ slug: 'a', listed: true }, { slug: 'b', listed: false }];
  assert.deepEqual(listedGalleries(list).map((gallery) => gallery.slug), ['a']);
  assert.equal(findGallery('b', list), list[1]);
  assert.equal(findGallery('nope', list), undefined);
});

test('photo lookup covers every gallery, listed or not, in registry order', () => {
  assert.deepEqual(Object.keys(galleriesByRoute), slugs.map((slug) => `/${slug}`));
  const [route, [first]] = Object.entries(galleriesByRoute).find(([, photos]) => photos.length);
  assert.equal(resolveHomePhotos([first.src])[0].route, route);
});

test('layout options follow each gallery\'s layout', () => {
  for (const { slug, layout, captionOnHover } of galleries) {
    const options = layout === 'masonry' ? { spanWideOnMobile: true } : {};
    assert.deepEqual(GALLERY_LAYOUT[slug], { component: layout, options }, slug);
    // Only the grid can draw hover captions.
    if (captionOnHover) assert.equal(layout, 'grid', slug);
  }
});

test('the site menu is Home, Work, the listed galleries, then Contact', async () => {
  const { ROUTES } = await import('../src/lib/constants.js');
  assert.deepEqual(ROUTES, [
    { path: '/', label: 'Home' },
    { path: '/work', label: 'Work' },
    ...listedGalleries().map(({ slug, label }) => ({ path: `/${slug}`, label })),
    { path: '/contact', label: 'Contact' },
  ]);
});

test('curate accepts every gallery, listed or not', async () => {
  const { GALLERIES } = await import('../src/lib/galleries/manifest-io.js');
  assert.deepEqual(GALLERIES, slugs);
});

// A fixture, so removing or renaming a real gallery cannot break these.
const sample = {
  slug: 'bw',
  name: 'Black & White',
  description: 'Sample',
  ogImage: '/covers/bw_og.jpg',
  listed: true,
};

test('a gallery page is titled and canonical at its own address', async () => {
  const { galleryMetadata } = await import('../src/lib/galleries/metadata.js');
  const metadata = galleryMetadata(sample);
  assert.equal(metadata.title, 'Black & White | Anthony Freay');
  assert.equal(metadata.alternates.canonical, 'https://www.anthonyfreay.com/bw');
  assert.equal(metadata.openGraph.title, 'Anthony Freay \uff5c Black & White');
  assert.equal(metadata.openGraph.images[0].url, 'https://www.anthonyfreay.com/covers/bw_og.jpg');
  assert.equal(metadata.robots, undefined);
});

test('an unlisted gallery asks search engines not to index it', async () => {
  const { galleryMetadata } = await import('../src/lib/galleries/metadata.js');
  assert.deepEqual(galleryMetadata({ ...sample, listed: false }).robots, { index: false });
});

test('a session page is titled for the couple and canonical at its own address', async () => {
  const { sessionMetadata } = await import('../src/lib/galleries/metadata.js');
  const gallery = { slug: 'engagement', name: 'Engagement', ogImage: '/covers/gallery_og.jpg', listed: true };
  const metadata = sessionMetadata(gallery, { slug: 'a-and-b', label: 'A & B' });
  assert.equal(metadata.title, 'A & B | Anthony Freay');
  assert.equal(metadata.description, 'A & B. Engagement photography by Anthony Freay.');
  assert.equal(metadata.alternates.canonical, 'https://www.anthonyfreay.com/engagement/a-and-b');
  assert.equal(metadata.openGraph.images[0].url, 'https://www.anthonyfreay.com/covers/gallery_og.jpg');
  assert.equal(metadata.robots, undefined);
  const own = sessionMetadata({ ...gallery, listed: false }, { slug: 'a-and-b', label: 'A & B', ogImage: '/covers/own.jpg' });
  assert.equal(own.openGraph.images[0].url, 'https://www.anthonyfreay.com/covers/own.jpg');
  assert.deepEqual(own.robots, { index: false });
});

test('every moved-photo redirect lands on a file', () => {
  const redirects = JSON.parse(fs.readFileSync(new URL('src/lib/galleries/moved-images.json', root), 'utf8'));
  const missing = redirects.filter(({ to }) => !exists(`public${to}`)).map(({ from }) => from);
  assert.deepEqual(missing, []);
});

test('every landing page photo names the gallery it opens', () => {
  for (const { src, route, gallery } of resolveHomePhotos()) {
    assert.deepEqual(gallery, { href: route, label: findGallery(route.slice(1)).label }, src);
  }
});

test('a photo from an unlisted gallery gets no link to it', () => {
  assert.deepEqual(galleryLink({ slug: 'cars', label: 'Cars', listed: true }), { href: '/cars', label: 'Cars' });
  assert.equal(galleryLink({ slug: 'cars', label: 'Cars', listed: false }), null);
});
