// test/status-words.test.js
//
// Customers used to see an order's status as it's stored: AWAITING_CONFIRMATION.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { statusWords } from '../src/utils/statusWords.js';

// Every status an order can have (ORDER_STATUSES in the backend).
const STATUSES = ['pending', 'awaiting_confirmation', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'];

test('every order status reads as plain words, each its own', () => {
  const words = STATUSES.map(statusWords);
  for (const w of words) assert.match(w, /^[A-Z][a-z' ]+$/);
  assert.equal(new Set([...words, statusWords('unheard of')]).size, STATUSES.length + 1);
});

test('a status added later never shows as it is stored', () => {
  assert.equal(statusWords('out_for_delivery'), 'In progress');
  assert.equal(statusWords(undefined), 'In progress');
});
