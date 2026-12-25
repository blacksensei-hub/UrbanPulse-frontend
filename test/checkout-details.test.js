// test/checkout-details.test.js
//
// "Continue" on the checkout used to check nothing, so an order could be placed
// without a name, an address or an email.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { missingDetails, refusedDetails } from '../src/utils/checkoutDetails.js';

const empty = { email: '', firstName: '', lastName: '', address: '', apartment: '', city: '', state: '', zip: '', country: 'Ghana', phone: '' };
const complete = { ...empty, email: 'yaa@example.test', firstName: 'Yaa', lastName: 'Asare', address: '4 Oxford Street', city: 'Accra', state: 'Greater Accra', phone: '0244123456' };

test('an empty form needs everything that is not optional, in the order of the page', () => {
  const needed = ['email', 'firstName', 'address', 'city', 'state', 'phone'];
  assert.deepEqual(Object.keys(missingDetails(empty)), needed);
  const spaces = Object.fromEntries(Object.keys(empty).map((field) => [field, '  ']));
  assert.deepEqual(missingDetails(spaces), missingDetails(empty));
});

test('a complete form needs nothing, with or without the optional parts', () => {
  assert.deepEqual(missingDetails(complete), {});
  assert.deepEqual(missingDetails({ ...complete, apartment: 'Flat 2', zip: 'GA-123-4567' }), {});
});

test('only what is missing is asked for, and one name is enough', () => {
  assert.deepEqual(missingDetails({ ...complete, city: '' }), { city: 'Enter your town or city.' });
  assert.deepEqual(missingDetails({ ...complete, lastName: '' }), {});
  assert.deepEqual(missingDetails({ ...complete, firstName: '' }), {});
});

test('an email or phone number that can\'t work is asked for again', () => {
  for (const email of ['yaa', 'yaa@example', '@example.test', 'yaa asare@example.test', 'yaa@ko@example.test']) {
    assert.deepEqual(missingDetails({ ...complete, email }), { email: "That email address doesn't look right." }, email);
  }
  for (const email of [' yaa@example.test ', "yaa.o'asare+shop@mail.example.test"]) {
    assert.deepEqual(missingDetails({ ...complete, email }), {}, email);
  }
  for (const phone of ['024', '02441234', '+233']) {
    assert.deepEqual(missingDetails({ ...complete, phone }), { phone: 'That phone number looks too short.' }, phone);
  }
  for (const phone of ['+233244123456', '244123456', '024 412 3456', '+447700900123']) {
    assert.deepEqual(missingDetails({ ...complete, phone }), {}, phone);
  }
});

test("what the API refuses is said at the page's own fields", () => {
  const refused = (status, data) => refusedDetails({ response: { status, data } });
  assert.deepEqual(
    refused(400, { error: 'Enter your name.', details: [{ path: 'name', msg: 'Enter your name.' }, { path: 'line1', msg: 'Enter your address.' }, { path: 'state', msg: 'Choose your region.' }] }),
    { firstName: 'Enter your name.', address: 'Enter your address.', state: 'Choose your region.' },
  );
  // About something else, or no answer at all: nothing to say at a field.
  assert.deepEqual(refused(400, { error: 'Cart is empty' }), {});
  assert.deepEqual(refused(400, { error: 'Validation', details: [{ path: 'coupon_code', msg: 'Invalid value' }] }), {});
  assert.deepEqual(refused(500, '<html>'), {});
  assert.deepEqual(refusedDetails(new Error('Network Error')), {});
});
