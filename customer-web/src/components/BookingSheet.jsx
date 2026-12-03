'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sheet, Button, Input, useToast } from './ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { saveGuestTicket } from '@/lib/tickets';
import { deviceHeaders } from '@/lib/device';
import { mins, money, time12 } from '@/lib/format';

// Confirm sheet for joining the live queue. Signed-in customers use their account.
// Everyone else leaves a name and an optional phone, and keeps the ticket on this device.
export default function BookingSheet({ open, onClose, shop, serviceIds }) {
  const router = useRouter();
  const toast = useToast();
  const { user, ready } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const chosen = shop.services.filter((s) => serviceIds.includes(s.id));
  const total = chosen.reduce((a, s) => a + s.price, 0);
  const duration = chosen.reduce((a, s) => a + s.durationMin, 0);
  const closed = shop.today.state !== 'open';

  async function book() {
    if (busy || !ready || closed || !chosen.length) return;
    if (!user && name.trim().length < 2) {
      setError('Enter your name');
      return;
    }
    if (!user && phone.trim() && !/^[0-9+\-\s]{7,20}$/.test(phone.trim())) {
      setError('Enter a valid phone number');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const r = user
        ? await api('/bookings', { method: 'POST', body: { slug: shop.slug, type: 'queue', serviceIds } })
        : await api('/tickets/join', { method: 'POST', headers: deviceHeaders(), body: { slug: shop.slug, serviceIds, name: name.trim(), phone: phone.trim() } });
      if (!user) saveGuestTicket(r.booking.id, r.ticketKey);
      toast.show('You are in the queue');
      onClose();
      router.push(`/b/${r.booking.id}?new=1`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={shop.name}>
      <div className="stack">
        <div className="list">
          {chosen.map((s) => (
            <div className="item" key={s.id}>
              <span className="grow">{s.name}<br /><span className="small muted">{mins(s.durationMin)}</span></span>
              <span className="num">{money(s.price)}</span>
            </div>
          ))}
          <div className="item" style={{ fontWeight: 600 }}>
            <span className="grow">Total · {mins(duration)}</span>
            <span className="num">{total ? money(total) : ''}</span>
          </div>
        </div>

        <div className="card center stack-sm">
          {closed ? (
            <p className="muted">{shop.today.state === 'later' ? `The shop opens at ${time12(shop.today.opensAt)}. You can join the queue once it opens.` : 'The shop is closed right now.'}</p>
          ) : (
            <>
              <p className="small muted">Estimated wait if you join now</p>
              <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.03em' }} className="num">
                {shop.queue ? (shop.queue.ahead === 0 ? 'No wait' : `~${mins(shop.queue.waitMin)}`) : '-'}
              </div>
              {shop.queue && shop.queue.ahead > 0 && <p className="small muted">{shop.queue.ahead} {shop.queue.ahead === 1 ? 'person is' : 'people are'} ahead of you</p>}
              {shop.queue?.delayNote && <p className="small">{shop.queue.delayNote}</p>}
            </>
          )}
        </div>

        {ready && !user && !closed && (
          <div className="stack-sm">
            <Input label="Your name" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} maxLength={80} autoComplete="name" placeholder="Name on the ticket" />
            <Input label="Phone (optional)" value={phone} onChange={(e) => { setPhone(e.target.value); setError(''); }} maxLength={20} inputMode="tel" autoComplete="tel" hint="So the shop can call if they are running late. The same number cannot hold two spots." />
            <p className="small muted">This device can join this shop 3 times today.</p>
          </div>
        )}

        {ready && user && !closed && <p className="small muted center">You can join this shop 3 times today.</p>}

        {error && <p className="err-text center" role="alert">{error}</p>}

        <Button block loading={busy || !ready} onClick={book} disabled={closed || chosen.length === 0}>
          Join the queue
        </Button>
      </div>
    </Sheet>
  );
}
