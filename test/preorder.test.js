// test/preorder.test.js
//
// What a product page and Quick Shop offer: how many of a size can be bought,
// also when it's sold before it's in stock.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { forSale, spotsLeft } from '../src/utils/preorder.js';

const boots = { is_preorder: true, preorder_limit: null, preorder_count: 4 };

test('any size of a pre-order can be bought, whatever its stock', () => {
  for (const stock of [0, 3]) assert.equal(forSale(boots, { stock }), 99);
  // A colour that doesn't come in this size.
  assert.equal(forSale(boots, undefined), 0);
});

test("the product's own limit says how many more can be ordered ahead", () => {
  assert.equal(spotsLeft(boots), null);
  for (const [preorder_limit, preorder_count, left] of [[30, 4, 26], ['30', null, 30], [30, 30, 0], [30, 31, 0], [0, 0, 0]]) {
    const product = { ...boots, preorder_limit, preorder_count };
    assert.deepEqual([spotsLeft(product), forSale(product, { stock: 0 })], [left, left]);
  }
  assert.equal(forSale({ ...boots, preorder_limit: 500 }, { stock: 0 }), 99); // what fits in a bag
});

test('anything else can be bought as far as its stock goes', () => {
  const tee = { is_preorder: false, preorder_limit: 30, preorder_count: 30 }; // it was one before
  assert.deepEqual([0, 3, 500, -1].map((stock) => forSale(tee, { stock })), [0, 3, 99, 0]);
  assert.equal(forSale(tee, undefined), 0);
});
