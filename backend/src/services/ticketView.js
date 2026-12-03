import { Shop } from '../models/Shop.js';
import { Booking } from '../models/Booking.js';
import { notFound } from '../utils/errors.js';
import { capacityOn, openStatus } from './schedule.js';
import { positionOf } from './queue.js';
import { presentBooking } from './present.js';

async function lineFor(shop, date) {
  return Booking.find({
    shop: shop._id,
    date,
    status: { $in: ['waiting', 'serving'] },
  })
    .select('type status durationMin startedAt token queueOrder steppedBackCount')
    .lean();
}

export async function presentTicket(booking) {
  const shop = await Shop.findById(booking.shop).lean();
  if (!shop) throw notFound('Shop not found');
  let live = null;
  if (booking.type === 'queue' && ['waiting', 'serving'].includes(booking.status)) {
    const todays = await lineFor(shop, booking.date);
    const pos = positionOf(booking, { settings: shop.settings, _cap: capacityOn(shop, booking.date) }, todays);
    const nowServing = todays.filter((x) => x.status === 'serving').map((x) => x.token);
    live = { ...(pos || {}), nowServing };
  }
  const st = openStatus(shop);
  return presentBooking(booking, {
    live,
    shop: { name: shop.name, slug: shop.slug, phone: shop.phone, address: shop.address, area: shop.area, city: shop.city },
    graceMin: shop.settings.graceMin,
    delay: shop.settings.delayMin ? { min: shop.settings.delayMin, note: shop.settings.delayNote } : null,
    shopState: st.state,
  });
}

// Adds the live place in line to a list of a customer's own bookings.
export async function attachLive(rows) {
  const need = rows.filter((b) => b.type === 'queue' && ['waiting', 'serving'].includes(b.status));
  const shopIds = [...new Set(need.map((b) => String(b.shop?._id || b.shop)))];
  const dates = [...new Set(need.map((b) => b.date))];
  const [shops, liveRows] = await Promise.all([
    shopIds.length ? Shop.find({ _id: { $in: shopIds } }).lean() : [],
    shopIds.length
      ? Booking.find({ shop: { $in: shopIds }, date: { $in: dates }, status: { $in: ['waiting', 'serving'] } })
          .select('shop date type status durationMin startedAt token queueOrder steppedBackCount')
          .lean()
      : [],
  ]);
  const shopMap = new Map(shops.map((s) => [String(s._id), s]));
  const groups = new Map();
  for (const b of liveRows) {
    const key = `${b.shop}:${b.date}`;
    const list = groups.get(key) || [];
    list.push(b);
    groups.set(key, list);
  }
  return rows.map((b) => {
    const shopId = String(b.shop?._id || b.shop);
    const full = shopMap.get(shopId);
    let live = null;
    if (full && b.type === 'queue' && ['waiting', 'serving'].includes(b.status)) {
      const todays = groups.get(`${full._id}:${b.date}`) || [];
      const pos = positionOf(b, { settings: full.settings, _cap: capacityOn(full, b.date) }, todays);
      const nowServing = todays.filter((x) => x.status === 'serving').map((x) => x.token);
      live = pos ? { ...pos, nowServing } : null;
    }
    const shop = b.shop && b.shop.name ? { name: b.shop.name, slug: b.shop.slug, area: b.shop.area, city: b.shop.city } : null;
    return presentBooking(b, { live, shop });
  });
}
