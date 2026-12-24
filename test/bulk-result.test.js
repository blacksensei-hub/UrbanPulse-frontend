// test/bulk-result.test.js
//
// The bulk buttons used to show a green "0 succeeded" even when every order was
// left alone, and gave reasons without saying which order they were about.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { bulkSummary } from '../src/utils/bulkResult.js';

const NUMBERS = { 1: 'UP-1', 2: 'UP-2', 3: 'UP-3', 4: 'UP-4', 5: 'UP-5' };
const nameOf = (id) => NUMBERS[id];
const failed = (...ids) => ids.map((id) => ({ id, reason: `reason ${id}` }));

test('nothing is called a success when every row was left alone', () => {
  const { done, left } = bulkSummary('Mark shipped', { succeeded: [], failed: failed(1) }, nameOf);
  assert.equal(done, '');
  assert.equal(left, 'Mark shipped: 1 failed\nUP-1: reason 1');
});

test('a clean run has no failure to report', () => {
  const { done, left } = bulkSummary('Cancel', { succeeded: [1, 2], failed: [] }, nameOf);
  assert.equal(done, 'Cancel: 2 succeeded');
  assert.equal(left, '');
});

test('a mixed run says both, and which rows were left', () => {
  const { done, left } = bulkSummary('Mark delivered', { succeeded: [1], failed: failed(2, 3) }, nameOf);
  assert.equal(done, 'Mark delivered: 1 succeeded');
  assert.equal(left, 'Mark delivered: 2 failed\nUP-2: reason 2\nUP-3: reason 3');
});

test('a long list of failures is cut short, with the rest counted', () => {
  const { left } = bulkSummary('Cancel', { succeeded: [], failed: failed(1, 2, 3, 4, 5) }, nameOf);
  assert.equal(left, 'Cancel: 5 failed\nUP-1: reason 1\nUP-2: reason 2\nUP-3: reason 3\nand 2 more');
});

test('a row that is no longer on the page still gets its reason', () => {
  const { left } = bulkSummary('Cancel', { succeeded: [], failed: failed(9) }, nameOf);
  assert.equal(left, 'Cancel: 1 failed\nreason 9');
});

test('a row that was changed in another way is not counted as a success', () => {
  const result = { succeeded: [1, 2], failed: failed(3), warnings: [{ id: 2, message: 'Deactivated instead of deleted' }] };
  assert.deepEqual(bulkSummary('Delete', result, nameOf), {
    done: 'Delete: 1 succeeded',
    instead: 'UP-2: Deactivated instead of deleted',
    left: 'Delete: 1 failed\nUP-3: reason 3',
  });
  assert.equal(bulkSummary('Delete', { succeeded: [2], failed: [], warnings: result.warnings }, nameOf).done, '');
});
