import { t } from '../core/i18n';
import { getUsage, clearUsage, type UsageRecord } from '../gateway/gateway';
import { escapeHtml, fmtCost, fmtDate } from '../core/util';
import { pageHead, toast, confirmDialog } from '../ui/components';

interface Aggregate {
  requests: number;
  promptTokens: number;
  completionTokens: number;
  cost: number;
  costKnown: boolean;
}

export async function renderUsage(el: HTMLElement): Promise<void> {
  const usage = await getUsage();
  if (usage.length === 0) {
    el.innerHTML = pageHead('usage.title', 'usage.subtitle') + `<div class="empty">${t('usage.noData')}</div>`;
    return;
  }

  function aggregate(keyFn: (r: UsageRecord) => string): [string, Aggregate][] {
    const map = new Map<string, Aggregate>();
    for (const r of usage) {
      const k = keyFn(r);
      const agg = map.get(k) || { requests: 0, promptTokens: 0, completionTokens: 0, cost: 0, costKnown: false };
      agg.requests++;
      agg.promptTokens += r.promptTokens || 0;
      agg.completionTokens += r.completionTokens || 0;
      if (r.costUsd !== null && r.costUsd !== undefined) { agg.cost += r.costUsd; agg.costKnown = true; }
      map.set(k, agg);
    }
    return [...map.entries()].sort((a, b) => b[1].requests - a[1].requests);
  }

  const byProvider = aggregate((r) => r.providerName || r.providerId);
  const byModel = aggregate((r) => r.modelId);
  const total: Aggregate = {
    requests: usage.length,
    promptTokens: usage.reduce((s, r) => s + (r.promptTokens || 0), 0),
    completionTokens: usage.reduce((s, r) => s + (r.completionTokens || 0), 0),
    cost: usage.reduce((s, r) => s + (r.costUsd || 0), 0),
    costKnown: usage.some((r) => r.costUsd !== null)
  };

  const table = (rows: [string, Aggregate][]) => `<table class="tbl">
    <thead><tr><th></th><th>${t('usage.requests')}</th><th>${t('usage.promptTokens')}</th><th>${t('usage.completionTokens')}</th><th>${t('usage.cost')}</th></tr></thead>
    <tbody>${rows.map(([k, a]) => `<tr>
      <td class="ltr">${escapeHtml(k)}</td><td>${a.requests}</td><td>${a.promptTokens.toLocaleString()}</td>
      <td>${a.completionTokens.toLocaleString()}</td>
      <td>${a.costKnown ? fmtCost(a.cost) : '—'}</td></tr>`).join('')}</tbody></table>`;

  el.innerHTML = `
    ${pageHead('usage.title', 'usage.subtitle', `<button class="btn small danger" id="u-reset">${t('usage.reset')}</button>`)}
    <div class="card"><h2>${t('common.total')}</h2>
      <div class="kv">
        <dt>${t('usage.requests')}</dt><dd>${total.requests}</dd>
        <dt>${t('usage.promptTokens')}</dt><dd>${total.promptTokens.toLocaleString()}</dd>
        <dt>${t('usage.completionTokens')}</dt><dd>${total.completionTokens.toLocaleString()}</dd>
        <dt>${t('usage.cost')}</dt><dd>${total.costKnown ? fmtCost(total.cost) : '—'}</dd>
      </div>
    </div>
    <div class="card"><h2>${t('usage.byProvider')}</h2>${table(byProvider)}</div>
    <div class="card"><h2>${t('usage.byModel')}</h2>${table(byModel)}</div>
    <div class="card"><h2>${t('common.details')}</h2>
      <div style="max-height:300px;overflow-y:auto">
        ${usage.slice(0, 80).map((r) => `<div class="row between" style="border-top:1px solid var(--border);padding:5px 0;font-size:12px">
          <span class="ltr">${escapeHtml(r.modelId)}</span>
          <span class="muted">${r.promptTokens || 0}+${r.completionTokens || 0} tok</span>
          <span class="muted">${fmtDate(r.ts, document.documentElement.lang)}</span>
        </div>`).join('')}
      </div>
    </div>
    <p class="muted">${t('usage.note')}</p>`;

  el.querySelector('#u-reset')?.addEventListener('click', async () => {
    if (await confirmDialog(t('usage.resetConfirm'))) {
      await clearUsage();
      toast(t('toast.deleted'), 'ok');
      void renderUsage(el);
    }
  });
}
