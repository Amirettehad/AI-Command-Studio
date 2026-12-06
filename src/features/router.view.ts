import { t } from '../core/i18n';
import { allCachedModels, getUsage } from '../gateway/gateway';
import { listWebllmModels, listTransformersModels } from '../gateway/local';
import { getSettings, updateSettings } from '../core/settings';
import type { ModelInfo } from '../gateway/types';
import { escapeHtml, fmtCost } from '../core/util';
import { pageHead, toast, badge } from '../ui/components';
import { kvSet } from '../core/idb';

const TASK_KEYWORDS: Record<string, string[]> = {
  reasoning: ['reason', 'thinking', 'r1', 'thinking', 'pro', '70b', '120b'],
  code: ['code', 'coder', 'dev', 'stella'],
  creative: ['creative', 'write', 'story'],
  summarize: ['mini', 'flash', 'instant', 'small', '8b'],
  translate: ['qwen', 'gemma', 'multi', 'lingual']
};

interface Scored {
  model: ModelInfo;
  total: number;
  quality: number;
  speed: number;
  cost: number;
  measured: boolean;
  reason: string;
}

export async function renderRouter(el: HTMLElement): Promise<void> {
  const settings = getSettings();
  let task = 'general';
  const weights = { ...settings.routerWeights };

  const [cloud, wllm, tf] = await Promise.all([
    allCachedModels(),
    listWebllmModels().catch(() => []),
    listTransformersModels()
  ]);
  const models: ModelInfo[] = [...cloud, ...wllm, ...tf];
  const usage = await getUsage();

  function latencyFor(modelId: string): { avg: number; n: number } {
    const recs = usage.filter((u) => `${u.providerId}::${u.modelId}` === modelId);
    if (recs.length === 0) return { avg: NaN, n: 0 };
    return { avg: recs.reduce((s, r) => s + r.latencyMs, 0) / recs.length, n: recs.length };
  }

  function score(): Scored[] {
    const latencies = models.map((m) => latencyFor(m.id)).filter((l) => !isNaN(l.avg));
    const maxLat = Math.max(1000, ...latencies.map((l) => l.avg));
    const maxCtx = Math.max(4096, ...models.map((m) => m.contextLength || 0));

    return models.map((m) => {
      const lat = latencyFor(m.id);
      const speed = !isNaN(lat.avg) ? 1 - (lat.avg / maxLat) : 0.5;

      let cost: number;
      if (m.kind === 'local' || m.free) cost = 1;
      else {
        const p = m.pricing;
        const blended = p ? ((p.promptPer1M ?? 0) + (p.completionPer1M ?? 0)) / 2 : undefined;
        cost = blended === undefined ? 0.3 : Math.max(0, 1 - Math.min(1, blended / 10));
      }

      const nameLower = m.modelId.toLowerCase();
      const kwHit = (TASK_KEYWORDS[task] || []).some((k) => nameLower.includes(k));
      const ctxScore = (m.contextLength || 0) / maxCtx;
      const success = usage.filter((u) => `${u.providerId}::${u.modelId}` === m.id);
      const okRate = success.length ? success.filter((u) => u.ok).length / success.length : null;
      const measured = !isNaN(lat.avg) || okRate !== null;
      const quality = 0.5 + (kwHit ? 0.2 : 0) + ctxScore * 0.2 + (okRate !== null ? okRate * 0.1 : 0);

      const total = weights.quality * quality + weights.speed * speed + weights.cost * cost;

      const reasons: string[] = [];
      reasons.push(`${t('router.weightQuality')} ${Math.round(quality * 100)}`);
      reasons.push(`${t('router.weightSpeed')} ${Math.round(speed * 100)}${isNaN(lat.avg) ? '*' : ''}`);
      reasons.push(`${t('router.weightCost')} ${Math.round(cost * 100)}${m.free ? ' (' + t('common.free') + ')' : ''}`);
      if (kwHit) reasons.push(`"${task}" ${t('hub.capabilities')} ✓`);

      return { model: m, total, quality, speed, cost, measured, reason: reasons.join(' · ') };
    }).sort((a, b) => b.total - a.total).slice(0, 12);
  }

  function draw(): void {
    if (models.length === 0) {
      el.innerHTML = pageHead('router.title', 'router.subtitle') + `<div class="empty">${t('router.noData')}</div>`;
      return;
    }
    const scored = score();
    el.innerHTML = `
      ${pageHead('router.title', 'router.subtitle')}
      <div class="card">
        <div class="field"><label>${t('router.taskType')}</label>
          <select id="r-task">
            ${['general', 'reasoning', 'code', 'creative', 'summarize', 'translate'].map((k) =>
              `<option value="${k}" ${task === k ? 'selected' : ''}>${t('router.task.' + k)}</option>`).join('')}
          </select></div>
        ${(['quality', 'speed', 'cost'] as const).map((k) => `
          <div class="field"><label>${t('router.weight' + k[0].toUpperCase() + k.slice(1))}: <strong id="w-${k}-v">${weights[k]}</strong></label>
            <input type="range" min="0" max="1" step="0.05" value="${weights[k]}" data-w="${k}"/></div>`).join('')}
        <div class="field"><label>${t('router.fallbackEnabled')}</label>
          <select id="r-fallback"><option value="1" ${settings.fallbackEnabled ? 'selected' : ''}>${t('common.yes')}</option><option value="0" ${settings.fallbackEnabled ? '' : 'selected'}>${t('common.no')}</option></select></div>
        <p class="muted">${t('router.fallbackHint')}</p>
      </div>
      <div class="card">
        <h2>${t('router.recommended')}</h2>
        ${scored[0] ? `
          <div class="list-item">
            <div class="li-main">
              <div class="li-title">${escapeHtml(scored[0].model.displayName)}</div>
              <div class="li-sub">${escapeHtml(scored[0].reason)}</div>
              <div class="li-sub">${t('common.price')}: ${scored[0].model.pricing?.promptPer1M !== undefined ? fmtCost(scored[0].model.pricing.promptPer1M) + ' / 1M' : scored[0].model.free ? t('common.free') : t('common.unknown')}</div>
            </div>
            ${badge(scored[0].model.tier, scored[0].model.free)}
            <button class="btn small" id="r-use">${t('router.useInChat')}</button>
          </div>` : ''}
        <h3>${t('router.scores')}</h3>
        ${scored.map((s, i) => `
          <div class="score-bar">
            <span style="min-width:150px;max-width:40vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${escapeHtml(s.model.displayName)}">${escapeHtml(s.model.displayName)}</span>
            <div class="bar"><div style="width:${Math.round(s.total * 100)}%"></div></div>
            <strong style="min-width:34px">${Math.round(s.total * 100)}</strong>
          </div>`).join('')}
        <p class="muted">* ${t('common.measured')} — ${t('usage.subtitle')}. ${scored.some((s) => !s.measured) ? t('router.whyChosen') + ': heuristic estimate where no measurements exist.' : ''}</p>
      </div>`;

    el.querySelector('#r-task')?.addEventListener('change', (e) => { task = (e.target as HTMLSelectElement).value; draw(); });
    el.querySelectorAll('[data-w]').forEach((input) => {
      input.addEventListener('input', () => {
        const k = (input as HTMLInputElement).dataset.w as 'quality' | 'speed' | 'cost';
        weights[k] = parseFloat((input as HTMLInputElement).value);
        const v = el.querySelector(`#w-${k}-v`) as HTMLElement | null;
        if (v) v.textContent = String(weights[k]);
      });
      input.addEventListener('change', () => {
        void updateSettings({ routerWeights: weights });
        draw();
      });
    });
    el.querySelector('#r-fallback')?.addEventListener('change', (e) => {
      void updateSettings({ fallbackEnabled: (e.target as HTMLSelectElement).value === '1' });
    });
    el.querySelector('#r-use')?.addEventListener('click', async () => {
      if (!scored[0]) return;
      await kvSet('chat-default-model', scored[0].model.id);
      toast(t('chat.saved'), 'ok');
      location.hash = '#/chat';
    });
  }

  draw();
}
