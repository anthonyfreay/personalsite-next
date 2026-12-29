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
const { galleries } = await import(new URL('./registry.js', modulePath).href);
// Any two real galleries without sessions will do, so removing one cannot break these.
const [source, target] = galleries.filter((gallery) => !gallery.sessions).map((gallery) => gallery.slug);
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

const paired = galleries.find((gallery) => gallery.sessions);
const [first, second] = paired.sessions.map((session) => session.slug);
const a = `/${source}/a-${source}.webp`;
const b = `/${source}/b-${source}.webp`;
const movedA = `/${paired.slug}/a-${paired.slug}.webp`;
const moveIn = async (session = first) => {
  fs.writeFileSync(path.join(lib, 'home.js'), home(`  '${b}',`));
  await io.saveGallery(source, [b], [{ src: a, to: paired.slug, session }]);
};

test('a photo moved into a sessions gallery is tagged with its session', async () => {
  await moveIn();
  assert.ok(read(`${paired.slug}.js`).includes(`{ src: '${movedA}', alt: 'a', session: '${first}' },`));
  assert.equal((await io.loadGallery(paired.slug))[0].session, first);
});

test('a move into a sessions gallery needs a session it has', async () => {
  fs.writeFileSync(path.join(lib, 'home.js'), home(`  '${b}',`));
  const before = read(`${source}.js`);
  await assert.rejects(io.saveGallery(source, [b], [{ src: a, to: paired.slug }]), /needs a session/);
  await assert.rejects(io.saveGallery(source, [b], [{ src: a, to: paired.slug, session: 'nobody' }]), /needs a session/);
  await assert.rejects(io.saveGallery(source, [b], [{ src: a, to: target, session: first }]), /has no sessions/);
  untouched(before);
});

test('a photo moved out loses its session', async () => {
  await moveIn();
  await io.saveGallery(paired.slug, [], [{ src: movedA, to: target }]);
  assert.ok(!read(`${target}.js`).includes('session:'));
});

test('changing session keeps the photo in place, with no rename or redirect', async () => {
  await moveIn();
  const redirects = read('moved-images.json');
  await io.saveGallery(paired.slug, [movedA], [{ src: movedA, to: paired.slug, session: second }]);
  assert.ok(read(`${paired.slug}.js`).includes(`alt: 'a', session: '${second}' },`));
  assert.ok(fs.existsSync(path.join(root, 'public', movedA)));
  assert.equal(read('moved-images.json'), redirects);
});
