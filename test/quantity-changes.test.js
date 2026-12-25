// test/quantity-changes.test.js
//
// The bag page and the bag's panel each kept the number that was last clicked
// there, also when the bag had another one by then: after − in the panel the
// page still showed the old number, and + on it saved one more than that.
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from 'zustand/vanilla';

import { cartState } from '../src/stores/cartState.js';
import { quantityChanges } from '../src/utils/quantityChanges.js';

const CAPS = 7; // the line with the caps

beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }));
afterEach(() => mock.timers.reset());

// A bag with one cap in it, and a server that answers when the test says so.
async function openShop() {
  const asked = [];
  const messages = [];
  const holding = (quantity) => ({ id: 1, items: [{ id: CAPS, quantity }], subtotal: 120 * quantity });
  let saved = 1;
  const request = (quantity) => new Promise((resolve, reject) => {
    asked.push({ quantity, resolve: () => { saved = quantity; resolve(holding(saved)); }, reject });
  });
  const bag = createStore(cartState({
    get: async () => holding(saved),
    add: async (_size, more) => { saved += more; return holding(saved); },
    update: (_line, quantity) => request(quantity),
  }));
  await bag.getState().refresh();

  // A place with − and +, as the page and the panel are.
  const place = () => {
    let clicked = {};
    const change = quantityChanges({
      send: bag.getState().update,
      show: (numbers) => { clicked = numbers; },
      failed: (err) => messages.push(err.message),
    });
    return {
      click: (...numbers) => numbers.forEach((n) => change(CAPS, n)),
      get shows() { return clicked[CAPS] ?? bag.getState().cart.items[0].quantity; },
    };
  };
  const settle = () => new Promise(setImmediate);
  return {
    page: place(),
    panel: place(),
    messages,
    get asked() { return asked.map((r) => r.quantity); },
    addAnother: () => bag.getState().add(CAPS, 1),
    pause: async () => { mock.timers.tick(400); await settle(); },
    answer: async (nth) => { asked[nth].resolve(); await settle(); },
    refuse: async (nth, why) => { asked[nth].reject(new Error(why)); await settle(); },
  };
}

test('every click shows at once, and a row of them is one request', async () => {
  const shop = await openShop();
  shop.page.click(2, 3, 4);
  assert.equal(shop.page.shows, 4);
  assert.deepEqual(shop.asked, []);
  await shop.pause();
  assert.deepEqual(shop.asked, [4]);
  await shop.answer(0);
  assert.equal(shop.page.shows, 4);
});

test('the page follows what changes in the panel, and the other way round', async () => {
  const shop = await openShop();
  shop.page.click(3);
  await shop.pause();
  await shop.answer(0);
  assert.deepEqual([shop.page.shows, shop.panel.shows], [3, 3]);
  shop.panel.click(1);
  await shop.pause();
  await shop.answer(1);
  assert.deepEqual([shop.page.shows, shop.panel.shows], [1, 1]);
});

test('adding the same thing again counts in both', async () => {
  const shop = await openShop();
  shop.panel.click(2);
  await shop.pause();
  await shop.answer(0);
  await shop.addAnother();
  assert.deepEqual([shop.page.shows, shop.panel.shows], [3, 3]);
});

test('the next number waits for the answer to the one before', async () => {
  const shop = await openShop();
  shop.page.click(2);
  await shop.pause();
  shop.page.click(3);
  await shop.pause();
  shop.page.click(4);
  await shop.pause();
  assert.deepEqual([shop.asked, shop.page.shows], [[2], 4]);
  await shop.answer(0);
  assert.deepEqual([shop.asked, shop.page.shows], [[2, 4], 4]);
  await shop.answer(1);
  await shop.pause();
  assert.deepEqual([shop.asked, shop.page.shows], [[2, 4], 4]);
});

test('a number that comes back while it is being saved is not sent twice', async () => {
  const shop = await openShop();
  shop.page.click(2);
  await shop.pause();
  shop.page.click(3, 2);
  await shop.answer(0);
  await shop.pause();
  assert.deepEqual([shop.asked, shop.page.shows], [[2], 2]);
});

test("a number that can't be saved goes back to the bag's, with a message", async () => {
  const shop = await openShop();
  shop.page.click(5);
  await shop.pause();
  await shop.refuse(0, 'Only 3 in stock');
  assert.deepEqual([shop.page.shows, shop.messages], [1, ['Only 3 in stock']]);
});

test("unless there's a newer one by then, which goes instead", async () => {
  const shop = await openShop();
  shop.page.click(5);
  await shop.pause();
  shop.page.click(3);
  await shop.refuse(0, 'Only 3 in stock');
  assert.deepEqual([shop.asked, shop.page.shows, shop.messages], [[5, 3], 3, []]);
  await shop.answer(1);
  await shop.pause();
  assert.deepEqual([shop.asked, shop.page.shows, shop.messages], [[5, 3], 3, []]);
});
