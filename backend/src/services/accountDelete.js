import { User } from '../models/User.js';
import { Shop } from '../models/Shop.js';
import { Booking } from '../models/Booking.js';
import { Review } from '../models/Review.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { SlotHold } from '../models/SlotHold.js';
import { conflict } from '../utils/errors.js';

export async function deleteAccount(userId) {
  const shop = await Shop.findOne({ owner: userId }).select('_id name').lean();
  if (shop) {
    throw conflict('This email also runs a shop. The shop has to be closed before the account can be deleted.', 'owns_shop');
  }
  const reviews = await Review.find({ customer: userId }).select('shop').lean();
  const shopIds = [...new Set(reviews.map((r) => String(r.shop)))];
  await Review.deleteMany({ customer: userId });
  for (const id of shopIds) {
    const rest = await Review.find({ shop: id }).select('stars').lean();
    const count = rest.length;
    const avg = count ? rest.reduce((sum, r) => sum + r.stars, 0) / count : 0;
    await Shop.updateOne({ _id: id }, { $set: { ratingAvg: avg, ratingCount: count } });
  }
  await Booking.updateMany(
    { customer: userId },
    { $set: { customer: null, guestName: 'Deleted user', guestPhone: '', guestAccessHash: '', pushSubscriptions: [] } }
  );
  await SlotHold.deleteMany({ customer: userId });
  await RefreshToken.deleteMany({ user: userId });
  await User.deleteOne({ _id: userId });
}
