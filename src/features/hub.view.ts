import { t } from '../core/i18n';
import { allCachedModels, getConfigs, refreshProviderModels, LOCAL_PROVIDER_IDS } from '../gateway/gateway';
import { listWebllmModels, listTransformersModels } from '../gateway/local';
import type { ModelInfo } from '../gateway/types';
import { escapeHtml, fmtDate, fmtCost } from '../core/util';
import { badge, pageHead, toast, openModal } from '../ui/components';
import { kvGet, kvSet } from '../core/idb';
import { getSettings, updateSettings } from '../core/settings';
import { errText } from './providers.view';

export async function renderHub(el: HTMLElement): Promise<void> {
  let models = await collectModels();
  let filter = 'all';
  let query = '';
  const settings = getSettings();

  async function collectModels(): Promise<ModelInfo[]> {
    const cloud = await allCachedModels();
    const local = [
      ...(await listWebllmModels().catch(() => [])),
      ...(await listTransformersModels())
    ];
    return [...local, ...cloud];
  }

  function visible(): ModelInfo[] {
    return models.filter((m) => {
      if (filter === 'free' && !m.free) return false;
      if (filter === 'local' && m.kind !== 'local') return false;
      if (filter === 'cloud' && m.kind === 'local') return false;
      if (filter === 'fav' && !settings.favoriteModels.includes(m.id)) return false;
      if (query && !(m.displayName + ' ' + m.modelId + ' ' + m.providerId).toLowerCase().includes(query)) return false;
      return true;
    });
  }

  function draw(): void {
    const list = visible();
    el.innerHTML = `
      ${pageHead('hub.title', 'hub.subtitle', `<button class="btn small" id="refresh-all">${t('common.refresh')}</button>`)}
      <div class="row between" style="margin-bottom:10px">
        <div class="pill-toggle" id="filters">
          ${[['all', 'common.all'], ['free', 'hub.filterFree'], ['local', 'hub.filterLocal'], ['cloud', 'hub.filterCloud'], ['fav', 'hub.favorites']]
            .map(([v, k]) => `<button data-f="${v}" class="${filter === v ? 'active' : ''}">${t(k)}</button>`).join('')}
        </div>
        <input id="q" placeholder="${t('common.search')}" value="${escapeHtml(query)}" style="max-width:170px;background:var(--bg-elev2);border:1px solid var(--border);border-radius:9px;padding:8px 10px"/>
      </div>
      <div class="muted" style="margin-bottom:8px">${t('hub.compareHint')} · <span id="cmp-count">${settings.compareModels.length}</span>/3</div>
      <div id="model-list">
        ${list.map(modelCard).join('') || `<div class="empty">${t('hub.noModels')}</div>`}
      </div>
    `;

    el.querySelectorAll('#filters button').forEach((b) => {
      b.addEventListener('click', () => { filter = (b as HTMLElement).dataset.f!; draw(); });
    });
    el.querySelector('#q')?.addEventListener('input', (e) => {
      query = (e.target as HTMLInputElement).value.toLowerCase();
      const listEl = el.querySelector('#model-list') as HTMLElement;
      listEl.innerHTML = visible().map(modelCard).join('') || `<div class="empty">${t('hub.noModels')}</div>`;
      bindCards(listEl);
    });
    el.querySelector('#refresh-all')?.addEventListener('click', () => void refreshAll());
    bindCards(el.querySelector('#model-list') as HTMLElement);
  }

  function modelCard(m: ModelInfo): string {
    const fav = settings.favoriteModels.includes(m.id);
    const inCmp = settings.compareModels.includes(m.id);
    const price = m.pricing
      ? `${m.pricing.promptPer1M !== undefined ? '$' + m.pricing.promptPer1M.toFixed(2) : '—'} / ${m.pricing.completionPer1M !== undefined ? '$' + m.pricing.completionPer1M.toFixed(2) : '—'}`
      : '—';
    return `<div class="list-item">
      <div class="li-main" data-open="${escapeHtml(m.id)}" style="cursor:pointer">
        <div class="li-title">${escapeHtml(m.displayName)}</div>
        <div class="li-sub">${escapeHtml(m.providerId)} · ${m.contextLength ? (m.contextLength / 1000).toFixed(0) + 'K ' + t('common.context') : t('common.unknown')} · ${t('common.lastChecked')}: ${fmtDate(m.lastChecked, document.documentElement.lang)}</div>
      </div>
      <div class="row">
        ${badge(m.tier, m.free)}
        <button class="btn small secondary" data-fav="${escapeHtml(m.id)}">${fav ? '★' : '☆'}</button>
        <button class="btn small ${inCmp ? '' : 'secondary'}" data-cmp="${escapeHtml(m.id)}">${inCmp ? '✓' : t('hub.compare')}</button>
        <button class="btn small" data-chat="${escapeHtml(m.id)}">${t('hub.chat')}</button>
      </div>
    </div>`;
  }

  function bindCards(container: HTMLElement): void {
    container.querySelectorAll('[data-open]').forEach((n) => {
      n.addEventListener('click', () => {
        const m = models.find((x) => x.id === (n as HTMLElement).dataset.open);
        if (m) showDetails(m);
      });
    });
    container.querySelectorAll('[data-fav]').forEach((n) => {
      n.addEventListener('click', async () => {
        const id = (n as HTMLElement).dataset.fav!;
        const favs = new Set(settings.favoriteModels);
        if (favs.has(id)) favs.delete(id); else favs.add(id);
        settings.favoriteModels = [...favs];
        await updateSettings({ favoriteModels: settings.favoriteModels });
        draw();
      });
    });
    container.querySelectorAll('[data-cmp]').forEach((n) => {
      n.addEventListener('click', async () => {
        const id = (n as HTMLElement).dataset.cmp!;
        let cmp = [...settings.compareModels];
        if (cmp.includes(id)) cmp = cmp.filter((x) => x !== id);
        else if (cmp.length >= 3) { toast(t('hub.compareHint'), 'err'); return; }
        else cmp.push(id);
        settings.compareModels = cmp;
        await updateSettings({ compareModels: cmp });
        draw();
      });
    });
    container.querySelectorAll('[data-chat]').forEach((n) => {
      n.addEventListener('click', async () => {
        const id = (n as HTMLElement).dataset.chat!;
        await kvSet('chat-default-model', id);
        location.hash = '#/chat';
      });
    });
  }

  function showDetails(m: ModelInfo): void {
    const price = m.pricing
      ? `${t('hub.input')}: ${m.pricing.promptPer1M !== undefined ? fmtCost(m.pricing.promptPer1M) : '—'} / ${t('hub.output')}: ${m.pricing.completionPer1M !== undefined ? fmtCost(m.pricing.completionPer1M) : '—'} (1M tokens)`
      : t('common.unknown');
    const m2 = openModal(m.displayName, `
      <dl class="kv">
        <dt>${t('common.provider')}</dt><dd>${escapeHtml(m.providerId)}</dd>
        <dt>${t('common.model')}</dt><dd class="ltr">${escapeHtml(m.modelId)}</dd>
        <dt>${t('common.status')}</dt><dd>${badge(m.tier, m.free)}</dd>
        <dt>${t('common.context')}</dt><dd>${m.contextLength ? m.contextLength.toLocaleString() : t('common.unknown')}</dd>
        <dt>${t('hub.pricing')}</dt><dd>${price}</dd>
        <dt>${t('hub.capabilities')}</dt><dd>${m.capabilities.map((c) => `<span class="badge">${escapeHtml(c)}</span>`).join(' ')}</dd>
        <dt>${t('common.source')}</dt><dd>${m.source === 'live' ? 'provider /models API' : 'local runtime'}</dd>
        <dt>${t('common.lastChecked')}</dt><dd>${fmtDate(m.lastChecked, document.documentElement.lang)}</dd>
      </dl>
      ${m.kind === 'local' ? `<p class="muted" style="margin-bottom:0">${t('discover.webllmNote')}</p>` : ''}`);
    void m2;
  }

  async function refreshAll(): Promise<void> {
    const btn = el.querySelector('#refresh-all') as HTMLButtonElement | null;
    if (btn) btn.disabled = true;
    const cfgs = getConfigs().filter((c) => c.enabled || LOCAL_PROVIDER_IDS.includes(c.id));
    let ok = 0, fail = 0;
    for (const c of cfgs) {
      if (LOCAL_PROVIDER_IDS.includes(c.id)) continue;
      try {
        await refreshProviderModels(c.id);
        ok++;
      } catch (e) {
        fail++;
        console.warn('refresh failed', c.id, errText(e));
      }
    }
    models = await collectModels();
    if (btn) btn.disabled = false;
    toast(`${t('hub.updated')} ✓ ${ok}${fail ? ' / ✗ ' + fail : ''}`, fail ? '' : 'ok');
    draw();
  }

  draw();
}
