/* app.js — shell: router, drawer, theme, language, toast, install prompt */
import { setLang, getLang, t, isRTL } from './i18n.js';
import { settings } from './storage.js';
import { renderHub } from './views/hub.js';
import { renderChat } from './views/chat.js';
import { renderPrompts } from './views/prompts.js';
import { renderBenchmark } from './views/benchmark.js';
import { renderDebate } from './views/debate.js';
import { renderRouterView } from './views/router.js';
import { renderLocal } from './views/local.js';
import { renderSettings } from './views/settings.js';

export const VIEWS = [
  { id: 'hub', icon: '◆', render: renderHub, sec: 'main' },
  { id: 'chat', icon: '◇', render: renderChat, sec: 'main' },
  { id: 'prompts', icon: '✎', render: renderPrompts, sec: 'main' },
  { id: 'benchmark', icon: '⚡', render: renderBenchmark, sec: 'main' },
  { id: 'settings', icon: '⚙', render: renderSettings, sec: 'main' },
  { id: 'debate', icon: '⚔', render: renderDebate, sec: 'tools' },
  { id: 'router', icon: '⇄', render: renderRouterView, sec: 'tools' },
  { id: 'local', icon: '▣', render: renderLocal, sec: 'tools' }
];

let currentView = 'hub';
let deferredInstall = null;

/* ---------- tiny DOM helpers shared by all views ---------- */
export function h(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  return tpl.content.firstElementChild;
}
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}
let toastTimer = null;
export function toast(msg, kind = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast ' + kind;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
}
export function openModal(contentHtml, onClose = null) {
  const root = document.getElementById('modalRoot');
  root.innerHTML = '';
  const box = h('<div class="modal" role="dialog" aria-modal="true">' + contentHtml + '</div>');
  root.appendChild(box);
  root.hidden = false;
  const dismiss = () => { root.hidden = true; root.innerHTML = ''; if (onClose) onClose(); };
  root.onclick = (e) => { if (e.target === root) dismiss(); };
  box.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', dismiss));
  return { box, dismiss };
}
export function fmtMs(ms) {
  if (ms == null || isNaN(ms)) return '—';
  return ms >= 1000 ? (ms / 1000).toFixed(2) + 's' : Math.round(ms) + 'ms';
}
export function go(viewId) {
  if (location.hash !== '#/' + viewId) location.hash = '#/' + viewId;
  else navigate(viewId);
}

/* ---------- navigation ---------- */
function navigate(viewId) {
  const view = VIEWS.find((v) => v.id === viewId) || VIEWS[0];
  currentView = view.id;
  const container = document.getElementById('view');
  container.innerHTML = '';
  try {
    view.render(container);
  } catch (err) {
    container.appendChild(h('<div class="card"><h3>' + t('common.failed') + '</h3><p class="mono small">' + esc(err.message) + '</p></div>'));
  }
  document.querySelectorAll('.bottom-nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.nav === view.id);
  });
  buildDrawer();
  window.scrollTo({ top: 0 });
}

function buildDrawer() {
  const drawer = document.getElementById('drawer');
  const secLabel = (sec) => '<div class="drawer-sec">' + t(sec === 'main' ? 'drawer.main' : 'drawer.tools') + '</div>';
  let html = '';
  let lastSec = null;
  for (const v of VIEWS) {
    if (v.sec !== lastSec) { html += secLabel(v.sec); lastSec = v.sec; }
    html += '<a href="#/' + v.id + '" class="' + (v.id === currentView ? 'active' : '') + '">'
      + '<span class="nav-ic">' + v.icon + '</span>' + esc(t('nav.' + v.id)) + '</a>';
  }
  drawer.innerHTML = html;
}

/* ---------- theme ---------- */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.getElementById('themeBtn').textContent = theme === 'dark' ? '☀' : '☾';
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#0b1020' : '#f4f6fb';
}

/* ---------- boot ---------- */
function boot() {
  // theme + language from saved settings
  applyTheme(settings.get('theme', 'dark'));
  setLang(settings.get('lang', 'fa'));

  document.getElementById('themeBtn').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    settings.set('theme', next);
    applyTheme(next);
  });
  document.getElementById('langBtn').addEventListener('click', () => {
    const next = getLang() === 'fa' ? 'en' : 'fa';
    settings.set('lang', next);
    setLang(next);
    navigate(currentView);
    buildDrawer();
    toast(t('lang.switched'));
  });

  // drawer
  const drawer = document.getElementById('drawer');
  const backdrop = document.getElementById('drawerBackdrop');
  const closeDrawer = () => { drawer.hidden = true; backdrop.hidden = true; };
  document.getElementById('menuBtn').addEventListener('click', () => {
    buildDrawer();
    drawer.hidden = !drawer.hidden;
    backdrop.hidden = drawer.hidden;
  });
  backdrop.addEventListener('click', closeDrawer);
  drawer.addEventListener('click', (e) => { if (e.target.closest('a')) closeDrawer(); });

  // hash router
  window.addEventListener('hashchange', () => {
    const id = (location.hash.replace('#/', '') || 'hub');
    navigate(id);
  });
  const initial = (location.hash.replace('#/', '') || 'hub');
  navigate(initial);

  // PWA service worker (relative path → works under GitHub Pages subpath)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').then(() => {
      if (navigator.onLine) toast(t('app.offlineReady'));
    }).catch(() => {});
  }

  // install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstall = e;
  });
  window.addEventListener('offline', () => toast(t('chat.offline'), 'err'));

  // hide splash
  const splash = document.getElementById('splash');
  if (splash) {
    splash.classList.add('hide');
    setTimeout(() => splash.remove(), 400);
  }
}

export function canInstall() { return !!deferredInstall; }
export async function promptInstall() {
  if (!deferredInstall) return false;
  deferredInstall.prompt();
  const choice = await deferredInstall.userChoice;
  deferredInstall = null;
  return choice && choice.outcome === 'accepted';
}

document.addEventListener('DOMContentLoaded', boot);
