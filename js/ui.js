/* ui.js — DOM helpers, inline icon set, toasts, modals, formatting */

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = String(v);
    else if (k === 'html') node.innerHTML = v; // only used with trusted/internal strings
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else node.setAttribute(k, String(v));
  }
  const append = (c) => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(append); return; }
    if (c instanceof Node) node.appendChild(c);
    else node.appendChild(document.createTextNode(String(c)));
  };
  children.forEach(append);
  return node;
}

/* ---------- inline icon set (24x24, stroke) ---------- */
const PATHS = {
  home: 'M3 11.2 12 4l9 7.2M5.5 9.8V20h13V9.8M10 20v-5.5h4V20',
  hub: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
  chat: 'M4 5.5h16v10.5H9.5L4 20zM8 9h8M8 12.5h5',
  prompts: 'M6.5 3h8l4 4v14h-12zM14.5 3v4.5H19M9.5 12.5h6M9.5 16h6',
  gauge: 'M12 20a8 8 0 1 1 8-8M12 12l3.6-3.4M4.5 17.5h4M15.5 17.5h4',
  debate: 'M7 7.5h13.5l-3.2-3.2M17 16.5H3.5l3.2 3.2',
  route: 'M6 4.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM18 15.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM6 8.5v11M9 17.5h6.5M6 6.5h7a4 4 0 0 1 4 4v5',
  monitor: 'M3 13h4.2l2.2-6.5 3.6 11 2.2-6.5H21',
  history: 'M12 20a8 8 0 1 1 8-8M12 8.5V12l2.8 2M3.8 16.5H8M8 20.2v-4',
  settings: 'M4 8h8.5M16.5 8H20M4 16h3.5M11.5 16H20M15 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM9 14a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  info: 'M12 21a9 9 0 1 1 9-9 9 9 0 0 1-9 9zM12 10.5V16M12 7.2v.2',
  sun: 'M12 16.5a4.5 4.5 0 1 1 4.5-4.5 4.5 4.5 0 0 1-4.5 4.5zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M7 17l-1.5 1.5',
  moon: 'M20 13.6A8.4 8.4 0 1 1 10.4 4a7 7 0 0 0 9.6 9.6z',
  globe: 'M12 21a9 9 0 1 1 9-9 9 9 0 0 1-9 9zM3.5 12h17M12 3.2c3.2 3.6 3.2 13.9 0 17.6M12 3.2c-3.2 3.6-3.2 13.9 0 17.6',
  plus: 'M12 5v14M5 12h14',
  trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.2 10.5v6M13.8 10.5v6',
  play: 'M8 5.5 19 12 8 18.5z',
  stop: 'M7 7h10v10H7z',
  download: 'M12 3.5v11.5M7.5 10.5 12 15l4.5-4.5M4.5 19.5h15',
  upload: 'M12 20.5V9M7.5 13.5 12 9l4.5 4.5M4.5 4.5h15',
  key: 'M14.5 3.5a5 5 0 1 0-4.7 6.6L3.5 16.5V20h3.5l.5-2H9v-2h2l2.3-2.3a5 5 0 0 0 1.2-10.2zM16.5 8a1 1 0 1 1 1-1',
  check: 'M4.5 12.5l5 5L20 7',
  x: 'M5.5 5.5l13 13M18.5 5.5l-13 13',
  refresh: 'M20 12a8 8 0 1 1-2.4-5.7M20.5 3.5V9h-5.5',
  external: 'M13.5 4.5H20V11M20 4.5 11.5 13M9 5.5H4.5v14h14V15',
  search: 'M10 16a6 6 0 1 1 6-6 6 6 0 0 1-6 6zM14.6 14.6 20.5 20.5',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
  edit: 'M4 20h4.2L20 8l-4-4L4 15.8zM14.5 5.5l4 4',
  copy: 'M9.5 9.5h10v10h-10zM4.5 14.5v-10h10',
  send: 'M5 12h13.5M12.8 6.2 19 12l-6.2 5.8',
  bolt: 'M13 3 5.5 13.5H11l-1 7.5L18.5 10H13z',
  shield: 'M12 3 20 6v6c0 5-3.4 7.6-8 9.5C7.4 19.6 4 17 4 12V6z',
  cloud: 'M7 18.5a4.5 4.5 0 1 1 .9-8.9A5.5 5.5 0 0 1 18.5 10a4.25 4.25 0 0 1-1 8.5z',
  cpu: 'M8 8h8v8H8zM5.5 5.5h13v13h-13zM9.5 2.5v3M14.5 2.5v3M9.5 18.5v3M14.5 18.5v3M2.5 9.5h3M2.5 14.5h3M18.5 9.5h3M18.5 14.5h3',
  database: 'M12 7.5c3.9 0 7-1.1 7-2.5S15.9 2.5 12 2.5 5 3.6 5 5s3.1 2.5 7 2.5zM5 5v14c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V5M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5',
  sparkle: 'M12 3l1.9 5.4L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.6zM19 15l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  warning: 'M12 4 2.5 20h19zM12 10v4.5M12 17.3v.2',
  arrow: 'M5 12h13.5M12.5 5.5 19 12l-6.5 6.5',
  install: 'M12 3v11M7.5 9.5 12 14l4.5-4.5M5 17.5v3h14v-3'
};

