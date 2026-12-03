import { openStatus } from './schedule.js';
import { minToHHMM } from '../utils/time.js';

export function remainingMin(b) {
  if (b.status === 'serving' && b.startedAt) {
    const elapsed = Math.max(0, Math.floor((Date.now() - new Date(b.startedAt).getTime()) / 60000));
    return Math.max(2, (b.durationMin || 0) - elapsed);
  }
  return b.durationMin || 0;
}

// People already in the chair (any booking) plus everyone waiting in today's queue.
// A leftover appointment is counted too, so the wait is not shorter than the real line.
function lineLoad(todays) {
  let work = 0;
  let ahead = 0;
  for (const b of todays) {
    const inChair = b.status === 'serving';
    const waitingTurn = b.status === 'waiting' && (b.type === 'queue' || b.type === 'slot');
    if (!inChair && !waitingTurn) continue;
    work += inChair ? remainingMin(b) : b.durationMin || 0;
    ahead += 1;
  }
  return { work, ahead };
}

// Waiting time for a NEW person joining the live queue.
export function estimateQueue(shop, todays, now) {
  const status = openStatus(shop, now);
  const cap = status.capacity || 1;
  const { work, ahead } = lineLoad(todays);
  const delay = shop.settings.delayMin || 0;
  const waitMin = Math.ceil(work / cap) + delay;
  return { ahead, waitMin, capacity: cap, status };
}

// Can a new queue member still be finished before closing?
export function queueDecision(shop, todays, durationMin, now) {
  const { settings } = shop;
  const est = estimateQueue(shop, todays, now);
  if (est.status.state !== 'open') {
    const until = est.status.state === 'later' && est.status.opensAtMin != null
      ? `The shop is closed until ${minToHHMM(est.status.opensAtMin)}. You can join the queue once it opens.`
      : 'The shop is closed right now.';
    return { ok: false, reason: until, ...est };
  }
  if (settings.queuePaused) return { ok: false, reason: 'The queue is paused by the shop for a moment.', ...est };
  if (est.ahead >= settings.maxQueue) return { ok: false, reason: 'The queue is full for today.', ...est };
  if (now.minutes + est.waitMin + durationMin > est.status.closesAt) {
    return { ok: false, reason: 'The queue has reached closing time for today. Please come back when the shop is open.', ...est };
  }
  return { ok: true, ...est };
}

// Position and ETA for an existing booking
export function positionOf(booking, shop, todays) {
  if (booking.status !== 'waiting' && booking.status !== 'serving') return null;
  const cap = Math.max(1, shop._cap ?? 1);
  if (booking.status === 'serving') return { ahead: 0, etaMin: 0, canStepBack: false };
  const orderOf = (x) => x.queueOrder ?? x.token * 100;
  const waiting = todays
    .filter((b) => b.type === 'queue' && b.status === 'waiting')
    .sort((a, b) => orderOf(a) - orderOf(b) || a.token - b.token);
  const idx = waiting.findIndex((b) => String(b._id) === String(booking._id));
  if (idx < 0) return null;
  let work = 0;
  for (const b of todays) if (b.status === 'serving') work += remainingMin(b);
  for (const b of waiting.slice(0, idx)) work += b.durationMin || 0;
  for (const b of todays) if (b.type === 'slot' && b.status === 'waiting') work += b.durationMin || 0;
  const servingCount = todays.filter((b) => b.status === 'serving').length;
  const slotWaiting = todays.filter((b) => b.type === 'slot' && b.status === 'waiting').length;
  return {
    ahead: idx + servingCount + slotWaiting,
    etaMin: Math.ceil(work / cap) + (shop.settings.delayMin || 0),
    canStepBack: (booking.steppedBackCount || 0) < 2 && idx < waiting.length - 1,
  };
}
