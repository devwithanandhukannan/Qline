// A queue join counts toward the day. Cancelled joins do not.
export const DAILY_BOOKING_LIMIT = 3;
export const COUNTED_STATUSES = ['waiting', 'serving', 'done', 'no_show'];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function normalizeDeviceId(value) {
  const id = String(value || '').trim().toLowerCase();
  return UUID_RE.test(id) ? id : '';
}

// The cookie wins, so changing local storage cannot reset the day's count.
export function resolveDeviceId({ cookie, header } = {}) {
  return normalizeDeviceId(cookie) || normalizeDeviceId(header) || '';
}

export function overDailyLimit(count) {
  return count >= DAILY_BOOKING_LIMIT;
}

export const dailyLimitMessage = {
  device: 'This device already has 3 bookings at this shop today. You can join again tomorrow.',
  shop: 'You already have 3 bookings at this shop today. You can join again tomorrow.',
};
