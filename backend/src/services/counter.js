import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { forbidden } from '../utils/errors.js';

export const COUNTER_COOKIE = 'qline_counter';

function pinTag(pinHash) {
  return crypto.createHash('sha256').update(String(pinHash)).digest('hex').slice(0, 16);
}

export function signCounter(shopId, pinHash) {
  return jwt.sign(
    { purpose: 'counter', shopId: String(shopId), pinTag: pinTag(pinHash) },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '12h' }
  );
}

export function counterUnlocked(req, shop) {
  if (!shop.settings?.counterPinHash) return true;
  const token = req.cookies?.[COUNTER_COOKIE];
  if (!token) return false;
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
    return payload.purpose === 'counter' && payload.shopId === String(shop._id) && payload.pinTag === pinTag(shop.settings.counterPinHash);
  } catch {
    return false;
  }
}

export function assertCounter(req, shop) {
  if (!counterUnlocked(req, shop)) {
    throw forbidden('Enter the counter PIN to change the line.', 'counter_locked');
  }
}
