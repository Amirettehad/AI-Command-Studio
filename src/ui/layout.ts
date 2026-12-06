import { t, getLang, setLang, onLangChange, type Lang } from '../core/i18n';
import { getSettings, updateSettings } from '../core/settings';
import { escapeHtml } from '../core/util';

export const NAV_MAIN: { route: string; icon: string }[] = [
  { route: 'discover', icon: '🧭' },
  { route: 'hub', icon: '🧠' },
  { route: 'chat', icon: '💬' },
  { route: 'prompts', icon: '✍️' }
];

export const NAV_MORE: { route: string; icon: string }[] = [
  { route: 'providers', icon: '🔌' },
  { route: 'optimizer', icon: '⚡' },
  { route: 'benchmark', icon: '📊' },
  { route: 'debate', icon: '🗣️' },
  { route: 'router', icon: '🎯' },
  { route: 'monitor', icon: '❤️‍🩹' },
  { route: 'usage', icon: '💸' },
  { route: 'history', icon: '🗂️' },
  { route: 'settings', icon: '⚙️' }
];

function navBtn(route: string, icon: string): string {
  return `<button data-nav="${route}" class=""><span class="nav-ico">${icon}</span><span>${t('nav.' + route)}</span></button>`;
}

export function renderShell(root: HTMLElement): void {
  root.innerHTML = `
  <div class="shell">
    <nav class="side-nav" id="side-nav">
      <div class="brand" style="padding:6px 10px 12px">
        <div class="brand-badge">AI</div><span>${t('app.name')}</span>
      </div>
      ${[...NAV_MAIN, ...NAV_MORE].map((n) => navBtn(n.route, n.icon)).join('')}
    </nav>
    <div style="flex:1;min-width:0;display:flex;flex-direction:column;min-height:100vh">
      <header class="app-header">
        <div class="brand"><div class="brand-badge">AI</div><span>${t('app.name')}</span></div>
        <div class="header-spacer"></div>
        <button class="icon-btn" id="lang-btn" title="Language">${getLang() === 'fa' ? 'EN' : 'فا'}</button>
        <button class="icon-btn" id="theme-btn" title="Theme">🌓</button>
      </header>
      <main class="main" id="view"></main>
      <nav class="bottom-nav" id="bottom-nav">
        ${NAV_MAIN.map((n) => navBtn(n.route, n.icon)).join('')}
        <button data-nav="__more"><span class="nav-ico">⋯</span><span>${t('nav.more')}</span></button>
      </nav>
    </div>
  </div>`;

  root.querySelector('#theme-btn')?.addEventListener('click', () => {
    const s = getSettings();
    const next = s.theme === 'dark' ? 'light' : s.theme === 'light' ? 'system' : 'dark';
    void updateSettings({ theme: next });
  });

  root.querySelector('#lang-btn')?.addEventListener('click', () => {
    const next: Lang = getLang() === 'fa' ? 'en' : 'fa';
    void updateSettings({ lang: next }).then(() => setLang(next));
  });

  const moreSheet = () => {
    const backdrop = document.createElement('div');
    backdrop.className = 'sheet-backdrop';
    backdrop.innerHTML = `<div class="sheet"><h3>${t('nav.more')}</h3><div class="sheet-grid">
      ${NAV_MORE.map((n) => `<button data-nav="${n.route}">${n.icon} ${escapeHtml(t('nav.' + n.route))}</button>`).join('')}
    </div></div>`;
    backdrop.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target === backdrop) { backdrop.remove(); return; }
      const nav = (target as HTMLElement).closest('[data-nav]') as HTMLElement | null;
      if (nav) {
        backdrop.remove();
        location.hash = '#/' + nav.dataset.nav;
      }
    });
    document.body.appendChild(backdrop);
  };

  root.querySelector('#bottom-nav')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('[data-nav]') as HTMLElement | null;
    if (!btn) return;
    if (btn.dataset.nav === '__more') moreSheet();
    else location.hash = '#/' + btn.dataset.nav;
  });

  root.querySelector('#side-nav')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('[data-nav]') as HTMLElement | null;
    if (btn) location.hash = '#/' + btn.dataset.nav;
  });

  onLangChange(() => { /* re-render happens via router on next nav; header texts: */ });
}

export function setActiveNav(route: string): void {
  document.querySelectorAll('[data-nav]').forEach((b) => {
    const el = b as HTMLElement;
    el.classList.toggle('active', el.dataset.nav === route);
  });
}
