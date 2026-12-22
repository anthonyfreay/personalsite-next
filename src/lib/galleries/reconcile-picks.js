// Carries the Home tab's unsaved picks across changes made in the Galleries tab.

/**
 * `known` is the set of srcs some gallery registers now, and `moves` is
 * moved-images.json. A pick that is no longer registered follows its moves to
 * where the photo ended up, or is dropped if that leads nowhere.
 */
export function reconcilePicks(picks, known, moves) {
  const destination = new Map(moves.map(({ from, to }) => [from, to]));
  const next = [];
  let moved = 0;
  let dropped = 0;

  for (const src of picks) {
    let current = src;
    // A photo can be moved away and back again, so the chain may loop.
    const visited = new Set();
    while (!known.has(current) && destination.has(current) && !visited.has(current)) {
      visited.add(current);
      current = destination.get(current);
    }
    if (!known.has(current)) {
      dropped += 1;
      continue;
    }
    if (current !== src) moved += 1;
    next.push(current);
  }

  return { picks: next, moved, dropped };
}
