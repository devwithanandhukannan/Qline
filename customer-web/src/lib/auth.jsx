'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, wakeServer } from './api';
import { syncGuestTickets } from './tickets';
import { useToast } from '@/components/ui';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const toast = useToast();

  const signIn = useCallback(async (next) => {
    let claimed = [];
    try {
      claimed = await syncGuestTickets(api);
    } catch {}
    setUser(next);
    if (claimed.length === 1) toast.show('Your booking is now on this account');
    else if (claimed.length > 1) toast.show('Your bookings are now on this account');
    return next;
  }, [toast]);

  useEffect(() => {
    let alive = true;
    wakeServer();
    api('/auth/me')
      .then((r) => alive && signIn(r.user))
      .catch(() => {})
      .finally(() => alive && setReady(true));
    const out = () => setUser(null);
    window.addEventListener('qline:signed-out', out);
    return () => {
      alive = false;
      window.removeEventListener('qline:signed-out', out);
    };
  }, [signIn]);

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST', body: {} }).catch(() => {});
    setUser(null);
  }, []);

  return <Ctx.Provider value={{ user, setUser, signIn, ready, logout }}>{children}</Ctx.Provider>;
}
