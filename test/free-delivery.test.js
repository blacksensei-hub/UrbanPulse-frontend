// test/free-delivery.test.js
//
// The top bar used to say "Free delivery over GH₵ 1,000" until the store's own
// amount arrived, and went on saying it if that never did.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { freeDeliveryFrom } from '../src/utils/freeDelivery.js';
import { shippingFor } from '../src/lib/pricing.js';

test("there's no amount to show until the settings have arrived", () => {
  assert.equal(freeDeliveryFrom({ loaded: false, settings: {} }), null);
});

test('the amount shown is the one delivery is charged by', () => {
  for (const settings of [{ free_shipping_threshold_ghs: '200' }, {}]) { // {}: a store that never chose one
    const from = freeDeliveryFrom({ loaded: true, settings });
    assert.equal(shippingFor({ subtotal: from, method: 'standard', settings }), 0);
    assert.notEqual(shippingFor({ subtotal: from - 0.01, method: 'standard', settings }), 0);
  }
});
