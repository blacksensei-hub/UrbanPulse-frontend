// test/bag-quantity.test.js
//
// The − and + buttons in the bag: how far they go, and when + has had enough.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { allowedQuantity, mostOf } from '../src/utils/bagQuantity.js';

const press = (item, by, floor = 1) => allowedQuantity(item, item.quantity + by, floor);

test('fewer of something is always possible, more only while it is in stock', () => {
  assert.deepEqual([press({ quantity: 2, stock: 5 }, -1), press({ quantity: 2, stock: 5 }, 1)], [1, 3]);
  assert.deepEqual([press({ quantity: 5, stock: 5 }, 1), press({ quantity: 1, stock: 5 }, -1)], [5, 1]);
  // Less in stock than there is in the bag: one press is still one fewer.
  assert.deepEqual([press({ quantity: 3, stock: 0 }, -1, 0), press({ quantity: 3, stock: 1 }, -1)], [2, 2]);
  assert.equal(press({ quantity: 3, stock: 0 }, 1), 3);
});

test('a pre-order can go up before any are in stock', () => {
  const boots = { quantity: 1, stock: 0, is_preorder: true };
  assert.deepEqual([press(boots, 1), press(boots, -1, 0)], [2, 0]);
  assert.ok(boots.quantity < mostOf(boots)); // + isn't greyed out
  // Once it's in the shop, its stock counts like anything else's.
  assert.equal(press({ ...boots, stock: 1, is_preorder: false }, 1), 1);
});

test('99 of one size fit in the bag, and what is over that still goes down', () => {
  for (const item of [{ stock: 500 }, { stock: 0, is_preorder: true }]) {
    assert.equal(mostOf(item), 99);
    assert.deepEqual([press({ ...item, quantity: 98 }, 1), press({ ...item, quantity: 99 }, 1)], [99, 99]);
    assert.deepEqual([press({ ...item, quantity: 120 }, -1), press({ ...item, quantity: 120 }, 1)], [119, 120]);
  }
});
