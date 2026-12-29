import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import nextConfig from '../next.config.js';

const moved = JSON.parse(fs.readFileSync(new URL('../src/lib/galleries/moved-images.json', import.meta.url)));

test('the old People page permanently redirects to Portraits', async () => {
  const redirect = (await nextConfig.redirects()).find(({ source }) => source === '/people');
  assert.deepEqual(redirect, { source: '/people', destination: '/portraits', permanent: true });
});

test('no moved photo redirects to another redirect', () => {
  const sources = new Set(moved.map(({ from }) => from));
  assert.deepEqual(moved.filter(({ to }) => sources.has(to) || to.startsWith('/people/')), []);
});
