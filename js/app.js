/* app.js — shell bootstrap: theme, language, router, nav, online badge, PWA install, SW registration.
   Circular-safe: modules may import rerender() from here (hoisted function declaration). */
import { load, save } from './store.js';
import { el, icon, toast, esc, modal } from './ui.js';
import { t, setLang, getLang, applyStatic } from './i18n.js';

import home from './modules/home.js';
import hub from './modules/hub.js';
import chat from './modules/chat.js';
import prompts from './modules/prompts.js';
import optimizer from './modules/optimizer.js';
import benchmark from './modules/benchmark.js';
import debate from './modules/debate.js';
import routing from './modules/routing.js';
import monitor from './modules/monitor.js';
import history from './modules/history.js';
import settings from './modules/settings.js';
import about from './modules/about.js';

const VIEWS = [home, hub, chat, prompts, optimizer, benchmark, debate, routing, monitor, history, settings, about];
const VIEW_MAP = Object.fromEntries(VIEWS.map((v) => [v.id, v]));
const NAV_MAIN = ['home', 'hub', 'chat', 'prompts', 'more'];
const NAV_MORE = ['benchmark', 'debate', 'routing', 'monitor', 'history', 'settings', 'about'];

let deferredPrompt = null;
let currentView = 'home';

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'dark' ? '#0b0f17' : '#f3f6fb';
  const btn = document.getElementById('themeBtn');
  if (btn) btn.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
}

function applyLangUI() {
  const langBtn = document.getElementById('langBtn');
  if (langBtn) langBtn.textContent = getLang() === 'fa' ? 'EN' : 'فا';
  applyStatic(document);
  const tag = document.getElementById('brandTag');
  if (tag) tag.textContent = t('app.tagline');
  document.title = 'AI Command Studio — ' + t('app.tagline');
  buildNav();
}

function buildNav() {
  const nav = document.getElementById('bottomnav');
  if (!nav) return;
  nav.innerHTML = '';
  const mk = (id, label, ic) => {
    const b = el('button', {
      class: id === currentView ? 'active' : '',
      html: `${icon(ic)}<span>${esc(label)}</span>`,
      onclick: () => { if (id !== 'more') location.hash = '#/' + id; else openMore(); }
    });
    nav.appendChild(b);
  };
  for (const id of NAV_MAIN) {
    if (id === 'more') mk('more', t('nav.more'), 'more');
    else { const v = VIEW_MAP[id]; mk(id, t(v.titleKey), v.icon); }
  }
}

function openMore() {
  const sheet = el('div', { class: 'stack' });
  for (const id of NAV_MORE) {
    const v = VIEW_MAP[id];
    sheet.appendChild(el('button', {
      class: 'btn ghost block',
      html: `${icon(v.icon)} ${esc(t(v.titleKey))}`,
      onclick: () => { location.hash = '#/' + id; }
    }));
  }
  modal(t('nav.more'), sheet, { center: true });
}

function parseHash() {
  const h = (location.hash || '#/home').replace(/^#\//, '');
  const [view, qs] = h.split('?');
  const params = {};
  if (qs) for (const [k, v] of new URLSearchParams(qs)) params[k] = v;
  return { view: view || 'home', params };
}

function route() {
  const { view, params } = parseHash();
  const v = VIEW_MAP[view] || VIEW_MAP.home;
  currentView = v.id;
  const container = document.getElementById('view');
  container.innerHTML = '';
  try {
    v.render(container, params);
  } catch (e) {
    container.appendChild(el('div', { class: 'card' },
      el('h3', { text: t('common.error') }),
      el('p', { class: 'mono', text: e.message })
    ));
  }
  container.scrollTop = 0;
  buildNav();
}

export function rerender() { route(); }

export function canInstall() { return !!deferredPrompt; }
export async function promptInstall() {
  if (!deferredPrompt) return false;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null;
  return outcome === 'accepted';
}

export function checkForUpdates() {
  if ('serviceWorker' in navigator && window.__swReg) {
    window.__swReg.update().then(() => toast(t('sw.checking'))).catch(() => {});
  } else {
    toast(t('sw.na'), 'warn');
  }
}

function boot() {
  const s = load('settings', {});
  const theme = s.theme || 'dark';
  const lang = s.lang || 'fa';
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
  setLang(lang);
  applyTheme(theme);
  applyLangUI();

  document.getElementById('themeBtn').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    save('settings', { ...load('settings', {}), theme: next });
  });
  document.getElementById('langBtn').addEventListener('click', () => {
    const next = getLang() === 'fa' ? 'en' : 'fa';
    setLang(next);
    save('settings', { ...load('settings', {}), lang: next });
    applyLangUI();
    route();
    toast(t('lang.switched'));
  });

  // network badge
  const badge = document.getElementById('netBadge');
  const updateNet = () => {
    const online = navigator.onLine;
    badge.hidden = false;
    badge.className = `badge ${online ? 'ok' : 'err'}`;
    badge.textContent = online ? t('net.online') : t('net.offline');
  };
  window.addEventListener('online', () => { updateNet(); toast(t('net.back'), 'ok'); });
  window.addEventListener('offline', () => { updateNet(); toast(t('net.offline'), 'err'); });
  updateNet();

  window.addEventListener('hashchange', route);
  route();

  // PWA
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => {
        window.__swReg = reg;
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (nw) nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              toast(t('sw.ready'), 'ok', 6000);
            }
          });
        });
      })
      .catch(() => { /* SW unavailable (e.g., file://) — app still works */ });
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    route(); // refresh install buttons
  });
  window.addEventListener('appinstalled', () => { toast(t('settings.installed'), 'ok'); });

  // first-run security disclosure modal
  if (!load('ackSecurity', false)) {
    import('./ui.js').then(({ modal }) => {
      const body = el('div', { class: 'stack' },
        el('p', { class: 'small', text: t('sec.body') }),
        el('p', { class: 'hint tiny', text: t('sec.body2') })
      );
      const okBtn = el('button', { class: 'btn primary', text: t('sec.ack') });
      const m = modal(t('sec.title'), body, { center: true, foot: [okBtn] });
      okBtn.addEventListener('click', () => {
        save('ackSecurity', true);
        m.close();
      });
      m.setOnClose(() => save('ackSecurity', true));
    });
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', boot);
}
