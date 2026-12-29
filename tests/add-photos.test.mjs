import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { galleries } from '../src/lib/galleries/registry.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const paired = galleries.find((gallery) => gallery.sessions);
const plain = galleries.find((gallery) => !gallery.sessions);
const [session] = paired.sessions;
// Any committed photo does, under a name the script accepts. Nothing is written
// under --dry-run.
const committed = `${root}public/${plain.slug}`;
const large = path.join(committed, fs.readdirSync(committed).find((name) => name.endsWith('-hd.webp')));
const exportedAs = (name) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'export-'));
  fs.copyFileSync(large, path.join(folder, name));
  return path.join(folder, name);
};
const photo = exportedAs('shot.webp');

const addPhotos = (...args) =>
  spawnSync(process.execPath, ['scripts/add-photos.mjs', ...args, '--dry-run'], { cwd: root, encoding: 'utf8' });

test('a sessions gallery asks which session, and lists them', () => {
  const { status, stderr } = addPhotos(paired.slug, photo);
  assert.equal(status, 1);
  for (const { slug } of paired.sessions) assert.ok(stderr.includes(slug), slug);
});

test('a session the gallery does not have is refused', () => {
  assert.equal(addPhotos(paired.slug, photo, '--session', 'nobody').status, 1);
  assert.equal(addPhotos(plain.slug, photo, '--session', session.slug).status, 1);
});

test('a named session is accepted', () => {
  const { status, stdout } = addPhotos(paired.slug, photo, '--session', session.slug);
  assert.equal(status, 0);
  assert.match(stdout, /would add/);
});

test('a name ending in -hd is refused, since that marks the large copy', () => {
  const { status, stderr } = addPhotos(plain.slug, exportedAs('shot-color-hd.webp'));
  assert.equal(status, 1);
  assert.match(stderr, /shot-color-hd/);
});
