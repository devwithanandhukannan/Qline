'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Shell from '@/components/Shell';
import { Empty, Segmented } from '@/components/ui';
import { Ticket } from '@/components/icons';
import TicketCard from '@/components/TicketCard';
import { TicketCardSkeleton } from '@/components/Skeletons';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { forgetGuestTicket, listGuestTickets, ticketHeaders } from '@/lib/tickets';

const ACTIVE = ['waiting', 'serving'];
const SCOPES = [{ value: 'active', label: 'Upcoming' }, { value: 'past', label: 'History' }];

function todayInKolkata() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function isUpcoming(b) {
  return ACTIVE.includes(b.status) && b.date >= todayInKolkata();
}

function byScope(rows, scope) {
  const list = rows.filter((b) => (scope === 'active' ? isUpcoming(b) : !isUpcoming(b)));
  list.sort((a, b) => {
    const byDate = scope === 'active' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date);
    return byDate || String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
  return list;
}

async function loadGuestBookings() {
  const saved = listGuestTickets();
  const rows = [];
  await Promise.all(saved.map(async (t) => {
    try {
      const r = await api(`/tickets/${t.id}`, { headers: ticketHeaders(t.id) });
      if (r?.booking) rows.push(r.booking);
    } catch (e) {
      if (e?.status === 404) forgetGuestTicket(t.id);
    }
  }));
  return rows;
}

function GuestList() {
  const [scope, setScope] = useState('active');
  const [rows, setRows] = useState(null);

  useEffect(() => {
    let alive = true;
    async function load(initial) {
      if (!listGuestTickets().length) {
        if (alive) setRows([]);
        return;
      }
      try {
        const next = await loadGuestBookings();
        if (alive) setRows(next);
      } catch {
        if (alive && initial) setRows([]);
      }
    }
    load(true);
    const t = setInterval(() => document.visibilityState === 'visible' && load(false), 10000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const shown = rows ? byScope(rows, scope) : null;

  return (
    <div className="stack">
      <h1 className="enter">Bookings</h1>
      <p className="small muted">Saved on this device. Sign in from Account and they move to your account.</p>
      <Segmented value={scope} onChange={setScope} options={SCOPES} />
      {!shown && <TicketCardSkeleton count={3} />}
      {shown && shown.length === 0 && (
        <Empty icon={<Ticket />} title={scope === 'active' ? 'Nothing booked' : 'No history yet'} action={scope === 'active' ? <Link href="/explore" className="btn">Find a shop</Link> : null}>
          {scope === 'active' ? 'Join a queue and it will show up here, even before you sign in.' : 'Completed visits on this device appear here.'}
        </Empty>
      )}
      {shown && shown.length > 0 && (
        <div className="stack enter" style={{ gap: 14 }}>
          {shown.map((b) => (
            <TicketCard key={b.id} booking={b} />
          ))}
        </div>
      )}
    </div>
  );
}

function List() {
  const [scope, setScope] = useState('active');
  const [rows, setRows] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);

  useEffect(() => {
    setRows(null);
    setPage(1);
    api(`/bookings/mine?scope=${scope}&page=1&limit=20`).then((r) => {
      setRows(r.bookings);
      setTotal(r.total);
    });
    if (scope !== 'active') return;
    const t = setInterval(() => document.visibilityState === 'visible' && api('/bookings/mine?scope=active&limit=20').then((r) => setRows(r.bookings)).catch(() => {}), 10000);
    return () => clearInterval(t);
  }, [scope]);

  async function loadMore() {
    setMore(true);
    const r = await api(`/bookings/mine?scope=${scope}&page=${page + 1}&limit=20`);
    setRows((x) => [...x, ...r.bookings]);
    setPage(page + 1);
    setMore(false);
  }

  return (
    <div className="stack">
      <h1 className="enter">Bookings</h1>
      <Segmented value={scope} onChange={setScope} options={SCOPES} />
      {!rows && <TicketCardSkeleton count={3} />}
      {rows && rows.length === 0 && (
        <Empty icon={<Ticket />} title={scope === 'active' ? 'Nothing booked' : 'No history yet'} action={scope === 'active' ? <Link href="/explore" className="btn">Find a shop</Link> : null}>
          {scope === 'active' ? 'Join a queue and it will show up here.' : 'Completed visits appear here.'}
        </Empty>
      )}
      {rows && rows.length > 0 && (
        <div className="stack enter" style={{ gap: 14 }}>
          {rows.map((b) => (
            <TicketCard key={b.id} booking={b} />
          ))}
        </div>
      )}
      {more && <TicketCardSkeleton count={1} />}
      {rows && rows.length < total && !more && <button className="btn secondary block" onClick={loadMore}>Load more</button>}
    </div>
  );
}

function Loading() {
  return (
    <div className="stack">
      <div style={{ height: 34, width: '40%' }} className="skeleton" />
      <div style={{ height: 40, width: 200, borderRadius: 999 }} className="skeleton" />
      <TicketCardSkeleton count={3} />
    </div>
  );
}

export default function Bookings() {
  const { user, ready } = useAuth();
  return (
    <Shell>
      {!ready ? <Loading /> : user ? <List /> : <GuestList />}
    </Shell>
  );
}
