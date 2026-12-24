// test/sign-in-lapsed.test.js
//
// Which refused requests are sent again after renewing the sign-in. One that
// carried a wrong password or code must not be: each try counts.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { signInLapsed } from '../src/utils/signInLapsed.js';

const refused = (url, status = 401) => signInLapsed({ response: { status }, config: { url } });

test('a request from any page that needs an account is, once the 15 minutes are over', () => {
  for (const url of [
    '/wishlist', '/orders/user/me', '/admin/orders',
    '/auth/me', '/auth/me/data-export', '/auth/sessions', '/auth/sessions/7', '/auth/login-history',
    '/auth/totp/setup', '/auth/password/set', '/auth/google/link',
  ]) assert.equal(refused(url), true, url);
});

test('a refused sign-in, code or renewal is not', () => {
  for (const url of ['/auth/login', '/auth/login/verify-totp', '/auth/register', '/auth/google', '/auth/refresh', '/auth/logout']) {
    assert.equal(refused(url), false, url);
  }
});

test('and neither is anything that failed for another reason', () => {
  assert.equal(refused('/wishlist', 403), false);
  assert.equal(refused('/wishlist', 500), false);
  assert.equal(signInLapsed(new Error('Network Error')), false);
});
