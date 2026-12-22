// The line format of home.js, shared by the /curate writer and
// `add-photos --check` so the two cannot disagree about what is a pick.

const ARRAY_OPEN = 'export const picks = [';
const ARRAY_CLOSE = '];';

/**
 * A whole line or nothing: a looser match would read a commented-out pick as a
 * live one and restore it on the next save.
 */
const PICK_LINE = /^\s*'([^']+)',?\s*$/;

export function parseHome(source) {
  const lines = source.split('\n');
  const open = lines.findIndex((line) => line.startsWith(ARRAY_OPEN));
  if (open === -1) throw new Error(`home.js: no '${ARRAY_OPEN}'`);
  const close = lines.findIndex((line, i) => i > open && line.startsWith(ARRAY_CLOSE));
  if (close === -1) throw new Error('home.js: array is never closed');

  const picks = [];
  for (let i = open + 1; i < close; i += 1) {
    if (!lines[i].trim()) continue;
    const match = lines[i].match(PICK_LINE);
    if (!match) {
      throw new Error(`home.js line ${i + 1}: expected one quoted src, refusing to rewrite`);
    }
    picks.push(match[1]);
  }
  return { head: lines.slice(0, open + 1), tail: lines.slice(close), picks };
}
