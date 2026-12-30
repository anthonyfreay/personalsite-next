import { test } from 'node:test';
import assert from 'node:assert/strict';
const src = new URL('../src', import.meta.url).href;
const { isHomePath } = await import(`${src}/lib/constants.js`);
const { reconcilePicks } = await import(`${src}/lib/galleries/reconcile-picks.js`);
const { rejectForeignWrite } = await import(`${src}/lib/galleries/dev-request.js`);
const { focusAt, focusMiddle, keyframeScrolls, nearestToFocus, stripEnds } = await import(`${src}/app/focus-effect.js`);

test('unsaved picks follow moves (through chains) and lose removed photos', () => {
  const moved = [{ from: '/live/a', to: '/bw/a' }, { from: '/bw/a', to: '/cars/a' }];
  assert.deepEqual(
    reconcilePicks(['/live/a', '/live/gone', '/live/b'], new Set(['/cars/a', '/live/b']), moved),
    { picks: ['/cars/a', '/live/b'], moved: 1, dropped: 1 }
  );
});
test('a src still registered is left alone despite an old redirect', () => {
  assert.deepEqual(reconcilePicks(['/live/a'], new Set(['/live/a']), [{ from: '/live/a', to: '/bw/a' }]),
    { picks: ['/live/a'], moved: 0, dropped: 0 });
});

const request = (headers) => ({ headers: new Headers({ host: 'localhost:3000', ...headers }) });
test('only same-origin JSON writes are accepted', () => {
  const json = 'application/json';
  assert.equal(rejectForeignWrite(request({ origin: 'http://localhost:3000', 'content-type': json })), null);
  assert.ok(rejectForeignWrite(request({ origin: 'https://evil.example', 'content-type': json })));
  assert.ok(rejectForeignWrite(request({ origin: 'http://localhost:3000', 'content-type': 'text/plain' })));
  assert.ok(rejectForeignWrite(request({ 'content-type': json })));
  assert.ok(rejectForeignWrite(request({ origin: 'null', 'content-type': json })));
});

// Lay frames out along the axis the way the CSS does.
const layout = (sizes, { viewSize, gap, first }) => {
  let start = first;
  return sizes.map((size) => { const frame = { start, size }; start += size + gap; return frame; });
};
const context = (sizes, portrait, viewSize = 844) => {
  const geometry = layout(sizes, { viewSize, gap: 40, first: portrait ? 80 : (viewSize - sizes[0]) / 2 });
  const last = geometry.at(-1);
  return { geometry, viewSize, portrait,
    maxScroll: Math.round(last.start + last.size / 2 - viewSize / 2) };
};

test('writes are accepted only when addressed to this machine', () => {
  const write = (host) => rejectForeignWrite(
    request({ host, origin: `http://${host}`, 'content-type': 'application/json' })
  );
  for (const host of ['localhost:3000', '127.0.0.1:3000', '[::1]:3000']) assert.equal(write(host), null, host);
  // A LAN client, and a DNS-rebinding page, can both send matching headers.
  for (const host of ['10.0.0.5:3000', 'rebind.evil.example:3000']) assert.ok(write(host), host);
});

test('the curate preview counts as the home page', () => {
  assert.equal(isHomePath('/'), true);
  assert.equal(isHomePath('/curate/preview'), true);
  assert.equal(isHomePath('/curate'), false);
});

test('in portrait the opening frame is current at rest, even when landscape', () => {
  const c = context([239, 538, 538, 64], true);
  assert.equal(nearestToFocus(0, c), 0);
});

test('keyframes at the breakpoints reproduce the effect at every pixel', () => {
  for (const c of [context([239, 538, 300, 538, 239, 64], true), context([700, 390, 390, 700, 256], false, 1440),
                   context([600, 120, 120, 64], true)]) {
    const stops = keyframeScrolls(c);
    assert.equal(stops[0], 0);
    assert.equal(stops.at(-1), c.maxScroll);
    const states = stops.map((s) => focusAt(s, c));
    for (let s = 0; s <= c.maxScroll; s += 1) {
      const i = Math.max(1, stops.findIndex((stop) => stop >= s));
      const t = (s - stops[i - 1]) / (stops[i] - stops[i - 1]);
      focusAt(s, c).forEach((frame, f) => {
        for (const key of ['scale', 'shift', 'opacity']) {
          const lerp = states[i - 1][f][key] + (states[i][f][key] - states[i - 1][f][key]) * t;
          assert.ok(Math.abs(lerp - frame[key]) < 1e-6, `${key} frame ${f} at ${s}: ${lerp} vs ${frame[key]}`);
        }
      });
    }
  }
});

test('an arrow has nothing to do only at its own end of the strip', () => {
  assert.deepEqual(stripEnds(0, 900), { atStart: true, atEnd: false });
  assert.deepEqual(stripEnds(450, 900), { atStart: false, atEnd: false });
  // Close counts, so the arrow can start fading before the scroll has stopped.
  assert.deepEqual(stripEnds(60, 900), { atStart: true, atEnd: false });
  assert.deepEqual(stripEnds(840, 900), { atStart: false, atEnd: true });
  // Snapping can rest a fraction of a pixel short of either end.
  assert.deepEqual(stripEnds(0.5, 900), { atStart: true, atEnd: false });
  assert.deepEqual(stripEnds(899.4, 900), { atStart: false, atEnd: true });
});

// Phones: resizing and shifting could not be kept steady on iOS.
test('a fade-only strip dims frames away from focus without moving or resizing them', () => {
  const strip = { ...context([538, 538, 538, 538], true), fadeOnly: true };
  for (let scroll = 0; scroll <= strip.maxScroll; scroll += 37) {
    for (const { scale, shift } of focusAt(scroll, strip)) {
      assert.equal(scale, 1);
      assert.equal(Math.abs(shift), 0);
    }
  }
  assert.equal(focusAt(0, strip)[0].opacity, 1);
  assert.ok(focusAt(0, strip)[1].opacity < 1);
});
