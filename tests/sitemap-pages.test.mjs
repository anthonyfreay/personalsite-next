import { test } from 'node:test';
import assert from 'node:assert/strict';
import { galleryPages } from '../scripts/sitemap-pages.mjs';

const photos = [{ src: '/e/1.webp', session: 'a' }, { src: '/b/2.webp', session: 'a' }];
const list = [
  { slug: 'bw', listed: true },
  { slug: 'engagement', listed: true, sessions: [{ slug: 'a' }, { slug: 'none' }] },
  { slug: 'hidden', listed: false, sessions: [{ slug: 'a' }] },
];
const byRoute = { '/bw': [{ src: '/bw/x.webp' }], '/engagement': photos, '/hidden': photos };

test('listed galleries are pages, and each session with photos is its own page holding them', () => {
  assert.deepEqual(
    galleryPages(list, byRoute).map(({ route, slug, images }) => [route, slug, images.length]),
    [['/bw', 'bw', 1], ['/engagement', 'engagement', 0], ['/engagement/a', 'engagement', 2]]
  );
});
