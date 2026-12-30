import { test } from 'node:test';
import assert from 'node:assert/strict';
import { galleries } from '../src/lib/galleries/registry.js';
import { galleriesByRoute } from '../src/lib/galleries/index.js';
import { sessionPhotos, sessionsWithPhotos, untaggedPhotos } from '../src/lib/galleries/sessions.js';

const gallery = { sessions: [{ slug: 'new', label: 'New' }, { slug: 'empty', label: 'Empty' }, { slug: 'old', label: 'Old' }] };
const images = [
  { src: '/x/1.webp', session: 'old' },
  { src: '/x/2.webp', session: 'new' },
  { src: '/x/3.webp', session: 'old' },
];

test('a session holds its photos in manifest order', () => {
  assert.deepEqual(sessionPhotos(images, 'old').map((image) => image.src), ['/x/1.webp', '/x/3.webp']);
});

test('sessions come in registry order, and one with no photos is left out', () => {
  assert.deepEqual(sessionsWithPhotos(gallery, images).map(({ slug, photos }) => [slug, photos.length]), [['new', 1], ['old', 2]]);
  assert.deepEqual(sessionsWithPhotos({}, images), []);
});

test('every photo in a sessions gallery names one of its sessions', () => {
  for (const { slug, sessions, listed } of galleries.filter((entry) => entry.sessions)) {
    const known = sessions.map((session) => session.slug);
    assert.equal(new Set(known).size, known.length, `${slug} session slugs`);
    for (const image of galleriesByRoute[`/${slug}`]) assert.ok(known.includes(image.session), image.src);
    if (listed) assert.ok(galleriesByRoute[`/${slug}`].length, `${slug} is listed but empty`);
  }
});

test('a photo with a missing or unknown session is reported', () => {
  const entries = [{ src: 'a', session: 'new' }, { src: 'b' }, { src: 'c', session: 'gone' }];
  assert.deepEqual(untaggedPhotos(gallery, entries), ['b', 'c']);
  assert.deepEqual(untaggedPhotos({}, entries), ['a', 'c']);
});
