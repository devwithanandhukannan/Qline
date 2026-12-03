import { Router } from 'express';
import { SlotHold } from '../models/SlotHold.js';
import { holdSlotDto } from '../validators/booking.js';
import { validate, requireAuth } from '../middleware/core.js';
import { idParam } from '../validators/common.js';
import { createBookingDto, reviewDto, mineQuery, pushSubscriptionDto, pushDeleteDto, claimTicketsDto } from '../validators/booking.js';
import { Shop } from '../models/Shop.js';
import { Booking } from '../models/Booking.js';
import { Counter } from '../models/Counter.js';
import { Review } from '../models/Review.js';
import { notFound, conflict, badRequest, forbidden, AppError } from '../utils/errors.js';
import { nowInZone } from '../utils/time.js';
import { queueDecision } from '../services/queue.js';
import { presentBooking } from '../services/present.js';
import { presentTicket, attachLive } from '../services/ticketView.js';
import { stepBackInLine } from '../services/stepBack.js';
import { notifyQueueTurnUpdates } from '../services/webPush.js';
import { withDistributedLock, withMemoryLock } from '../utils/lock.js';
import { COUNTED_STATUSES, dailyLimitMessage, overDailyLimit } from '../services/dailyLimit.js';
import { ticketKeyMatches } from '../services/guestKey.js';

const r = Router();
r.use((req, res, next) => requireAuth('customer')(req, res, next));

const SLOT_OFF = 'This shop uses a live queue. Join the line while it is open.';

/** Slot holds are turned off. The route stays so older clients get a clear answer. */
r.post('/hold-slot', validate({ body: holdSlotDto }), async (req, res) => {
  const shop = await Shop.findOne({ slug: req.valid.body.slug }).select('isActive').lean();
  if (!shop) throw notFound('Shop not found');
  if (shop.isActive === false) throw forbidden('This shop is temporarily turned off by administrator.', 'shop_disabled');
  throw new AppError(409, SLOT_OFF, 'slots_unavailable');
});

/** Release any active slot holds belonging to the current customer (optionally scoped to one shop). */
r.delete('/hold-slot', async (req, res) => {
  const filter = { customer: req.user._id };
  if (req.query.slug) {
    const shop = await Shop.findOne({ slug: String(req.query.slug) }).select('_id').lean();
    if (shop) filter.shop = shop._id;
  }
  await SlotHold.deleteMany(filter);
  res.json({ ok: true });
});

const MAX_ACTIVE = 5;

