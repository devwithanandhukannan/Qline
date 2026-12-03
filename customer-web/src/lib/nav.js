const KEY = 'qline:trail';

function read() {
  if (typeof window === 'undefined') return [];
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) || '[]');
    return Array.isArray(value) ? value.filter((entry) => typeof entry === 'string' && entry.startsWith('/')) : [];
  } catch {
    return [];
  }
}

function write(trail) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(trail.slice(-30)));
  } catch {
    // Private mode can block sessionStorage. Back still has a fallback path.
  }
}

// Where Back should go. Drops the current page and any queue ticket under it,
// so the shop and the ticket cannot send the user back and forth.
export function stepBack(trail, current, fallback = '/explore') {
  const path = String(current || '').split('?')[0];
  const next = Array.isArray(trail) ? trail.slice() : [];
  while (next.length) {
    const top = String(next[next.length - 1]).split('?')[0];
    if (top === path || top.startsWith('/b/')) next.pop();
    else break;
  }
  let dest = next.length ? next[next.length - 1] : fallback;
  if (!dest || String(dest).split('?')[0] === path) dest = fallback || '/explore';
  return { dest, trail: next };
}

export function rememberHere() {
  if (typeof window === 'undefined') return;
  const path = window.location.pathname;
  if (!path.startsWith('/')) return;
  const trail = read();
  if (trail[trail.length - 1] === path) return;
  trail.push(path);
  write(trail);
}

export function leaveTarget(current, fallback) {
  const { dest, trail } = stepBack(read(), current, fallback);
  write(trail);
  return dest;
}
