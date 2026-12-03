import crypto from 'node:crypto';

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

// The guest ticket secret is stored only as a hash. Compare the hex text, not raw bytes.
export function ticketKeyMatches(hash, key) {
  if (!hash || !key) return false;
  const got = Buffer.from(sha256(key));
  const expected = Buffer.from(String(hash));
  return got.length === expected.length && crypto.timingSafeEqual(got, expected);
}