async function nextToken(shopId, date) {
  const c = await Counter.findOneAndUpdate({ key: `${shopId}:${date}` }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
  return c.seq;
}

r.post('/', validate({ body: createBookingDto }), async (req, res) => {
  const { slug, type, serviceIds, slotStart, partySize, forName } = req.valid.body;
  const shop = await Shop.findOne({ slug }).lean();
  if (!shop) throw notFound('Shop not found');
  if (shop.isActive === false) throw forbidden('This shop is temporarily turned off by administrator.', 'shop_disabled');
  if (type === 'slot') throw new AppError(409, SLOT_OFF, 'slots_unavailable');

  const chosen = shop.services.filter((s) => s.active && serviceIds.includes(String(s._id)));
  if (chosen.length !== new Set(serviceIds).size) throw badRequest('One of the services is not available', 'bad_service');
  const durationMin = chosen.reduce((a, s) => a + s.durationMin, 0) * partySize;

  const now = nowInZone(shop.timezone);
  const date = type === 'queue' ? now.date : req.valid.body.date;
  const cleanFor = forName.trim();
  const sameRecipient = (m) => (m.forName || '').trim().toLowerCase() === cleanFor.toLowerCase();

  const booking = await withDistributedLock([`cust:${req.user._id}`, `shop:${shop._id}:${date}`], async () => {
    const mine = await Booking.find({ customer: req.user._id, status: { $in: ['waiting', 'serving'] }, date: { $gte: now.date } })
      .select('shop date type slotStart forName')
      .lean();
    if (mine.length >= MAX_ACTIVE) throw conflict(`You already have ${MAX_ACTIVE} active bookings. Finish or cancel one first.`, 'too_many_active');
    if (type === 'queue' && mine.some((m) => String(m.shop) === String(shop._id) && m.date === date && m.type === 'queue' && sameRecipient(m))) {
      throw conflict(cleanFor ? `You already have a queue booking for ${cleanFor}.` : 'You are already in this queue.', 'already_queued');
    }
    if (type === 'slot' && mine.some((m) => String(m.shop) === String(shop._id) && m.date === date && m.slotStart === slotStart && sameRecipient(m))) {
      throw conflict(cleanFor ? `You already booked this slot for ${cleanFor}.` : 'You already booked this slot.', 'already_booked');
    }
    const usedToday = await Booking.countDocuments({ customer: req.user._id, shop: shop._id, date, status: { $in: COUNTED_STATUSES } });
    if (overDailyLimit(usedToday)) throw conflict(dailyLimitMessage.shop, 'daily_limit');

    const dayBookings = await Booking.find({ shop: shop._id, date, status: { $in: ['waiting', 'serving', 'done'] } })
      .select('type status durationMin startedAt token slotStart')
      .lean();

    const d = queueDecision(shop, dayBookings.filter((b) => b.status !== 'done'), durationMin, now);
    if (!d.ok) throw new AppError(409, d.reason, 'queue_unavailable');

    const token = await nextToken(shop._id, date);
    return Booking.create({
      shop: shop._id,
      customer: req.user._id,
      date,
      type,
      token,
      queueOrder: type === 'queue' ? token * 100 : null,
      partySize,
      forName: cleanFor,
      slotStart: type === 'slot' ? slotStart : undefined,
      services: chosen.map((s) => ({ serviceId: s._id, name: s.name, durationMin: s.durationMin * partySize, price: s.price * partySize })),
      durationMin,
    });
  });

  if (booking.type === 'queue') {
    notifyQueueTurnUpdates(shop, date).catch(() => {});
  }
  res.status(201).json({ booking: presentBooking(booking) });
});

// Link guest tickets saved on this browser to the signed-in account. The ticket secret must match.
r.post('/claim', validate({ body: claimTicketsDto }), async (req, res) => {
  const claimed = [];
  for (const t of req.valid.body.tickets) {
    const b = await Booking.findById(t.id);
    if (!b || !ticketKeyMatches(b.guestAccessHash, t.key)) continue;
    if (b.customer && String(b.customer) !== String(req.user._id)) continue;
    if (!b.customer) {
      b.customer = req.user._id;
      await b.save();
    }
    claimed.push(String(b._id));
  }
  res.json({ claimed });
});

r.get('/mine', validate({ query: mineQuery }), async (req, res) => {
  const { scope, page, limit } = req.valid.query;
  const tzNow = (tz) => nowInZone(tz || 'Asia/Kolkata').date;
  const today = tzNow();
  const filter =
    scope === 'active'
      ? { customer: req.user._id, status: { $in: ['waiting', 'serving'] }, date: { $gte: today } }
      : { customer: req.user._id, $or: [{ status: { $in: ['done', 'no_show', 'cancelled'] } }, { date: { $lt: today } }] };
  const [rows, total] = await Promise.all([
    Booking.find(filter).sort({ date: scope === 'active' ? 1 : -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('shop', 'name slug area city').lean(),
    Booking.countDocuments(filter),
  ]);
  res.json({ total, bookings: await attachLive(rows) });
});

r.get('/:id', validate({ params: idParam }), async (req, res) => {
  const b = await Booking.findById(req.valid.params.id).lean();
  if (!b || String(b.customer) !== String(req.user._id)) throw notFound('Booking not found');
  res.json({ booking: await presentTicket(b) });
});

r.post('/:id/cancel', validate({ params: idParam }), async (req, res) => {
  const updated = await Booking.findOneAndUpdate(
    { _id: req.valid.params.id, customer: req.user._id, status: 'waiting' },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' }
  );
  if (!updated) {
    const existing = await Booking.findById(req.valid.params.id).select('customer').lean();
    if (!existing || String(existing.customer) !== String(req.user._id)) throw notFound('Booking not found');
    throw conflict('This booking can no longer be cancelled.');
  }
  if (updated.type === 'queue') {
    const shop = await Shop.findById(updated.shop).lean();
    if (shop) notifyQueueTurnUpdates(shop, updated.date).catch(() => {});
  }
  res.json({ booking: presentBooking(updated) });
});

r.post('/:id/step-back', validate({ params: idParam }), async (req, res) => {
  const target = await Booking.findById(req.valid.params.id).select('customer').lean();
  if (!target || String(target.customer) !== String(req.user._id)) throw notFound('Booking not found');
  res.json({ booking: await stepBackInLine(req.valid.params.id) });
});

r.post('/:id/push', validate({ params: idParam, body: pushSubscriptionDto }), async (req, res) => {
  const b = await Booking.findById(req.valid.params.id);
  if (!b || String(b.customer) !== String(req.user._id)) throw notFound('Booking not found');
  const sub = req.valid.body;
  const rest = (b.pushSubscriptions || []).filter((s) => s.endpoint !== sub.endpoint).slice(-2);
  b.pushSubscriptions = [...rest, sub];
  await b.save();
  if (b.type === 'queue' && ['waiting', 'serving'].includes(b.status)) {
    const shop = await Shop.findById(b.shop).lean();
    if (shop) notifyQueueTurnUpdates(shop, b.date).catch(() => {});
  }
  res.json({ ok: true, hasPush: true });
});

r.delete('/:id/push', validate({ params: idParam, body: pushDeleteDto }), async (req, res) => {
  const b = await Booking.findById(req.valid.params.id);
  if (!b || String(b.customer) !== String(req.user._id)) throw notFound('Booking not found');
  const { endpoint } = req.valid.body;
  b.pushSubscriptions = endpoint ? (b.pushSubscriptions || []).filter((s) => s.endpoint !== endpoint) : [];
  await b.save();
  res.json({ ok: true, hasPush: b.pushSubscriptions.length > 0 });
});

r.post('/:id/review', validate({ params: idParam, body: reviewDto }), async (req, res) => {
  const b = await Booking.findOneAndUpdate(
    { _id: req.valid.params.id, customer: req.user._id, status: 'done', reviewed: false },
    { $set: { reviewed: true } },
    { returnDocument: 'after' }
  );
  if (!b) {
    const existing = await Booking.findById(req.valid.params.id).select('customer status reviewed').lean();
    if (!existing || String(existing.customer) !== String(req.user._id)) throw notFound('Booking not found');
    if (existing.status !== 'done') throw forbidden('You can rate a visit after it is completed.');
    throw conflict('You already rated this visit.');
  }
  const { stars, comment, isPublic } = req.valid.body;
  try {
    await Review.create({ shop: b.shop, customer: req.user._id, booking: b._id, stars, comment, isPublic: comment ? isPublic : true });
  } catch (err) {
    await Booking.updateOne({ _id: b._id }, { $set: { reviewed: false } }).catch(() => {});
    throw err;
  }
  await withMemoryLock(`shop-rate:${b.shop}`, async () => {
    const shop = await Shop.findById(b.shop);
    shop.ratingAvg = (shop.ratingAvg * shop.ratingCount + stars) / (shop.ratingCount + 1);
    shop.ratingCount += 1;
    await shop.save();
  });
  res.status(201).json({ ok: true });
});

export default r;
