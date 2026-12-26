// test/order-text.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { describeEdit, paidBy, paymentLabel, paymentOf, paymentState, readAddress } from '../src/utils/orderText.js';

test('every way to pay has a name', () => {
  assert.equal(paymentLabel('cod'), 'Cash on delivery');
  assert.equal(paymentLabel('paystack'), 'Paystack');
  assert.equal(paymentLabel('manual_cash'), 'Cash');
  assert.equal(paymentLabel('manual_momo'), 'Mobile money');
  assert.equal(paymentLabel('something_new'), 'something_new');
  assert.equal(paymentLabel(null), '—');
});

test("a refund that isn't there yet shows in the payment", () => {
  assert.deepEqual(['unpaid', 'paid', 'refunding', 'refund_failed', 'refunded'].map(paymentState),
    ['unpaid', 'paid', 'refund being sent', 'refund waiting', 'refunded']);
});

test("an order with nothing to pay isn't said to be paid through Paystack", () => {
  const order = (total, payment_status, payment_method = 'paystack') => ({ total, payment_status, payment_method });
  assert.equal(paidBy(order('480.00', 'paid')), 'Paystack');
  assert.equal(paidBy(order('0.00', 'paid')), 'Nothing to pay');
  assert.equal(paymentOf(order('480.00', 'paid')), 'Paystack · paid');
  assert.equal(paymentOf(order('480.00', 'refund_failed')), 'Paystack · refund waiting');
  assert.equal(paymentOf(order('0.00', 'paid')), 'Nothing to pay');
  assert.equal(paymentOf(order('0.00', 'refunded')), 'Nothing to pay · refunded');
});

test('an address from checkout is left as it is', () => {
  const address = { name: 'Ama', line1: '1 Oxford St', line2: 'Flat 2', city: 'Accra', state: 'Greater Accra', phone: '0240000000' };
  assert.deepEqual(readAddress(address), address);
  assert.deepEqual(readAddress(JSON.stringify(address)), address);
});

test("an admin's older correction wins over what checkout stored", () => {
  assert.deepEqual(
    readAddress({ line1: '1 Oxford St', city: 'Accra', address_line1: '2 Ring Rd', region: 'Ashanti' }),
    { line1: '2 Ring Rd', city: 'Accra', state: 'Ashanti' },
  );
  assert.deepEqual(readAddress({ line1: '1 Oxford St', address_line1: '', region: '' }), { line1: '1 Oxford St' });
});

test('no address reads as an empty one', () => {
  for (const nothing of [null, undefined, '', 'not json', 'null']) assert.deepEqual(readAddress(nothing), {});
});

const edit = (field, before_value, after_value) => describeEdit({ field, before_value, after_value });

test('the edit history says what changed', () => {
  assert.deepEqual(edit('status', 'pending', 'shipped'), { label: 'Status', before: 'pending', after: 'shipped' });
  assert.deepEqual(edit('total', 120, 90.5), { label: 'Total', before: 'GH₵ 120.00', after: 'GH₵ 90.50' });
  assert.deepEqual(
    edit('shipping_address', { line1: '1 Oxford St', city: 'Accra' }, { line1: '2 Ring Rd', city: 'Kumasi' }),
    { label: 'Address', before: '1 Oxford St, Accra', after: '2 Ring Rd, Kumasi' },
  );
});

test('item lines are named, and older ones fall back to their id', () => {
  assert.deepEqual(
    edit('items', { item: 'Linen Shirt', variant_id: 4, qty: 1 }, { item: 'Linen Shirt', variant_id: 4, qty: 3 }),
    { label: 'Item', before: 'Linen Shirt × 1', after: 'Linen Shirt × 3' },
  );
  assert.deepEqual(edit('items', null, { item: 'Cap', variant_id: 2, qty: 1 }), { label: 'Item', before: '—', after: 'Cap × 1' });
  assert.deepEqual(edit('items', null, { added: 7, qty: 2 }), { label: 'Item', before: '—', after: 'Variant 7 × 2' });
  assert.deepEqual(edit('items', { removed: 5, qty: 2 }, null), { label: 'Item', before: 'Item 5 × 2', after: '—' });
  assert.deepEqual(edit('items', { id: 5, qty: 1 }, { id: 5, qty: 2 }), { label: 'Item', before: 'Item 5 × 1', after: 'Item 5 × 2' });
});

test('refunds show their amount', () => {
  assert.deepEqual(edit('manual_refund', { amount: 0 }, { amount: 20, method: 'store_credit' }),
    { label: 'Manual refund', before: 'GH₵ 0.00', after: 'GH₵ 20.00' });
  for (const [field, label] of [['refunding', 'Refund being sent'], ['refund_failed', 'Refund waiting'], ['return_refund', 'Refund of a return']]) {
    assert.deepEqual(edit(field, {}, { amount: 45, reference: 'r', error: 'e' }), { label, before: '—', after: 'GH₵ 45.00' });
  }
});

test('a refund without money shows the store credit and points that went back', () => {
  const back = (given) => edit('refund', { amount: 0 }, { amount: 0, ...given }).after;
  assert.equal(back({ credit: 480, points: 0 }), 'GH₵ 480.00 of store credit');
  assert.equal(back({ credit: 100, points: 3800 }), 'GH₵ 100.00 of store credit and 3800 points');
  assert.equal(back({ credit: 0, points: 1 }), '1 point');
  assert.equal(back({ credit: 0, points: 0 }), 'GH₵ 0.00');
});

test('an internal note shows only the part that was added', () => {
  const first = '\n[2026-12-24T09:00:00.000Z] Esi: call first';
  assert.equal(edit('admin_notes', null, first).after, '[2026-12-24T09:00:00.000Z] Esi: call first');
  assert.equal(edit('admin_notes', first, `${first}\n[2026-12-24T10:00:00.000Z] Esi: gate 2`).after, '[2026-12-24T10:00:00.000Z] Esi: gate 2');
});
