import assert from 'node:assert/strict';
import test from 'node:test';

import { photoClickIntent } from '../src/app/photo-click.js';

const plain = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

test('the photo in focus opens its gallery', () => {
  assert.equal(photoClickIntent(plain, 3, 3), 'open');
});

test('a neighbouring photo is centred first', () => {
  assert.equal(photoClickIntent(plain, 4, 3), 'centre');
  assert.equal(photoClickIntent(plain, 2, 3), 'centre');
});

test('a click asking for a new tab or window is left to the browser', () => {
  for (const key of ['metaKey', 'ctrlKey', 'shiftKey', 'altKey']) {
    assert.equal(photoClickIntent({ ...plain, [key]: true }, 4, 3), 'browser', key);
  }
  assert.equal(photoClickIntent({ ...plain, button: 1 }, 4, 3), 'browser');
});
