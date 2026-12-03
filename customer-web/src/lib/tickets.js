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
