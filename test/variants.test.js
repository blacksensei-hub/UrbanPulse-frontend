// test/variants.test.js
//
// What a product opens on, on its page and in Quick Shop, and when it, or one of
// its colours, is sold out.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { colorsOf, openingVariant, sellsAny, sellsColor, sizesOf } from '../src/utils/variants.js';

// Its sizes as [color, size, stock], in the order the store added them.
const product = (sizes, more) => ({
  is_preorder: false, ...more, variants: sizes.map(([color, size, stock]) => ({ color, size, stock })),
});
const opensOn = (...args) => {
  const variant = openingVariant(product(...args));
  return variant && [variant.color, variant.size];
};

test('a product opens on its first size that can be bought', () => {
  const tee = [['Black', 'S', 0], ['Black', 'M', 4], ['Black', 'L', 6], ['White', 'S', 3]];
  assert.deepEqual(opensOn(tee), ['Black', 'M']);
  assert.deepEqual(opensOn([['Black', 'S', 1], ...tee.slice(1)]), ['Black', 'S']);
});

test('and on the next colour once the first is sold out', () => {
  assert.deepEqual(opensOn([['Black', 'S', 0], ['Black', 'M', 0], ['White', 'S', 0], ['White', 'M', 5]]), ['White', 'M']);
  // White doesn't come in S.
  assert.deepEqual(opensOn([['Black', 'S', 0], ['White', 'M', 5]]), ['White', 'M']);
});

test('the first is the first one shown, in whatever order they were added', () => {
  const tee = [['White', 'S', 0], ['White', 'M', 0], ['Black', 'M', 2], ['Black', 'S', 2]];
  assert.deepEqual([colorsOf(product(tee)), sizesOf(product(tee))], [['White', 'Black'], ['S', 'M']]);
  assert.deepEqual(opensOn(tee), ['Black', 'S']);
  // Looking for it doesn't change that order.
  const boots = product([['Black', '43', 0], ['White', '41', 0], ['Black', '42', 0]]);
  openingVariant(boots);
  assert.deepEqual(sizesOf(boots), ['43', '41', '42']);
});

test("if it's all sold out, it opens on its first size", () => {
  assert.deepEqual(opensOn([['Black', 'S', 0], ['Black', 'M', 0], ['White', 'S', -1]]), ['Black', 'S']);
});

test('not everything comes in sizes or colours', () => {
  assert.deepEqual(opensOn([[null, '40', 0], [null, '41', 2]]), [null, '41']);
  assert.deepEqual(opensOn([['Black', null, 0], ['White', null, 2]]), ['White', null]);
  assert.deepEqual(opensOn([[null, null, 2]]), [null, null]);
  assert.equal(opensOn([]), undefined);
});

test('a pre-order opens on its first size, as none is in stock yet', () => {
  const boots = [['Black', '41', 0], ['Black', '42', 3]];
  for (const preorder_limit of [null, 30, 0]) assert.deepEqual(opensOn(boots, { is_preorder: true, preorder_limit }), ['Black', '41']);
});

test('a product is sold out only when none of it can be bought', () => {
  assert.ok(sellsAny(product([['Black', 'S', 0], ['Black', 'M', 0], ['White', 'S', 1]])));
  assert.ok(!sellsAny(product([['Black', 'S', 0], ['White', 'S', -1]])));
  assert.ok(!sellsAny(product([])));
});

test('a colour looks sold out only when all its sizes are', () => {
  const tee = product([['Black', 'S', 3], ['Black', 'M', 0], ['White', 'S', 0], ['White', 'M', 4], ['Red', 'S', 0]]);
  assert.deepEqual(colorsOf(tee).filter((color) => !sellsColor(tee, color)), ['Red']);
  assert.ok(sellsColor({ ...tee, is_preorder: true }, 'Red'));
});
