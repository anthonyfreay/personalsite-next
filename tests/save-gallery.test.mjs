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
// Any two real galleries will do, so removing one cannot break these.
const [source, target] = io.GALLERIES;
const lib = path.join(root, 'src/lib/galleries');
const read = (f) => fs.readFileSync(path.join(lib, f), 'utf8');
const home = (...lines) => `export const picks = [\n${lines.join('\n')}\n];\n`;

beforeEach(() => {
  fs.rmSync(path.join(root, 'src'), { recursive: true, force: true });
  fs.rmSync(path.join(root, 'public'), { recursive: true, force: true });
  fs.mkdirSync(lib, { recursive: true });
  for (const g of io.GALLERIES) {
    fs.mkdirSync(path.join(root, 'public', g), { recursive: true });
    const entries = g === source ? [`  { src: '/${source}/a-${source}.webp', alt: 'a' },`, `  { src: '/${source}/b-${source}.webp', alt: 'b' },`] : [];
    fs.writeFileSync(path.join(lib, `${g}.js`), ['export const images = [', ...entries, '];', ''].join('\n'));
  }
  for (const f of [`a-${source}.webp`, `a-${source}-hd.webp`, `b-${source}.webp`, `b-${source}-hd.webp`]) fs.writeFileSync(path.join(root, `public/${source}`, f), 'x');
  fs.writeFileSync(path.join(lib, 'moved-images.json'), '[]\n');
});

const untouched = (before) => {
  assert.ok(fs.existsSync(path.join(root, `public/${source}/a-${source}.webp`)), 'file was renamed');
  assert.equal(read(`${source}.js`), before);
  assert.equal(read('moved-images.json'), '[]\n');
};

for (const [name, line] of [['a comment', '  // opening candidates'], ['a commented-out pick', `  // '/${source}/b-${source}.webp',`]]) {
  test(`${name} in home.js fails the save before anything is written`, async () => {
    fs.writeFileSync(path.join(lib, 'home.js'), home(`  '/${source}/a-${source}.webp',`, line));
    const before = read(`${source}.js`);
    await assert.rejects(io.saveGallery(source, [`/${source}/b-${source}.webp`], [{ src: `/${source}/a-${source}.webp`, to: target }]), /home\.js line 3/);
    untouched(before);
  });
}

test('a save that would empty the landing page is refused before anything is written', async () => {
  fs.writeFileSync(path.join(lib, 'home.js'), home(`  '/${source}/a-${source}.webp',`));
  const before = read(`${source}.js`);
  await assert.rejects(io.saveGallery(source, [`/${source}/b-${source}.webp`]), /landing page/);
  untouched(before);
});

test('a move still renames the pick', async () => {
  fs.writeFileSync(path.join(lib, 'home.js'), home(`  '/${source}/a-${source}.webp',`));
  await io.saveGallery(source, [`/${source}/b-${source}.webp`], [{ src: `/${source}/a-${source}.webp`, to: target }]);
  assert.equal(read('home.js'), home(`  '/${target}/a-${target}.webp',`));
});

test('moving a photo back leaves no redirect loop', async () => {
  fs.writeFileSync(path.join(lib, 'home.js'), home(`  '/${source}/a-${source}.webp',`));
  await io.saveGallery(source, [`/${source}/b-${source}.webp`], [{ src: `/${source}/a-${source}.webp`, to: target }]);
  fs.writeFileSync(path.join(lib, `${target}.js`), `export const images = [\n  { src: '/${target}/a-${target}.webp', alt: 'a' },\n  { src: '/${target}/c-${target}.webp', alt: 'c' },\n];\n`);
  await io.saveGallery(target, [`/${target}/c-${target}.webp`], [{ src: `/${target}/a-${target}.webp`, to: source }]);
  assert.deepEqual(JSON.parse(read('moved-images.json')), [{ from: `/${target}/a-${target}.webp`, to: `/${source}/a-${source}.webp` }]);
});

test('an earlier redirect follows the photo to its newest home', async () => {
  fs.writeFileSync(path.join(lib, 'moved-images.json'), JSON.stringify([{ from: '/cars/a-cars.webp', to: `/${source}/a-${source}.webp` }]));
  fs.writeFileSync(path.join(lib, 'home.js'), home(`  '/${source}/b-${source}.webp',`));
  await io.saveGallery(source, [`/${source}/b-${source}.webp`], [{ src: `/${source}/a-${source}.webp`, to: target }]);
  assert.deepEqual(JSON.parse(read('moved-images.json')), [
    { from: '/cars/a-cars.webp', to: `/${target}/a-${target}.webp` },
    { from: `/${source}/a-${source}.webp`, to: `/${target}/a-${target}.webp` },
  ]);
});

const moveAll = [
  { src: `/${source}/a-${source}.webp`, to: target },
  { src: `/${source}/b-${source}.webp`, to: target },
];

test('every photo can be moved out, even into a gallery with no folder yet', async () => {
  fs.writeFileSync(path.join(lib, 'home.js'), home(`  '/${source}/a-${source}.webp',`));
  fs.rmSync(path.join(root, `public/${target}`), { recursive: true });
  await io.saveGallery(source, [], moveAll);
  assert.ok(fs.existsSync(path.join(root, `public/${target}/a-${target}.webp`)));
  assert.ok(!read(`${source}.js`).includes('src:'));
});

test('a gallery cannot be emptied by dropping photos', async () => {
  fs.writeFileSync(path.join(lib, 'home.js'), home(`  '/${source}/a-${source}.webp',`));
  const before = read(`${source}.js`);
  await assert.rejects(io.saveGallery(source, []), /empty a gallery/);
  await assert.rejects(io.saveGallery(source, [], moveAll.slice(0, 1)), /empty a gallery/);
  untouched(before);
});
