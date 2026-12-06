import { t } from '../core/i18n';
import { getConfigs, presetFor } from '../gateway/gateway';
import { getHealth, getHealthHistory, checkAllProviders, checkProvider, startAutoMonitor, type HealthRecord } from './health';
import { escapeHtml, fmtDate } from '../core/util';
import { pageHead, toast, spinner } from '../ui/components';

function stateBadge(state: string): string {
  const map: Record<string, [string, string]> = {
    healthy: ['ok', t('monitor.healthy')],
    degraded: ['warn', t('monitor.degraded')],
    down: ['err', t('monitor.down')],
    unknown: ['', t('monitor.unknown')]
  };
  const [cls, label] = map[state] || map.unknown;
  return `<span class="badge ${cls}">${label}</span>`;
}

export async function renderMonitor(el: HTMLElement): Promise<void> {
  startAutoMonitor();
  await draw();

  async function draw(): Promise<void> {
    const health = await getHealth();
    const history = await getHealthHistory(30);
    const cfgs = getConfigs().filter((c) => c.id !== 'local-webllm' && c.id !== 'local-transformers');
    el.innerHTML = `
      ${pageHead('monitor.title', 'monitor.subtitle', `<button class="btn small" id="m-check">${t('monitor.checkNow')}</button>`)}
      <div class="card"><p class="muted" style="margin:0">🔄 ${t('monitor.auto')}</p></div>
      <div id="m-list">
        ${cfgs.map((c) => {
          const h: HealthRecord | undefined = health.find((x) => x.id === c.id);
          const preset = presetFor(c);
          return `<div class="list-item" data-pid="${escapeHtml(c.id)}">
            <div class="li-main">
              <div class="li-title">${escapeHtml(c.name)}</div>
              <div class="li-sub">
                ${h ? `${t('monitor.latency')}: ${h.latencyMs !== null ? h.latencyMs + 'ms' : '—'} · ${h.modelsFound ?? '—'} ${t('common.models')} · ${fmtDate(h.checkedAt, document.documentElement.lang)}` : t('monitor.unknown')}
                ${h?.errorKind ? ` · <span class="ltr">${escapeHtml(h.errorKind)}</span>` : ''}
                ${preset?.needsKey && !h ? ` · ${t('providers.noKey')}` : ''}
              </div>
            </div>
            ${stateBadge(h?.state || 'unknown')}
            <button class="btn small secondary" data-check="${escapeHtml(c.id)}">${t('common.test')}</button>
          </div>`;
        }).join('') || `<div class="empty">${t('common.empty')}</div>`}
      </div>
      <div class="card">
        <h2>${t('monitor.history')}</h2>
        ${history.map((h) => `<div class="row between" style="border-top:1px solid var(--border);padding:5px 0;font-size:12px">
          <span>${escapeHtml(h.providerId)}</span>
          <span>${stateBadge(h.state)} ${h.latencyMs !== null ? h.latencyMs + 'ms' : ''}</span>
          <span class="muted">${fmtDate(h.checkedAt, document.documentElement.lang)}</span>
        </div>`).join('') || `<div class="empty">${t('common.empty')}</div>`}
      </div>`;

    el.querySelector('#m-check')?.addEventListener('click', async () => {
      const btn = el.querySelector('#m-check') as HTMLButtonElement;
      btn.innerHTML = spinner();
      await checkAllProviders();
      toast(t('monitor.checkNow') + ' ✓', 'ok');
      await draw();
    });
    el.querySelectorAll('[data-check]').forEach((b) => b.addEventListener('click', async () => {
      const pid = (b as HTMLElement).dataset.check!;
      b.innerHTML = spinner();
      try { await checkProvider(pid); } catch { /* recorded as down */ }
      await draw();
    }));
  }
}
