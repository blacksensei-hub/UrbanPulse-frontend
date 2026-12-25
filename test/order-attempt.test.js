// test/order-attempt.test.js
//
// When the connection drops while an order is being placed, the page can't tell
// whether it was. What it remembers of that, and what counts as an answer.
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';

import { closeAttempt, isSettled, keepAttempt, openAttempt, refused } from '../src/utils/orderAttempt.js';

const browserWith = (storage) => Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
let kept;
beforeEach(() => {
  kept = new Map();
  browserWith({ getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key) });
});
afterEach(() => { closeAttempt(); mock.timers.reset(); delete globalThis.localStorage; });

test('a try stays open until it is closed, also when the page is loaded again', async () => {
  assert.equal(openAttempt(), undefined);
  assert.equal(keepAttempt('first'), 'first');
  assert.equal(openAttempt(), 'first');
  const loadedAgain = await import('../src/utils/orderAttempt.js?again');
  assert.equal(loadedAgain.openAttempt(), 'first');
  closeAttempt();
  assert.deepEqual([openAttempt(), loadedAgain.openAttempt(), kept.size], [undefined, undefined, 0]);
});

test('another tab can find out first, and this one still asks about its own', () => {
  keepAttempt('first');
  kept.clear();
  assert.equal(openAttempt(), 'first');
});

test('a browser that keeps nothing can still press again', () => {
  const refuse = () => { throw new Error('The operation is insecure'); };
  browserWith({ getItem: refuse, setItem: refuse, removeItem: refuse });
  assert.equal(openAttempt(), undefined);
  keepAttempt('first');
  assert.equal(openAttempt(), 'first');
  closeAttempt();
  assert.equal(openAttempt(), undefined);
});

test('after a day the API no longer knows it, so the next press is a new try', () => {
  mock.timers.enable({ apis: ['Date'], now: 0 });
  keepAttempt('first');
  mock.timers.setTime(23 * 60 * 60 * 1000);
  assert.equal(openAttempt(), 'first');
  mock.timers.setTime(24 * 60 * 60 * 1000);
  assert.equal(openAttempt(), undefined);
});

test('only an answer about the order says that it was not placed', () => {
  const status = (code) => refused({ response: { status: code } });
  assert.deepEqual([400, 401, 404, 409].map(status), Array(4).fill(true));
  // A crash, the host giving up on the API, and too many requests don't.
  assert.deepEqual([500, 502, 503, 504, 429].map(status), Array(5).fill(false));
  assert.equal(refused(new Error('Network Error')), false);
});

test('an order is settled once it is paid, or to be paid at the door', () => {
  const cash = { payment_method: 'cod', payment_status: 'unpaid' };
  assert.equal(isSettled({ ...cash, status: 'awaiting_confirmation' }), true);
  assert.equal(isSettled({ ...cash, status: 'cancelled' }), false);
  const online = { payment_method: 'paystack', payment_status: 'unpaid' };
  assert.equal(isSettled({ ...online, status: 'pending' }), false);
  assert.equal(isSettled({ ...online, status: 'cancelled' }), false);
  assert.equal(isSettled({ ...online, status: 'processing', payment_status: 'paid' }), true);
});
