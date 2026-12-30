import assert from 'node:assert/strict';
import test from 'node:test';

import { isAtEnd, isForwardSwipe, wheelTravel } from '../src/app/loop-gesture.js';

test('the strip is at the end only within a few pixels of it', () => {
  assert.equal(isAtEnd(1000, 1000), true);
  assert.equal(isAtEnd(994, 1000), true);
  assert.equal(isAtEnd(900, 1000), false);
  // iOS reports positions past the end while it bounces.
  assert.equal(isAtEnd(1040, 1000), true);
});

test('a forward swipe runs up in portrait and left in landscape', () => {
  assert.equal(isForwardSwipe({ portrait: true, dx: 5, dy: -120 }), true);
  assert.equal(isForwardSwipe({ portrait: false, dx: -120, dy: 5 }), true);
  assert.equal(isForwardSwipe({ portrait: true, dx: 0, dy: 120 }), false);
  assert.equal(isForwardSwipe({ portrait: false, dx: 120, dy: 0 }), false);
});

test('a tap, a small drag and a sideways swipe are not forward swipes', () => {
  assert.equal(isForwardSwipe({ portrait: true, dx: 0, dy: 0 }), false);
  assert.equal(isForwardSwipe({ portrait: true, dx: 0, dy: -30 }), false);
  assert.equal(isForwardSwipe({ portrait: true, dx: 200, dy: -80 }), false);
});

test('wheel travel follows the strip, taking a mouse wheel as sideways in landscape', () => {
  assert.equal(wheelTravel({ portrait: true, deltaX: 90, deltaY: 40 }), 40);
  assert.equal(wheelTravel({ portrait: false, deltaX: 0, deltaY: 100 }), 100);
  assert.equal(wheelTravel({ portrait: false, deltaX: -60, deltaY: 10 }), -60);
});
