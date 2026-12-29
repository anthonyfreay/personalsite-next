import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { galleries, listedGalleries, findGallery } from '../src/lib/galleries/registry.js';
import { galleriesByRoute, resolveHomePhotos } from '../src/lib/galleries/index.js';
import { GALLERY_LAYOUT } from '../src/lib/galleries/layout.js';

const root = new URL('../', import.meta.url);
const exists = (path) => fs.existsSync(new URL(path, root));
const slugs = galleries.map((gallery) => gallery.slug);

test('galleries are in menu order', () => {
  assert.deepEqual(slugs, ['live', 'events', 'people', 'sports', 'cars', 'bw', 'places']);
});

test('no slug is repeated or shadows another route', () => {
  assert.equal(new Set(slugs).size, slugs.length);
  for (const reserved of ['work', 'contact', 'curate', 'api', 'resume']) {
    assert.ok(!slugs.includes(reserved), reserved);
  }
});

test('every gallery has its manifest, photo folder and cover files', () => {
  for (const { slug, cover, ogImage } of galleries) {
    assert.ok(exists(`src/lib/galleries/${slug}.js`), `${slug} manifest`);
    assert.ok(exists(`public/${slug}`), `${slug} folder`);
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
  const [first] = galleriesByRoute['/places'];
  assert.equal(resolveHomePhotos([first.src])[0].route, '/places');
});

test('layouts and hover captions are unchanged', () => {
  const layouts = Object.fromEntries(
    Object.entries(GALLERY_LAYOUT).map(([slug, { component, options }]) => [slug, [component, options]])
  );
  const grid = ['grid', {}];
  const masonry = ['masonry', { spanWideOnMobile: true }];
  assert.deepEqual(layouts, {
    live: grid, events: masonry, people: grid, sports: masonry, cars: masonry, bw: grid, places: masonry,
  });
  assert.deepEqual(galleries.filter((gallery) => gallery.captionOnHover).map((gallery) => gallery.slug), ['live']);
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

test('a gallery page is titled and canonical at its own address', async () => {
  const { galleryMetadata } = await import('../src/lib/galleries/metadata.js');
  const metadata = galleryMetadata(findGallery('bw'));
  assert.equal(metadata.title, 'Black & White | Anthony Freay');
  assert.equal(metadata.alternates.canonical, 'https://www.anthonyfreay.com/bw');
  assert.equal(metadata.openGraph.title, 'Anthony Freay \uff5c Black & White');
  assert.equal(metadata.openGraph.images[0].url, 'https://www.anthonyfreay.com/covers/bw_og.jpg');
  assert.equal(metadata.robots, undefined);
});

test('an unlisted gallery asks search engines not to index it', async () => {
  const { galleryMetadata } = await import('../src/lib/galleries/metadata.js');
  const metadata = galleryMetadata({ ...findGallery('bw'), listed: false });
  assert.deepEqual(metadata.robots, { index: false });
});
