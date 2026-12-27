// test/size-names.test.js
//
// Sizes and colours are typed by hand: "xl " and "XL" are one size. The shop's
// filters, the size guide and the colour circles have to see that.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { nameKey, sameName, withChosen } from '../src/utils/sizeNames.js';

test('capitals and stray spaces make no difference, letters do', () => {
  for (const [a, b] of [['xl ', 'XL'], [' Jet  Black', 'jet black'], ['One size', 'ONE SIZE'], [13, '13'], [null, '']]) {
    assert.ok(sameName(a, b), `${a} and ${b}`);
  }
  for (const [a, b] of [['XL', 'XXL'], ['L', 'XL'], ['13', '1 3'], ['Blue', ''], ['XL', undefined]]) {
    assert.ok(!sameName(a, b), `${a} and ${b}`);
  }
  assert.equal(nameKey('yellow '), 'yellow');
});

test("a filter offers what's there, and what's chosen", () => {
  const sizes = ['M', 'XL'];
  for (const chosen of ['', undefined, ' ', 'XL', 'xl ']) assert.deepEqual(withChosen(sizes, chosen), sizes, String(chosen));
  // Nothing in this category has it, but it can still be taken off.
  assert.deepEqual(withChosen(sizes, '30'), ['M', 'XL', '30']);
  assert.deepEqual(withChosen([], 'XL'), ['XL']);
  assert.deepEqual(sizes, ['M', 'XL']);
});