export function icon(name) {
  const p = PATHS[name] || PATHS.info;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
}

/* ---------- toasts ---------- */
let toastTimer = null;
export function toast(msg, kind = 'info', ms = 3200) {
  const root = document.getElementById('toasts');
  if (!root) return;
  const node = el('div', { class: `toast ${kind}` }, msg);
  root.appendChild(node);
  setTimeout(() => node.remove(), ms);
}

/* ---------- modal ---------- */
export function modal(title, bodyNode, { center = false, foot = null } = {}) {
  const root = document.getElementById('modalRoot');
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); if (onCloseCb) onCloseCb(); };
  let onCloseCb = null;
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const overlay = el('div', { class: `overlay${center ? ' center' : ''}` });
  const box = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' });
  const head = el('div', { class: 'modal-head' },
    el('h3', { text: title }),
    el('button', { class: 'btn icon ghost', html: icon('x'), 'aria-label': 'close', onclick: close })
  );
  const body = el('div', { class: 'modal-body' }, bodyNode);
  box.appendChild(head); box.appendChild(body);
  if (foot) {
    const f = el('div', { class: 'modal-foot' });
    foot.forEach((b) => f.appendChild(b));
    box.appendChild(f);
  }
  overlay.appendChild(box);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.addEventListener('keydown', onKey);
  root.appendChild(overlay);
  return { close, box, setOnClose(fn) { onCloseCb = fn; } };
}

export function confirmDlg(message, { okLabel = 'OK', danger = true } = {}) {
  return new Promise((resolve) => {
    const body = el('div', { class: 'muted small', text: message });
    const okBtn = el('button', { class: `btn ${danger ? 'danger' : 'primary'}`, text: okLabel });
    const cancelBtn = el('button', { class: 'btn ghost', text: 'Cancel' });
    const m = modal('Confirm', body, { center: true, foot: [cancelBtn, okBtn] });
    okBtn.addEventListener('click', () => { m.close(); resolve(true); });
    cancelBtn.addEventListener('click', () => { m.close(); resolve(false); });
    m.setOnClose(() => resolve(false));
  });
}

/* ---------- formatting ---------- */
export function fmtBytes(b) {
  if (!b && b !== 0) return '—';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
}
export function fmtMs(ms) {
  if (ms == null || isNaN(ms)) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(ms < 10000 ? 2 : 1)} s`;
}
export function fmtCost(amount) {
  if (amount == null || isNaN(amount)) return '—';
  if (amount === 0) return '$0';
  if (amount < 0.01) return `$${amount.toPrecision(3)}`;
  return `$${amount.toFixed(4)}`;
}
export function fmtNum(n) {
  if (n == null || isNaN(n)) return '—';
  return Number(n).toLocaleString('en-US');
}
export function fmtPct(x) { return x == null ? '—' : `${Math.round(x * 100)}%`; }
export function timeAgo(ts, lang = 'fa') {
  if (!ts) return '—';
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return lang === 'fa' ? 'همین حالا' : 'just now';
  if (m < 60) return lang === 'fa' ? `${m} دقیقه پیش` : `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return lang === 'fa' ? `${h} ساعت پیش` : `${h}h ago`;
  const d = Math.floor(h / 24);
  return lang === 'fa' ? `${d} روز پیش` : `${d}d ago`;
}
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

/* ---------- actions ---------- */
export function download(filename, text, mime = 'application/json') {
  const blob = new Blob([text], { type: mime + ';charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch { return false; }
  }
}

/* ---------- streaming text box (rAF-buffered) ---------- */
export function streamBox(node, { cursorHtml = '<span class="cursor"></span>' } = {}) {
  let buf = '';
  let done = false;
  let scheduled = false;
  const flush = () => {
    scheduled = false;
    node.innerHTML = '';
    const span = document.createElement('span');
    span.textContent = buf;
    node.appendChild(span);
    if (!done) {
      const cur = document.createElement('span');
      cur.innerHTML = cursorHtml;
      node.appendChild(cur);
    }
    node.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  };
  return {
    append(chunk) {
      buf += chunk;
      if (!scheduled) { scheduled = true; requestAnimationFrame(flush); }
    },
    finalize() {
      done = true;
      if (scheduled) return;
      flush();
    },
    get text() { return buf; }
  };
}

export function barChart(rows, { max = null } = {}) {
  const wrap = el('div', { class: 'barchart' });
  const top = max ?? Math.max(...rows.map((r) => r.value || 0), 1);
  rows.forEach((r) => {
    wrap.appendChild(el('div', { class: 'bar-row' },
      el('span', { class: 'muted', text: r.label }),
      el('div', { class: 'bar-track' },
        el('div', { class: 'bar-fill', style: { width: `${Math.max(2, ((r.value || 0) / top) * 100)}%` } })),
      el('span', { class: 'mono', text: r.display ?? String(r.value ?? '—') })
    ));
  });
  return wrap;
}

export function emptyState(msg) {
  return el('div', { class: 'card hint', text: msg });
}
