import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { galleryEntryDate } from '../scripts/gallery-entry-date.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dates-'));
const file = path.join(root, 'src/lib/galleries/registry.js');
const registry = (bw, cars) =>
  `export const galleries = [\n  {\n    slug: 'bw',\n    heading: '${bw}',\n  },\n  {\n    slug: 'cars',\n    heading: '${cars}',\n  },\n];\n`;

const git = (args, date) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], {
    cwd: root,
    env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
  });
const commit = (contents, day) => {
  fs.writeFileSync(file, contents);
  git(['add', '-A']);
  git(['commit', '-qm', day], `${day}T12:00:00Z`);
};

fs.mkdirSync(path.dirname(file), { recursive: true });
git(['init', '-q']);
commit(registry('Black', 'Cars'), '2026-01-01');
commit(registry('Black', 'Automotive'), '2026-02-02');

test("a gallery is dated by the last change to its own registry entry", () => {
  assert.equal(galleryEntryDate('bw', root), '2026-01-01');
  assert.equal(galleryEntryDate('cars', root), '2026-02-02');
});

test('a gallery that is not committed yet has no date', () => {
  assert.equal(galleryEntryDate('engagement', root), null);
});
