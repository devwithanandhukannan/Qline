const keyOf = (id) => `qline:ticket:${id}`;
const LIST = 'qline:guest-tickets';

export function saveGuestTicket(id, key) {
  try {
    localStorage.setItem(keyOf(id), key);
    const list = JSON.parse(localStorage.getItem(LIST) || '[]').filter((x) => x !== id);
    list.unshift(id);
    localStorage.setItem(LIST, JSON.stringify(list.slice(0, 20)));
  } catch {}
}

export function guestKey(id) {
  try {
    return localStorage.getItem(keyOf(id)) || '';
  } catch {
    return '';
  }
}

export function ticketHeaders(id) {
  const key = guestKey(id);
  return key ? { 'X-Ticket-Key': key } : null;
}

export function listGuestTickets() {
  try {
    const ids = JSON.parse(localStorage.getItem(LIST) || '[]');
    if (!Array.isArray(ids)) return [];
    return ids.map((id) => ({ id, key: guestKey(id) })).filter((t) => t.id && t.key);
  } catch {
    return [];
  }
}

export function forgetGuestTicket(id) {
  try {
    localStorage.removeItem(keyOf(id));
    const list = JSON.parse(localStorage.getItem(LIST) || '[]').filter((x) => x !== id);
    localStorage.setItem(LIST, JSON.stringify(list));
  } catch {}
}

let syncing = null;

// Attach this browser's guest tickets to the signed-in account. Safe to call more than once.
export function syncGuestTickets(api) {
  if (syncing) return syncing;
  const tickets = listGuestTickets();
  if (!tickets.length) return Promise.resolve([]);
  syncing = api('/bookings/claim', { method: 'POST', body: { tickets } })
    .then((r) => {
      const claimed = Array.isArray(r?.claimed) ? r.claimed : [];
      for (const id of claimed) forgetGuestTicket(id);
      return claimed;
    })
    .finally(() => {
      syncing = null;
    });
  return syncing;
}
