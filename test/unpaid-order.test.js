// test/unpaid-order.test.js
//
// Coming back from the payment page without paying. The checkout remembers the
// order that was left there, so the next one can take its place.
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { creditAndPoints, forgetUnpaidOrder, rememberUnpaidOrder, savedAddressOf, unpaidOrderId } from '../src/utils/unpaidOrder.js';
import { allowedQuantity } from '../src/utils/bagQuantity.js';

const browserWith = (storage) => Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
beforeEach(() => {
  const kept = new Map();
  browserWith({ getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key) });
});
afterEach(() => { delete globalThis.localStorage; });

test('the last order is remembered until it is paid, or another took its place', () => {
  assert.equal(unpaidOrderId(), undefined);
  rememberUnpaidOrder(41);
  rememberUnpaidOrder(42);
  assert.equal(unpaidOrderId(), 42);
  forgetUnpaidOrder('41'); // an older one was paid, in another tab
  assert.equal(unpaidOrderId(), 42);
  forgetUnpaidOrder('42'); // from the address of its thank-you page
  assert.equal(unpaidOrderId(), undefined);
  rememberUnpaidOrder(43);
  forgetUnpaidOrder();
  assert.equal(unpaidOrderId(), undefined);
});

test('a browser that keeps nothing can still order', () => {
  const refuse = () => { throw new Error('The operation is insecure'); };
  browserWith({ getItem: refuse, setItem: refuse, removeItem: refuse });
  rememberUnpaidOrder(42);
  forgetUnpaidOrder(42);
  assert.equal(unpaidOrderId(), undefined);
});

test('credit and points that an unpaid order holds can be used in the next one', () => {
  const order = { status: 'pending', store_credit_used_ghs: 15.5, loyalty: { points_redeemed: 200 } };
  assert.deepEqual(creditAndPoints({ credit: '24.50', points: 100 }, order), { credit: 40, points: 300 });
  // Once it's paid they're gone, and once it's cancelled they're back already.
  for (const status of ['processing', 'cancelled']) {
    assert.deepEqual(creditAndPoints({ credit: '24.50', points: 100 }, { ...order, status }), { credit: 24.5, points: 100 });
  }
  assert.deepEqual(creditAndPoints({ credit: null, points: undefined }, { status: 'pending' }), { credit: 0, points: 0 });
});

test('the saved address an order goes to is found again', () => {
  const home = { id: 1, line1: '4 Oxford Street', city: 'Accra', phone: '0244123456' };
  const mum = { ...home, id: 2, phone: '0209998887' };
  const to = (address) => savedAddressOf({ shipping_address: address }, [home, mum])?.id;
  assert.equal(to({ name: 'Yaa Asare', line1: '4 oxford street ', city: 'ACCRA', phone: '0209998887' }), 2);
  assert.equal(to({ line1: '4 Oxford Street', city: 'Kumasi', phone: '0244123456' }), undefined);
  assert.equal(savedAddressOf({ shipping_address: home }, []), undefined);
});

test('fewer of something is always possible, more only while it is in stock', () => {
  const press = (item, by, floor = 1) => allowedQuantity(item, item.quantity + by, floor);
  assert.deepEqual([press({ quantity: 2, stock: 5 }, -1), press({ quantity: 2, stock: 5 }, 1)], [1, 3]);
  assert.deepEqual([press({ quantity: 5, stock: 5 }, 1), press({ quantity: 1, stock: 5 }, -1)], [5, 1]);
  // Less in stock than there is in the bag: one press is still one fewer.
  assert.deepEqual([press({ quantity: 3, stock: 0 }, -1, 0), press({ quantity: 3, stock: 1 }, -1)], [2, 2]);
  assert.equal(press({ quantity: 3, stock: 0 }, 1), 3);
});
