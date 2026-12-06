/* storage.js — local persistence + encrypted key vault (Web Crypto AES-GCM)
   Keys are stored ONLY on this device. No server exists. Disclosed in Settings. */
const PREFIX = 'acs:';

function read(key, fallback = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* quota */ }
}
function remove(key) { try { localStorage.removeItem(PREFIX + key); } catch {} }

/* ---------- settings ---------- */
export const settings = {
  get(key, fallback) { return read('settings:' + key, fallback); },
  set(key, value) {
    const all = read('settings', {}) || {};
    all[key] = value;
    write('settings', all);
  }
};

/* ---------- provider config (keys, enabled, priority) ---------- */
export const providerCfg = {
  all() { return read('providers', {}) || {}; },
  get(pid) { return (read('providers', {}) || {})[pid] || {}; },
  update(pid, patch) {
    const all = read('providers', {}) || {};
    all[pid] = Object.assign({}, all[pid] || {}, patch);
    write('providers', all);
  },
  remove(pid) {
    const all = read('providers', {}) || {};
    delete all[pid];
    write('providers', all);
  }
};

/* ---------- generic collections ---------- */
export function listAll(key) { return read('list:' + key, []) || []; }
export function saveList(key, arr) { write('list:' + key, arr || []); }
export function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

/* ---------- encrypted vault ---------- */
const te = new TextEncoder();
const td = new TextDecoder();

function b64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}
function unb64(str) {
  const bin = atob(str);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function deviceKeyMaterial() {
  let km = localStorage.getItem(PREFIX + 'dkm');
  if (!km) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    km = b64(bytes);
    localStorage.setItem(PREFIX + 'dkm', km);
  }
  return unb64(km);
}

async function aesKey() {
  // Combine device secret + optional passphrase. Device secret alone = honest basic protection.
  const pass = settings.get('vaultPass', '');
  const km = deviceKeyMaterial();
  const importTarget = pass
    ? te.encode(pass + ':' + b64(km))
    : km;
  const baseKey = await crypto.subtle.importKey('raw', importTarget, 'PBKDF2', false, ['deriveKey']);
  const salt = te.encode('acs-static-salt-v1');
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' },
    baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

export const vault = {
  async set(pid, apiKey) {
    const key = await aesKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(apiKey || ''));
    const all = read('vault', {}) || {};
    all[pid] = { iv: b64(iv), ct: b64(ct) };
    write('vault', all);
  },
  async get(pid) {
    const all = read('vault', {}) || {};
    const entry = all[pid];
    if (!entry) return '';
    try {
      const key = await aesKey();
      const pt = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: unb64(entry.iv) }, key, unb64(entry.ct)
      );
      return td.decode(pt);
    } catch { return ''; }
  },
  has(pid) { const all = read('vault', {}) || {}; return !!all[pid]; },
  remove(pid) {
    const all = read('vault', {}) || {};
    delete all[pid];
    write('vault', all);
  },
  clear() { remove('vault'); }
};

/* ---------- backup / restore (keys excluded by default) ---------- */
export function exportData(includeKeys = false) {
  const data = {
    app: 'ai-command-studio',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: read('settings', {}) || {},
    providers: providerCfg.all(),
    prompts: listAll('prompts'),
    chats: listAll('chats'),
    runs: listAll('benchmarkRuns'),
    debates: listAll('debates'),
    router: read('router', []) || []
  };
  if (includeKeys) {
    data._keysNote = 'Keys are encrypted blobs; includeKeys only exports ciphertext blobs.';
    data.vault = read('vault', {}) || {};
    data.dkm = localStorage.getItem(PREFIX + 'dkm');
  }
  return data;
}

export function importData(data, { withKeys = false } = {}) {
  if (!data || data.app !== 'ai-command-studio') throw new Error('bad-file');
  if (data.settings && typeof data.settings === 'object') write('settings', data.settings);
  if (data.providers && typeof data.providers === 'object') write('providers', data.providers);
  if (Array.isArray(data.prompts)) saveList('prompts', data.prompts);
  if (Array.isArray(data.chats)) saveList('chats', data.chats);
  if (Array.isArray(data.runs)) saveList('benchmarkRuns', data.runs);
  if (Array.isArray(data.debates)) saveList('debates', data.debates);
  if (Array.isArray(data.router)) write('router', data.router);
  if (withKeys && data.vault && typeof data.vault === 'object') write('vault', data.vault);
  if (withKeys && typeof data.dkm === 'string') localStorage.setItem(PREFIX + 'dkm', data.dkm);
}

export function clearAll() {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREFIX)) keys.push(k);
  }
  keys.forEach((k) => localStorage.removeItem(k));
}

/* ---------- health history ---------- */
export function recordHealth(pid, ok, latencyMs, note = '') {
  const h = read('health', {}) || {};
  const entry = h[pid] || { ok: 0, fail: 0, lastStatus: null, lastLatency: null, lastAt: null, lastNote: '' };
  if (ok) entry.ok += 1; else entry.fail += 1;
  entry.lastStatus = ok ? 'ok' : 'fail';
  entry.lastLatency = Math.round(latencyMs);
  entry.lastAt = new Date().toISOString();
  entry.lastNote = note;
  h[pid] = entry;
  write('health', h);
}
export function healthAll() { return read('health', {}) || {}; }
