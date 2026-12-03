import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { validate, cookieOpts } from '../middleware/core.js';
import { idParam } from '../validators/common.js';
import { joinQueueDto, pushSubscriptionDto, pushDeleteDto, ticketKeyHeader } from '../validators/booking.js';
import { Shop } from '../models/Shop.js';
import { Booking } from '../models/Booking.js';
import { Counter } from '../models/Counter.js';
import { User } from '../models/User.js';
import { AppError, badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { nowInZone } from '../utils/time.js';
import { queueDecision } from '../services/queue.js';
import { presentTicket } from '../services/ticketView.js';
import { stepBackInLine } from '../services/stepBack.js';
import { notifyQueueTurnUpdates } from '../services/webPush.js';
import { withDistributedLock } from '../utils/lock.js';
import { ticketKeyMatches } from '../services/guestKey.js';
import { COUNTED_STATUSES, dailyLimitMessage, overDailyLimit, resolveDeviceId } from '../services/dailyLimit.js';

const r = Router();
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const DEVICE_COOKIE = 'qline_device';
const DEVICE_COOKIE_MS = 400 * 24 * 60 * 60 * 1000;

function deviceIdFor(req, res) {
  const existing = resolveDeviceId({ cookie: req.cookies?.[DEVICE_COOKIE], header: req.get('x-device-id') });
  const id = existing || crypto.randomUUID();
  if (req.cookies?.[DEVICE_COOKIE] !== id) res.cookie(DEVICE_COOKIE, id, cookieOpts(DEVICE_COOKIE_MS));
  return id;
}

const joinLimit = rateLimit({
  windowMs: 10 * 60_000,
  limit: 8,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: { error: 'rate_limited', message: 'Too many queue joins from this network. Please wait a few minutes.' },
});

function phoneKey(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.length < 7) return '';
  return d.length > 10 ? d.slice(-10) : d;
}

function readKey(req) {
  const parsed = ticketKeyHeader.safeParse(req.get('x-ticket-key') || '');
  if (!parsed.success) throw notFound('Booking not found');
  return parsed.data;
}

async function loadGuest(req) {
  const key = readKey(req);
  const b = await Booking.findById(req.valid.params.id);
  if (!b || !b.guestAccessHash) throw notFound('Booking not found');
  if (!ticketKeyMatches(b.guestAccessHash, key)) throw notFound('Booking not found');
  return b;
}

async function nextToken(shopId, date) {
  const c = await Counter.findOneAndUpdate({ key: `${shopId}:${date}` }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
  return c.seq;
}

r.post('/join', joinLimit, validate({ body: joinQueueDto }), async (req, res) => {
  const { slug, serviceIds, name, phone } = req.valid.body;
  const shop = await Shop.findOne({ slug }).lean();
  if (!shop) throw notFound('Shop not found');
  if (shop.isActive === false) throw forbidden('This shop is temporarily turned off by administrator.', 'shop_disabled');

  const chosen = shop.services.filter((s) => s.active && serviceIds.includes(String(s._id)));
  if (chosen.length !== new Set(serviceIds).size) throw badRequest('One of the services is not available', 'bad_service');
  const durationMin = chosen.reduce((a, s) => a + s.durationMin, 0);
  const now = nowInZone(shop.timezone);
  const mine = phoneKey(phone);
  const deviceId = deviceIdFor(req, res);

  const booking = await withDistributedLock([`shop:${shop._id}:${now.date}`, `device:${deviceId}:${shop._id}:${now.date}`], async () => {
    const usedToday = await Booking.countDocuments({ deviceId, shop: shop._id, date: now.date, status: { $in: COUNTED_STATUSES } });
    if (overDailyLimit(usedToday)) throw conflict(dailyLimitMessage.device, 'daily_limit');

    const dayBookings = await Booking.find({ shop: shop._id, date: now.date, status: { $in: ['waiting', 'serving', 'done'] } })
      .select('type status durationMin startedAt token customer guestPhone')
      .lean();
    const d = queueDecision(shop, dayBookings.filter((b) => b.status !== 'done'), durationMin, now);
    if (!d.ok) throw new AppError(409, d.reason, 'queue_unavailable');

    if (mine) {
      const active = dayBookings.filter((b) => b.type === 'queue' && ['waiting', 'serving'].includes(b.status));
      const keys = new Set(active.map((b) => phoneKey(b.guestPhone)).filter(Boolean));
      const custIds = active.filter((b) => b.customer).map((b) => b.customer);
      if (custIds.length) {
        const users = await User.find({ _id: { $in: custIds } }).select('phone').lean();
        for (const u of users) {
          const k = phoneKey(u.phone);
          if (k) keys.add(k);
        }
      }
      if (keys.has(mine)) throw conflict('This phone number is already in the queue.', 'already_queued');
    }

    const token = await nextToken(shop._id, now.date);
    const key = crypto.randomBytes(32).toString('base64url');
    const created = await Booking.create({
      shop: shop._id,
      date: now.date,
      type: 'queue',
      token,
      queueOrder: token * 100,
      partySize: 1,
      forName: '',
      guestName: name,
      guestPhone: phone,
      guestAccessHash: sha256(key),
      deviceId,
      services: chosen.map((s) => ({ serviceId: s._id, name: s.name, durationMin: s.durationMin, price: s.price })),
      durationMin,
    });
    return { created, key };
  });

  notifyQueueTurnUpdates(shop, now.date).catch(() => {});
  res.status(201).json({ booking: await presentTicket(booking.created.toObject()), ticketKey: booking.key });
});

r.get('/:id', validate({ params: idParam }), async (req, res) => {
  const b = await loadGuest(req);
  res.json({ booking: await presentTicket(b.toObject()) });
});

r.post('/:id/cancel', validate({ params: idParam }), async (req, res) => {
  const b = await loadGuest(req);
  const updated = await Booking.findOneAndUpdate(
    { _id: b._id, guestAccessHash: b.guestAccessHash, status: 'waiting' },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' }
  );
  if (!updated) throw conflict('This booking can no longer be cancelled.');
  const shop = await Shop.findById(updated.shop).lean();
  if (shop) notifyQueueTurnUpdates(shop, updated.date).catch(() => {});
  res.json({ booking: await presentTicket(updated.toObject()) });
});

r.post('/:id/step-back', validate({ params: idParam }), async (req, res) => {
  const b = await loadGuest(req);
  res.json({ booking: await stepBackInLine(b._id) });
});

r.post('/:id/push', validate({ params: idParam, body: pushSubscriptionDto }), async (req, res) => {
  const b = await loadGuest(req);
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
  const b = await loadGuest(req);
  const { endpoint } = req.valid.body;
  b.pushSubscriptions = endpoint ? (b.pushSubscriptions || []).filter((s) => s.endpoint !== endpoint) : [];
  await b.save();
  res.json({ ok: true, hasPush: b.pushSubscriptions.length > 0 });
});

export default r;
