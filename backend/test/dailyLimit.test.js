import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDeviceId, resolveDeviceId, overDailyLimit, DAILY_BOOKING_LIMIT } from '../src/services/dailyLimit.js';

const ID = '4f1c2a10-6b7d-4c8e-9a11-2b3c4d5e6f70';

test('device id accepts only a uuid', () => {
  assert.equal(normalizeDeviceId(`  ${ID.toUpperCase()}  `), ID);
  assert.equal(normalizeDeviceId('not-a-device'), '');
  assert.equal(normalizeDeviceId(''), '');
});

test('cookie device id wins over a new header', () => {
  const other = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
  assert.equal(resolveDeviceId({ cookie: ID, header: other }), ID);
  assert.equal(resolveDeviceId({ cookie: 'nope', header: other }), other);
  assert.equal(resolveDeviceId({ cookie: '', header: '' }), '');
});

test('daily cap is 3 counted bookings', () => {
  assert.equal(DAILY_BOOKING_LIMIT, 3);
  assert.equal(overDailyLimit(2), false);
  assert.equal(overDailyLimit(3), true);
});
