import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { ticketKeyMatches } from '../src/services/guestKey.js';

test('ticket key matches only its own hash', () => {
  const key = 'abc123secret-key-value-here';
  const hash = crypto.createHash('sha256').update(key).digest('hex');
  assert.equal(ticketKeyMatches(hash, key), true);
  assert.equal(ticketKeyMatches(hash, key + 'x'), false);
  assert.equal(ticketKeyMatches('', key), false);
  assert.equal(ticketKeyMatches(hash, ''), false);
});
