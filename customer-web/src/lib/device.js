const KEY = 'qline:device';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function deviceId() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && UUID_RE.test(saved)) return saved;
    const id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export function deviceHeaders() {
  return { 'X-Device-Id': deviceId() };
}
