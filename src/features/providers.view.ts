import { t } from '../core/i18n';
import {
  getConfigs, addCustomProvider, addPresetProvider, updateProvider, removeProvider,
  refreshProviderModels, hasProviderKey, setProviderKey, adapterFor, presetFor, getConfig
} from '../gateway/gateway';
import { PRESETS } from '../gateway/presets';
import { GatewayError } from '../gateway/types';
import { escapeHtml, fmtDate, nowISO } from '../core/util';
import { badge, pageHead, toast, confirmDialog, openModal } from '../ui/components';
import { kvGet, kvSet } from '../core/idb';

interface FetchMeta { fetchedAt: string; count: number }

export async function renderProviders(el: HTMLElement): Promise<void> {
  const metas = await kvGet<Record<string, FetchMeta>>('fetch-meta') || {};

  async function redraw(): Promise<void> {
    const configs = getConfigs();
    const rows = await Promise.all(configs.map(async (c) => {
      const preset = presetFor(c);
      const hasKey = await hasProviderKey(c.id);
      const meta = metas[c.id];
      return `<div class="list-item" style="flex-direction:column;align-items:stretch" data-pid="${escapeHtml(c.id)}">
        <div class="row between">
          <strong>${escapeHtml(c.name)}</strong>
          <div class="row">
            ${preset ? badge(preset.tier) : '<span class="badge">' + t('providers.custom') + '</span>'}
            <span class="badge ${c.enabled ? 'ok' : ''}">${c.enabled ? t('common.enabled') : t('common.disabled')}</span>
          </div>
        </div>
        <div class="muted ltr">${escapeHtml(c.baseUrl)}</div>
        <div class="muted">
          ${preset?.needsKey ? (hasKey ? t('providers.apiKeySet') : t('providers.noKey')) : t('common.local')} ·
          ${meta ? `${t('common.lastChecked')}: ${fmtDate(meta.fetchedAt, document.documentElement.lang)} (${meta.count})` : t('common.never')}
        </div>
        <div class="row" style="margin-top:8px">
          <button class="btn small" data-act="toggle" data-pid="${escapeHtml(c.id)}">${c.enabled ? t('common.disabled') : t('common.enabled')}</button>
          <button class="btn small secondary" data-act="test" data-pid="${escapeHtml(c.id)}">${t('providers.testConnection')}</button>
          <button class="btn small secondary" data-act="fetch" data-pid="${escapeHtml(c.id)}">${t('providers.fetchModels')}</button>
          ${preset?.needsKey ? `<button class="btn small secondary" data-act="key" data-pid="${escapeHtml(c.id)}">${t('providers.apiKey')}</button>` : ''}
          <button class="btn small secondary" data-act="edit" data-pid="${escapeHtml(c.id)}">${t('common.edit')}</button>
          <button class="btn small danger" data-act="del" data-pid="${escapeHtml(c.id)}">${t('common.delete')}</button>
        </div>
        <div class="muted" data-status="${escapeHtml(c.id)}"></div>
      </div>`;
    }));

    el.innerHTML = `
      ${pageHead('providers.title', 'providers.subtitle', `<button class="btn small" id="add-custom">${t('providers.addCustom')}</button>`)}
      <div class="card"><p class="muted" style="margin:0">🔐 ${t('providers.keysInfo')}</p></div>
      <div id="provider-list">${rows.join('') || `<div class="empty">${t('common.empty')}</div>`}</div>
      <div class="card">
        <h2>${t('providers.preset')}</h2>
        <div class="row">${PRESETS.filter((p) => !configs.find((c) => c.presetId === p.id))
          .map((p) => `<button class="btn small secondary" data-add-preset="${p.id}">+ ${escapeHtml(p.name)}</button>`).join('')}</div>
      </div>
    `;
    bind();
  }

  function bind(): void {
    el.querySelector('#add-custom')?.addEventListener('click', () => {
      const m = openModal(t('providers.addCustom'), `
        <div class="field"><label>${t('providers.name')}</label><input id="cp-name"/></div>
        <div class="field"><label>${t('providers.baseUrl')}</label><input id="cp-url" placeholder="${t('providers.baseUrlHint')}"/></div>
        <button class="btn block" id="cp-save">${t('common.save')}</button>`);
      m.el.querySelector('#cp-save')?.addEventListener('click', async () => {
        const name = (m.el.querySelector('#cp-name') as HTMLInputElement).value.trim();
        const url = (m.el.querySelector('#cp-url') as HTMLInputElement).value.trim();
        if (!name || !url) { toast(t('toast.error'), 'err'); return; }
        await addCustomProvider(name, url);
        m.close();
        toast(t('toast.saved'), 'ok');
        void redraw();
      });
    });

    el.querySelectorAll('[data-add-preset]').forEach((b) => {
      b.addEventListener('click', async () => {
        await addPresetProvider((b as HTMLElement).dataset.addPreset!);
        toast(t('toast.saved'), 'ok');
        void redraw();
      });
    });

    el.querySelectorAll('[data-act]').forEach((btn) => {
      const pid = (btn as HTMLElement).dataset.pid!;
      const act = (btn as HTMLElement).dataset.act!;
      btn.addEventListener('click', () => void handleAction(act, pid));
    });
  }

  async function handleAction(act: string, pid: string): Promise<void> {
    const cfg = getConfig(pid);
    if (!cfg) return;
    const statusEl = el.querySelector(`[data-status="${pid}"]`) as HTMLElement | null;

    if (act === 'toggle') {
      await updateProvider(pid, { enabled: !cfg.enabled });
      void redraw();
    } else if (act === 'fetch') {
      if (statusEl) statusEl.innerHTML = `<span class="spinner"></span> ${t('providers.testing')}`;
      try {
        const models = await refreshProviderModels(pid);
        metas[pid] = { fetchedAt: nowISO(), count: models.length };
        await kvSet('fetch-meta', metas);
        toast(t('providers.testOk', { n: models.length }), 'ok');
        if (statusEl) statusEl.textContent = t('providers.testOk', { n: models.length });
      } catch (e) {
        const msg = errText(e);
        toast(msg, 'err');
        if (statusEl) statusEl.textContent = `${t('providers.testFail')} — ${msg}`;
      }
      void redraw();
    } else if (act === 'test') {
      if (statusEl) statusEl.innerHTML = `<span class="spinner"></span> ${t('providers.testing')}`;
      try {
        const models = await refreshProviderModels(pid);
        if (statusEl) statusEl.textContent = t('providers.testOk', { n: models.length });
      } catch (e) {
        const msg = errText(e);
        if (statusEl) statusEl.textContent = `${t('providers.testFail')} — ${msg}`;
      }
    } else if (act === 'key') {
      const m = openModal(t('providers.apiKey') + ' — ' + cfg.name, `
        <div class="security-note" style="margin-bottom:10px">${t('providers.keysInfo')}</div>
        <div class="field"><input id="k-input" type="password" autocomplete="off" placeholder="sk-..."/></div>
        ${cfg.corsProxy ? '' : `<div class="field"><label>${t('providers.corsProxy')}</label><input id="k-proxy" placeholder="${t('providers.corsProxyHint')}"/><div class="hint">${t('providers.corsProxyHint')}</div></div>`}
        <button class="btn block" id="k-save">${t('common.save')}</button>`);
      m.el.querySelector('#k-save')?.addEventListener('click', async () => {
        const key = (m.el.querySelector('#k-input') as HTMLInputElement).value.trim();
        const proxy = (m.el.querySelector('#k-proxy') as HTMLInputElement | null)?.value.trim();
        if (key) { await setProviderKey(pid, key); }
        if (proxy !== undefined && proxy !== '' && proxy !== cfg.corsProxy) await updateProvider(pid, { corsProxy: proxy });
        m.close();
        toast(t('providers.apiKeyStored'), 'ok');
        void redraw();
      });
    } else if (act === 'edit') {
      const m = openModal(t('common.edit') + ' — ' + cfg.name, `
        <div class="field"><label>${t('providers.name')}</label><input id="e-name" value="${escapeHtml(cfg.name)}"/></div>
        <div class="field"><label>${t('providers.baseUrl')}</label><input id="e-url" class="ltr" value="${escapeHtml(cfg.baseUrl)}"/></div>
        <div class="field"><label>${t('providers.priority')}</label><input id="e-prio" type="number" value="${cfg.priority}"/></div>
        <div class="field"><label>${t('providers.corsProxy')}</label><input id="e-proxy" class="ltr" value="${escapeHtml(cfg.corsProxy || '')}"/><div class="hint">${t('providers.corsProxyHint')}</div></div>
        <button class="btn block" id="e-save">${t('common.save')}</button>`);
      m.el.querySelector('#e-save')?.addEventListener('click', async () => {
        await updateProvider(pid, {
          name: (m.el.querySelector('#e-name') as HTMLInputElement).value.trim() || cfg.name,
          baseUrl: (m.el.querySelector('#e-url') as HTMLInputElement).value.trim() || cfg.baseUrl,
          priority: parseInt((m.el.querySelector('#e-prio') as HTMLInputElement).value || '99', 10),
          corsProxy: (m.el.querySelector('#e-proxy') as HTMLInputElement).value.trim() || undefined
        });
        m.close();
        toast(t('toast.saved'), 'ok');
        void redraw();
      });
    } else if (act === 'del') {
      if (await confirmDialog(t('providers.deleteConfirm'))) {
        await removeProvider(pid);
        toast(t('toast.deleted'), 'ok');
        void redraw();
      }
    }
  }

  await redraw();
}

export function errText(e: unknown): string {
  if (e instanceof GatewayError) {
    if (e.kind === 'cors') return t('providers.corsError');
    if (e.kind === 'auth') return t('providers.authError');
    if (e.kind === 'rate-limit') return t('providers.rateLimit');
    if (e.kind === 'timeout') return t('common.error') + ': timeout';
    return e.message || t('providers.testFail');
  }
  return String((e as Error)?.message || e);
}

export { adapterFor };
