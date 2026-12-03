import { Booking } from '../models/Booking.js';
import { nowInZone } from '../utils/time.js';
import { capacityOn, openStatus, resolveDay } from './schedule.js';
import { notifyBookingStatus, notifyQueueTurnUpdates } from './webPush.js';

const CLOSED_REASON = 'The shop is closed, so this place in the queue was cancelled.';

// A midday break is not a closure. People keep their place until the shop reopens.
export function bookingsBlocked(shop, date, now = nowInZone(shop.timezone)) {
  const day = resolveDay(shop, date);
  if (!day.open || capacityOn(shop, date) === 0) return true;
  if (date !== now.date) return false;
  return openStatus(shop, now).state === 'closed';
}

// Cancel everyone still waiting on a date the shop can no longer serve.
export async function cancelIfShopClosed(shop, dates) {
  const now = nowInZone(shop.timezone);
  const unique = [...new Set(dates)].filter((d) => d && bookingsBlocked(shop, d, now));
  let cancelled = 0;
  for (const date of unique) {
    const rows = await Booking.find({ shop: shop._id, date, status: 'waiting' });
    for (const b of rows) {
      b.status = 'cancelled';
      b.cancelReason = CLOSED_REASON;
      await b.save();
      notifyBookingStatus(shop, b.toObject(), 'cancel').catch(() => {});
      cancelled += 1;
    }
    if (rows.length) notifyQueueTurnUpdates(shop, date).catch(() => {});
  }
  return cancelled;
}

export async function cancelClosedWaiting(shop) {
  const today = nowInZone(shop.timezone).date;
  const dates = await Booking.distinct('date', { shop: shop._id, status: 'waiting', date: { $gte: today } });
  return cancelIfShopClosed(shop, dates);
}
