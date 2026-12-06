/* store.js — namespaced localStorage persistence (guarded for non-browser environments) */
const NS = 'acs.v1.';
const hasLS = () => {
  try { return typeof localStorage !== 'undefined'; } catch { return false; }
};

export function load(key, dflt = null) {
  if (!hasLS()) return dflt;
  try {
    const raw = localStorage.getItem(NS + key);
    return raw == null ? dflt : JSON.parse(raw);
  } catch {
    return dflt;
  }
}

export function save(key, value) {
  if (!hasLS()) return false;
  try {
    localStorage.setItem(NS + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function remove(key) {
  if (!hasLS()) return;
  try { localStorage.removeItem(NS + key); } catch { /* noop */ }
}

export function keys() {
  if (!hasLS()) return [];
  const out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(NS)) out.push(k.slice(NS.length));
  }
  return out;
}

export function usageBytes() {
  let bytes = 0;
  for (const k of keys()) {
    const v = localStorage.getItem(NS + k) || '';
    bytes += v.length * 2 + k.length * 2;
  }
  return bytes;
}

export function wipeAll() {
  for (const k of keys()) remove(k);
}

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function nowISO() { return new Date().toISOString(); }
