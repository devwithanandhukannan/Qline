'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Shell from '@/components/Shell';
import ShopCard from '@/components/ShopCard';
import Scanner from '@/components/Scanner';
import { Button, Empty, Sheet, cx, useToast } from '@/components/ui';
import { ShopCardSkeleton } from '@/components/Skeletons';
import { Pin, Qr, Search } from '@/components/icons';
import { api } from '@/lib/api';

const CATS = [
  { v: '', l: 'All' },
  { v: 'barber', l: 'Barber' },
  { v: 'salon', l: 'Salon' },
  { v: 'cafe', l: 'Cafe' },
  { v: 'clinic', l: 'Clinic' },
];

export default function Explore() {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [geo, setGeo] = useState(null);
  const [shops, setShops] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const [scan, setScan] = useState(false);
  const [locating, setLocating] = useState(false);
  const seq = useRef(0);

  const load = useCallback(async (nextPage = 1) => {
    const id = ++seq.current;
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (cat) p.set('category', cat);
    if (geo) {
      p.set('lat', geo.lat);
      p.set('lng', geo.lng);
    }
    p.set('page', String(nextPage));
    try {
      const r = await api(`/shops?${p}`);
      if (id !== seq.current) return;
      setTotal(r.total);
      setPage(nextPage);
      setShops((prev) => (nextPage === 1 ? r.shops : [...(prev || []), ...r.shops]));
      setError('');
    } catch (e) {
      if (id === seq.current) setError(e.message);
    }
  }, [q, cat, geo]);

  useEffect(() => {
    const t = setTimeout(() => load(1), q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  // keep queue numbers fresh while the first page is open
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === 'visible' && page === 1 && load(1), 20000);
    return () => clearInterval(t);
  }, [load, page]);

  function nearMe() {
    if (geo) return setGeo(null);
    if (!navigator.geolocation) return toast.error('Location is not available on this device');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        toast.error('Allow location to sort shops by distance');
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }

  return (
    <Shell>
      <div className="stack">
        <div className="row between enter">
          <h1>Find a shop</h1>
          <Button variant="secondary" className="icon" onClick={() => setScan(true)} aria-label="Scan a shop QR code"><Qr /></Button>
        </div>

        <div className="enter" style={{ position: 'relative' }}>
          <Search width="20" height="20" style={{ position: 'absolute', left: 16, top: 15, color: 'var(--fg-3)' }} />
          <input className="input" style={{ paddingLeft: 46 }} placeholder="Shop name, area or city" value={q} onChange={(e) => setQ(e.target.value)} type="search" aria-label="Search shops" maxLength={60} />
        </div>

        <div className="chips enter">
          <button className={cx('chip', geo && 'on')} onClick={nearMe} disabled={locating}>
            <Pin width="16" height="16" /> {locating ? 'Locating…' : 'Near me'}
          </button>
          {CATS.map((c) => (
            <button key={c.v} className={cx('chip', cat === c.v && 'on')} onClick={() => setCat(c.v)}>{c.l}</button>
          ))}
        </div>

        {error && <div className="card center"><p className="muted">{error}</p><Button variant="secondary" size="sm" onClick={() => load(1)} style={{ marginTop: 12 }}>Try again</Button></div>}

        {!shops && !error && <ShopCardSkeleton count={3} />}

        {shops && shops.length === 0 && (
          <Empty icon={<Search />} title="No shops found">
            {q || cat ? 'Try a different name, or clear the filters.' : 'No shops have joined yet. Ask your favourite shop to join Qline.'}
          </Empty>
        )}

        {shops && shops.length > 0 && (
          <div className="stack">
            {shops.map((s) => <ShopCard key={s.id} shop={s} />)}
            {shops.length < total && (
              <Button
                variant="secondary"
                block
                loading={more}
                onClick={async () => {
                  setMore(true);
                  await load(page + 1);
                  setMore(false);
                }}
              >
                Load more
              </Button>
            )}
          </div>
        )}
      </div>

      <Sheet open={scan} onClose={() => setScan(false)} title="Scan shop QR">
        {scan && <Scanner onSlug={(slug) => { setScan(false); router.push(`/s/${slug}`); }} />}
      </Sheet>
    </Shell>
  );
}
