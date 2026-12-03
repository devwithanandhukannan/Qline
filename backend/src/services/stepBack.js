import { Booking } from '../models/Booking.js';
import { Shop } from '../models/Shop.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { withDistributedLock } from '../utils/lock.js';
import { notifyQueueTurnUpdates } from './webPush.js';
import { presentTicket } from './ticketView.js';

// Moves a waiting queue booking one place back. The caller has already checked who may do this.
export async function stepBackInLine(bookingId) {
  const target = await Booking.findById(bookingId).select('shop date type').lean();
  if (!target) throw notFound('Booking not found');
  if (target.type !== 'queue') throw badRequest('Only live queue bookings can step back.');

  const shop = await Shop.findById(target.shop).lean();
  if (!shop) throw notFound('Shop not found');

  await withDistributedLock(`shop:${target.shop}:${target.date}`, async () => {
    const waiting = await Booking.find({ shop: target.shop, date: target.date, type: 'queue', status: 'waiting' });
    const orderOf = (x) => x.queueOrder ?? x.token * 100;
    waiting.sort((a, b) => orderOf(a) - orderOf(b) || a.token - b.token);

    const idx = waiting.findIndex((w) => String(w._id) === String(target._id));
    if (idx < 0) throw conflict('This booking can no longer step back.');
    const me = waiting[idx];
    if ((me.steppedBackCount || 0) >= 2) throw conflict('You can step back at most twice per booking.');
    const next = waiting[idx + 1];
    if (!next) throw conflict('Nobody is waiting behind you right now.');

    const myOrder = orderOf(me);
    const nextOrder = orderOf(next);
    next.queueOrder = myOrder;
    me.queueOrder = nextOrder > myOrder ? nextOrder : myOrder + 100;
    me.steppedBackCount = (me.steppedBackCount || 0) + 1;
    if (idx + 1 > 1) me.notifiedNext = false;

    await Promise.all([next.save(), me.save()]);
  });

  notifyQueueTurnUpdates(shop, target.date).catch(() => {});
  const updated = await Booking.findById(target._id).lean();
  return presentTicket(updated);
}
