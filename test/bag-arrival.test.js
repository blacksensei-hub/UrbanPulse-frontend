// test/bag-arrival.test.js
//
// After a refresh the bag page and the checkout said the bag was empty until it
// had loaded, and went on saying it if it never did. Something added in the
// meantime was taken out again by the first answer, asked for before it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from 'zustand/vanilla';

import { cartState } from '../src/stores/cartState.js';
import { arrival, arrivalOfAll } from '../src/utils/arrival.js';

const EMPTY = { id: 1, items: [], subtotal: 0 };
const CAP = { id: 1, items: [{ id: 7, quantity: 1 }], subtotal: 120 };
const TWO_CAPS = { id: 1, items: [{ id: 7, quantity: 2 }], subtotal: 240 };

// The bag, with a server that answers when the test says so. Requests are
// answered by their place in `asked`, in any order.
function openShop() {
  const asked = [];
  const ask = (what) => () => new Promise((answer, fail) => asked.push({ what, answer, fail }));
  const bag = createStore(cartState({ get: ask('get'), add: ask('add'), update: ask('update'), remove: ask('remove') }));
  const answered = async (request, how) => { how(asked[request]); await new Promise(setImmediate); };
  return {
    asked,
    refresh: () => bag.getState().refresh(),
    add: () => bag.getState().add(7),
    update: () => bag.getState().update(7, 2),
    remove: () => bag.getState().remove(7),
    answer: (request, cart) => answered(request, (r) => r.answer(cart)),
    fail: (request) => answered(request, (r) => r.fail(new Error('no connection'))),
    // What a page shows: the bag's items, or why it can't show them.
    get shows() {
      const state = arrival(bag.getState());
      return state === 'ready' ? bag.getState().cart.items : state;
    },
  };
}

test("a bag isn't empty until it has arrived empty", async () => {
  const shop = openShop();
  assert.equal(shop.shows, 'loading');
  shop.refresh();
  assert.equal(shop.shows, 'loading');
  await shop.answer(0, EMPTY);
  assert.deepEqual(shop.shows, []);
});

test("a bag that couldn't be loaded isn't empty either, and can be asked for again", async () => {
  const shop = openShop();
  const first = shop.refresh();
  await shop.fail(0);
  assert.equal(shop.shows, 'failed');
  await first; // the page says it, so nobody has to catch it

  shop.refresh();
  assert.equal(shop.shows, 'loading');
  await shop.answer(1, CAP);
  assert.deepEqual(shop.shows, CAP.items);
});

test('something added while the bag is loading stays in it', async () => {
  const shop = openShop();
  shop.refresh();
  shop.add();
  await shop.answer(1, CAP);
  assert.deepEqual(shop.shows, CAP.items);
  await shop.answer(0, EMPTY); // asked for before the cap was in it
  assert.deepEqual(shop.shows, CAP.items);
});

test('so does a change to it', async () => {
  for (const [change, after] of [['update', TWO_CAPS], ['remove', EMPTY]]) {
    const shop = openShop();
    shop.refresh();
    await shop.answer(0, CAP);
    shop.refresh();
    shop[change]();
    await shop.answer(2, after);
    await shop.answer(1, CAP);
    assert.deepEqual(shop.shows, after.items, change);
  }
});

test("adding something works when the bag couldn't be loaded", async () => {
  const shop = openShop();
  shop.refresh();
  await shop.fail(0);
  shop.add();
  await shop.answer(1, CAP);
  assert.deepEqual(shop.shows, CAP.items);
});

test("somebody who signs in while the bag is loading gets their own, whichever arrives first", async () => {
  for (const order of [[0, 1], [1, 0]]) {
    const shop = openShop();
    shop.refresh(); // as a guest
    shop.refresh(); // as themselves
    for (const request of order) await shop.answer(request, [EMPTY, CAP][request]);
    assert.deepEqual(shop.shows, CAP.items, `answered in the order ${order}`);
  }
});

test('a bag that is already here stays when asking again fails', async () => {
  const shop = openShop();
  shop.refresh();
  await shop.answer(0, CAP);
  shop.refresh();
  assert.deepEqual(shop.shows, CAP.items);
  await shop.fail(1);
  assert.deepEqual(shop.shows, CAP.items);
});

test('a page that needs two things waits for both, and says so if either fails', () => {
  assert.equal(arrivalOfAll('ready', 'ready'), 'ready');
  assert.equal(arrivalOfAll('ready', 'loading'), 'loading');
  assert.equal(arrivalOfAll('loading', 'ready'), 'loading');
  assert.equal(arrivalOfAll('ready', 'failed'), 'failed');
  assert.equal(arrivalOfAll('failed', 'loading'), 'failed');
});
