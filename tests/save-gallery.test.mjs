import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// manifest-io resolves its paths from the working directory, so it is imported
// only after moving into a throwaway fixture tree.
const modulePath = new URL('../src/lib/galleries/manifest-io.js', import.meta.url).href;
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gal-'));
process.chdir(root);
const io = await import(modulePath);
const lib = path.join(root, 'src/lib/galleries');
const read = (f) => fs.readFileSync(path.join(lib, f), 'utf8');
const home = (...lines) => `export const picks = [\n${lines.join('\n')}\n];\n`;

beforeEach(() => {
  fs.rmSync(path.join(root, 'src'), { recursive: true, force: true });
  fs.rmSync(path.join(root, 'public'), { recursive: true, force: true });
  fs.mkdirSync(lib, { recursive: true });
  for (const g of io.GALLERIES) {
    fs.mkdirSync(path.join(root, 'public', g), { recursive: true });
    const entries = g === 'live' ? ["  { src: '/live/a-live.webp', alt: 'a' },", "  { src: '/live/b-live.webp', alt: 'b' },"] : [];
    fs.writeFileSync(path.join(lib, `${g}.js`), ['export const images = [', ...entries, '];', ''].join('\n'));
  }
  for (const f of ['a-live.webp', 'a-live-hd.webp', 'b-live.webp', 'b-live-hd.webp']) fs.writeFileSync(path.join(root, 'public/live', f), 'x');
  fs.writeFileSync(path.join(lib, 'moved-images.json'), '[]\n');
});

const untouched = (before) => {
  assert.ok(fs.existsSync(path.join(root, 'public/live/a-live.webp')), 'file was renamed');
  assert.equal(read('live.js'), before);
  assert.equal(read('moved-images.json'), '[]\n');
};

for (const [name, line] of [['a comment', '  // opening candidates'], ['a commented-out pick', "  // '/live/b-live.webp',"]]) {
  test(`${name} in home.js fails the save before anything is written`, async () => {
    fs.writeFileSync(path.join(lib, 'home.js'), home("  '/live/a-live.webp',", line));
    const before = read('live.js');
    await assert.rejects(io.saveGallery('live', ['/live/b-live.webp'], [{ src: '/live/a-live.webp', to: 'bw' }]), /home\.js line 3/);
    untouched(before);
  });
}

test('a save that would empty the landing page is refused before anything is written', async () => {
  fs.writeFileSync(path.join(lib, 'home.js'), home("  '/live/a-live.webp',"));
  const before = read('live.js');
  await assert.rejects(io.saveGallery('live', ['/live/b-live.webp']), /landing page/);
  untouched(before);
});

test('a move still renames the pick', async () => {
  fs.writeFileSync(path.join(lib, 'home.js'), home("  '/live/a-live.webp',"));
  await io.saveGallery('live', ['/live/b-live.webp'], [{ src: '/live/a-live.webp', to: 'bw' }]);
  assert.equal(read('home.js'), home("  '/bw/a-bw.webp',"));
});

test('moving a photo back leaves no redirect loop', async () => {
  fs.writeFileSync(path.join(lib, 'home.js'), home("  '/live/a-live.webp',"));
  await io.saveGallery('live', ['/live/b-live.webp'], [{ src: '/live/a-live.webp', to: 'bw' }]);
  fs.writeFileSync(path.join(lib, 'bw.js'), "export const images = [\n  { src: '/bw/a-bw.webp', alt: 'a' },\n  { src: '/bw/c-bw.webp', alt: 'c' },\n];\n");
  await io.saveGallery('bw', ['/bw/c-bw.webp'], [{ src: '/bw/a-bw.webp', to: 'live' }]);
  assert.deepEqual(JSON.parse(read('moved-images.json')), [{ from: '/bw/a-bw.webp', to: '/live/a-live.webp' }]);
});

test('an earlier redirect follows the photo to its newest home', async () => {
  fs.writeFileSync(path.join(lib, 'moved-images.json'), JSON.stringify([{ from: '/cars/a-cars.webp', to: '/live/a-live.webp' }]));
  fs.writeFileSync(path.join(lib, 'home.js'), home("  '/live/b-live.webp',"));
  await io.saveGallery('live', ['/live/b-live.webp'], [{ src: '/live/a-live.webp', to: 'bw' }]);
  assert.deepEqual(JSON.parse(read('moved-images.json')), [
    { from: '/cars/a-cars.webp', to: '/bw/a-bw.webp' },
    { from: '/live/a-live.webp', to: '/bw/a-bw.webp' },
  ]);
});

const moveAll = [
  { src: '/live/a-live.webp', to: 'bw' },
  { src: '/live/b-live.webp', to: 'bw' },
];

test('every photo can be moved out, even into a gallery with no folder yet', async () => {
  fs.writeFileSync(path.join(lib, 'home.js'), home("  '/live/a-live.webp',"));
  fs.rmSync(path.join(root, 'public/bw'), { recursive: true });
  await io.saveGallery('live', [], moveAll);
  assert.ok(fs.existsSync(path.join(root, 'public/bw/a-bw.webp')));
  assert.ok(!read('live.js').includes('src:'));
});

test('a gallery cannot be emptied by dropping photos', async () => {
  fs.writeFileSync(path.join(lib, 'home.js'), home("  '/live/a-live.webp',"));
  const before = read('live.js');
  await assert.rejects(io.saveGallery('live', []), /empty a gallery/);
  await assert.rejects(io.saveGallery('live', [], moveAll.slice(0, 1)), /empty a gallery/);
  untouched(before);
});
