// test/stock-seen.test.js
//
// Saving a product used to put its stock back to what it was when the form was
// opened, and forget what had sold since.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { recountStock, withStockSeen } from '../src/utils/stockSeen.js';

const opened = () => withStockSeen([
  { id: 1, size: 'M', color: 'Black', stock: 10 },
  { id: 2, size: 'L', color: null, stock: 3 },
]);
const typed = (variants, id, stock) => variants.map((v) => (v.id === id ? { ...v, stock } : v));
const stocks = (variants) => variants.map((v) => [v.stock, v.stock_seen]);

test('a form remembers the stock it was given, whatever is typed over it', () => {
  assert.deepEqual(stocks(typed(opened(), 1, '15')), [['15', 10], [3, 3]]);
});

test('what was typed counts from the stock there is now', () => {
  const { variants, message } = recountStock(typed(opened(), 1, '15'), { 1: 6, 2: 2 });
  assert.deepEqual(stocks(variants), [[11, 6], [2, 2]]); // nobody typed over L
  assert.equal(message, 'The stock changed while you were editing, so nothing was saved yet. M / Black went from 10 to 6, so your 15 is now 11. Check it and save again.');
});

test('every number that had to change is named, and none goes below 0', () => {
  const { variants, message } = recountStock(typed(typed(opened(), 1, '2'), 2, '8'), { 1: 6, 2: 1 });
  assert.deepEqual(stocks(variants), [[0, 6], [6, 1]]);
  assert.match(message, /yet\. M \/ Black went from 10 to 6, so your 2 is now 0\. L went from 3 to 1, so your 8 is now 6\. Check/);
});

test('a number that still holds stays', () => {
  const recount = (variants, now) => stocks(recountStock(variants, now).variants);
  assert.deepEqual(recount(typed(opened(), 1, '0'), { 1: 12, 2: 3 }), [[0, 12], [3, 3]]); // no more to sell
  assert.deepEqual(recount(typed(opened(), 1, '6'), { 1: 6, 2: 3 }), [[6, 6], [3, 3]]); // right already
  assert.deepEqual(recount(typed(opened(), 2, '5'), { 1: 6, 2: 3 }), [[6, 6], [5, 3]]); // L hasn't changed
  assert.deepEqual(recount([{ size: 'XL', stock: '4' }], { 1: 6 }), [['4', undefined]]); // a new size
});
