import { t, getLang, type Lang } from '../core/i18n';
import { getSettings, updateSettings, type ThemeMode } from '../core/settings';
import { dbClear, STORES } from '../core/idb';
import { escapeHtml } from '../core/util';
import { pageHead, toast, confirmDialog } from '../ui/components';

const APP_VERSION = '0.1.0';

export async function renderSettings(el: HTMLElement): Promise<void> {
  const s = getSettings();
  let deferredPrompt: (Event & { prompt: () => Promise<void> }) | null = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e as never; });

  el.innerHTML = `
    ${pageHead('settings.title', 'app.tagline')}
    <div class="card">
      <div class="field"><label>${t('settings.language')}</label>
        <select id="s-lang">
          <option value="fa" ${getLang() === 'fa' ? 'selected' : ''}>فارسی</option>
          <option value="en" ${getLang() === 'en' ? 'selected' : ''}>English</option>
        </select></div>
      <div class="field"><label>${t('settings.theme')}</label>
        <select id="s-theme">
          ${['dark', 'light', 'system'].map((v) => `<option value="${v}" ${s.theme === v ? 'selected' : ''}>${t('settings.' + v)}</option>`).join('')}
        </select></div>
      <div class="field"><label>${t('settings.timeout')}</label>
        <input id="s-timeout" type="number" min="15" max="600" value="${s.timeoutSec}"/></div>
      <div class="field"><label>${t('settings.streamDefault')}</label>
        <select id="s-stream"><option value="1" ${s.streamDefault ? 'selected' : ''}>${t('common.yes')}</option><option value="0" ${s.streamDefault ? '' : 'selected'}>${t('common.no')}</option></select></div>
    </div>

    <div class="card">
      <h2>${t('settings.security')} 🔐</h2>
      <div class="security-note">${escapeHtml(t('settings.securityText'))}</div>
    </div>

    <div class="card">
      <h2>${t('settings.offline')} 📴</h2>
      <p class="muted" style="margin:0">${t('settings.offlineOk')}</p>
      <button class="btn small" id="s-install" style="margin-top:10px">${t('settings.installPwa')}</button>
    </div>

    <div class="card">
      <h2>${t('settings.about')}</h2>
      <div class="kv">
        <dt>${t('settings.version')}</dt><dd>${APP_VERSION}</dd>
        <dt>${t('settings.developer')}</dt><dd>امیر اتحاد (Amir Ettehad)</dd>
        <dt>${t('settings.contact')}</dt><dd>📞 09358800328 (واتساپ / WhatsApp) · خراسان رضوی، مشهد — Mashhad, Razavi Khorasan</dd>
        <dt>Stack</dt><dd class="ltr">PWA · Vite · TypeScript · WebCrypto · IndexedDB · WebLLM / Transformers.js</dd>
      </div>
    </div>

    <div class="card">
      <h2 style="color:var(--err)">${t('settings.clearData')}</h2>
      <button class="btn danger" id="s-clear">${t('settings.clearData')}</button>
    </div>`;

  el.querySelector('#s-lang')?.addEventListener('change', (e) => {
    void updateSettings({ lang: (e.target as HTMLSelectElement).value as Lang });
  });
  el.querySelector('#s-theme')?.addEventListener('change', (e) => {
    void updateSettings({ theme: (e.target as HTMLSelectElement).value as ThemeMode });
  });
  el.querySelector('#s-timeout')?.addEventListener('change', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value, 10);
    if (v >= 15 && v <= 600) void updateSettings({ timeoutSec: v });
  });
  el.querySelector('#s-stream')?.addEventListener('change', (e) => {
    void updateSettings({ streamDefault: (e.target as HTMLSelectElement).value === '1' });
  });
  el.querySelector('#s-install')?.addEventListener('click', async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      deferredPrompt = null;
    } else {
      const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<unknown[]> };
      const installed = nav.getInstalledRelatedApps ? await nav.getInstalledRelatedApps() : [];
      toast(installed.length ? t('settings.pwaInstalled') : t('settings.installPwa') + ' (Chrome menu → Add to Home screen)', '');
    }
  });
  el.querySelector('#s-clear')?.addEventListener('click', async () => {
    if (await confirmDialog(t('settings.clearConfirm'))) {
      for (const store of STORES) await dbClear(store);
      toast(t('toast.deleted'), 'ok');
      setTimeout(() => location.reload(), 600);
    }
  });
}
