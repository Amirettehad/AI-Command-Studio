import { t } from '../core/i18n';
import { chat as gatewayChat } from '../gateway/gateway';
import { dbAll, dbPut, dbDelete } from '../core/idb';
import { escapeHtml, nowISO, uid, fmtDate, fmtCost } from '../core/util';
import { pageHead, toast, confirmDialog, modelPickerHtml, bindModelPicker, availableModelOptions, spinner } from '../ui/components';
import { errText } from './providers.view';

interface BenchRow {
  modelRef: string;
  status: 'ok' | 'error' | 'aborted';
  content: string;
  ttftMs?: number;
  totalMs?: number;
  completionTokens?: number;
  tokensPerSec?: number;
  costUsd?: number | null;
  completeness: 'ok' | 'truncated' | 'error';
  error?: string;
  judgeScore?: number;
  judgeReason?: string;
}

interface BenchRun {
  id: string;
  prompt: string;
  createdAt: string;
  rows: BenchRow[];
}

export async function renderBenchmark(el: HTMLElement): Promise<void> {
  const options = await availableModelOptions();
  let selected: string[] = [];
  let running = false;

  async function draw(results?: BenchRow[], promptText = ''): Promise<void> {
    const history = await dbAll<BenchRun>('benchmarks');
    history.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    el.innerHTML = `
      ${pageHead('benchmark.title', 'benchmark.subtitle')}
      <div class="card">
        <div class="field"><label>${t('benchmark.prompt')}</label><textarea id="b-prompt" rows="4">${escapeHtml(promptText)}</textarea></div>
        <h3>${t('benchmark.pickModels')}</h3>
        <div id="b-picker">${modelPickerHtml(options, selected, 4)}</div>
        <button class="btn block" id="b-run" style="margin-top:10px" ${selected.length >= 2 ? '' : 'disabled'}>${t('benchmark.run')}</button>
        <div class="muted" style="margin-top:6px">${t('benchmark.needTwo')}</div>
      </div>
      <div id="b-results"></div>
      <div class="card">
        <h2>${t('benchmark.history')}</h2>
        ${history.map((h) => `
          <div class="list-item">
            <div class="li-main" data-open="${h.id}" style="cursor:pointer">
              <div class="li-title">${escapeHtml(h.prompt.slice(0, 70))}</div>
              <div class="li-sub">${fmtDate(h.createdAt, document.documentElement.lang)} · ${h.rows.length} ${t('common.models')}</div>
            </div>
            <button class="btn small danger" data-del="${h.id}">${t('common.delete')}</button>
          </div>`).join('') || `<div class="empty">${t('common.empty')}</div>`}
      </div>`;

    const picker = el.querySelector('#b-picker') as HTMLElement;
    bindModelPicker(picker, 4, selected, (sel) => {
      selected = sel;
      const btn = el.querySelector('#b-run') as HTMLButtonElement;
      if (btn) btn.disabled = sel.length < 2;
    });

    el.querySelector('#b-run')?.addEventListener('click', () => void run());
    el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (await confirmDialog(t('history.deleteConfirm'))) {
        await dbDelete('benchmarks', (b as HTMLElement).dataset.del!);
        toast(t('toast.deleted'), 'ok');
        await draw();
      }
    }));
    el.querySelectorAll('[data-open]').forEach((n) => n.addEventListener('click', () => {
      const h = history.find((x) => x.id === (n as HTMLElement).dataset.open);
      if (h) { void draw(h.rows, h.prompt); }
    }));

    if (results) renderResults(results, promptText);
  }

  function renderResults(rows: BenchRow[], promptText: string): void {
    const box = el.querySelector('#b-results') as HTMLElement;
    const judgeOptions = options.filter((o) => rows.some((r) => r.modelRef === o.ref && r.status === 'ok') === false).concat(options);
    box.innerHTML = `<div class="card">
      <h2>${t('benchmark.results')} — <span class="badge">${t('common.measured')}</span></h2>
      <div style="overflow-x:auto"><table class="tbl">
        <thead><tr>
          <th>${t('common.model')}</th><th>${t('benchmark.ttft')}</th><th>${t('benchmark.totalTime')}</th>
          <th>${t('benchmark.tokensOut')}</th><th>${t('benchmark.tokensPerSec')}</th>
          <th>${t('benchmark.completeness')}</th><th>${t('benchmark.cost')}</th>
        </tr></thead>
        <tbody>${rows.map((r) => `<tr>
          <td>${escapeHtml(label(r.modelRef))}</td>
          <td>${r.ttftMs !== undefined ? (r.ttftMs / 1000).toFixed(2) + 's' : '—'}</td>
          <td>${r.totalMs !== undefined ? (r.totalMs / 1000).toFixed(2) + 's' : '—'}</td>
          <td>${r.completionTokens ?? '—'}</td>
          <td>${r.tokensPerSec !== undefined ? r.tokensPerSec.toFixed(1) : '—'}</td>
          <td><span class="badge ${r.completeness === 'ok' ? 'ok' : r.completeness === 'error' ? 'err' : 'warn'}">${
            r.completeness === 'ok' ? t('benchmark.completenessOk') : r.completeness === 'truncated' ? t('benchmark.completenessTruncated') : t('benchmark.completenessError')
          }</span></td>
          <td>${r.costUsd === 0 ? t('benchmark.freeCost') : r.costUsd != null ? fmtCost(r.costUsd) : '—'}</td>
        </tr></tbody>`).join('')}
      </table></div>
      <details style="margin-top:10px"><summary class="muted">${t('common.details')}</summary>
        ${rows.map((r) => `<div style="border-top:1px solid var(--border);padding:8px 0">
          <strong class="ltr">${escapeHtml(label(r.modelRef))}</strong>
          ${r.status === 'error' ? `<div class="badge err">${escapeHtml(r.error || '')}</div>` : `<div class="muted" style="white-space:pre-wrap">${escapeHtml(r.content.slice(0, 600))}</div>`}
        </div>`).join('')}
      </details>
      <h2 style="margin-top:14px">${t('benchmark.judge')} <span class="badge">${t('common.aiJudged')}</span></h2>
      <p class="muted">${t('benchmark.judgeHint')}</p>
      <div class="field"><select id="judge-model">
        <option value="">—</option>
        ${judgeOptions.map((o) => `<option value="${escapeHtml(o.ref)}">${escapeHtml(o.label)}</option>`).join('')}
      </select></div>
      <button class="btn small" id="judge-run">${t('benchmark.judgeRun')}</button>
      <div id="judge-out"></div>
      <button class="btn small secondary block" id="bench-save" style="margin-top:10px">${t('benchmark.save')}</button>
    </div>`;

    box.querySelector('#judge-run')?.addEventListener('click', () => void runJudge(rows));
    box.querySelector('#bench-save')?.addEventListener('click', async () => {
      await dbPut('benchmarks', { id: uid('bm'), prompt: promptText, createdAt: nowISO(), rows } as unknown as { id: string } & Record<string, unknown>);
      toast(t('toast.saved'), 'ok');
      await draw(rows, promptText);
    });
  }

  function label(ref: string): string {
    return options.find((o) => o.ref === ref)?.label || ref;
  }

  async function run(): Promise<void> {
    if (running) return;
    const promptText = (el.querySelector('#b-prompt') as HTMLTextAreaElement).value.trim();
    if (!promptText) { toast(t('toast.enterPrompt'), 'err'); return; }
    if (selected.length < 2) { toast(t('benchmark.needTwo'), 'err'); return; }
    running = true;
    const btn = el.querySelector('#b-run') as HTMLButtonElement;
    btn.innerHTML = spinner() + ' ' + t('benchmark.running');
    btn.disabled = true;

    const rows: BenchRow[] = await Promise.all(selected.map(async (ref): Promise<BenchRow> => {
      let content = '';
      let ttft: number | undefined;
      try {
        const res = await gatewayChat({
          modelRef: ref,
          messages: [{ role: 'user', content: promptText }],
          opts: { stream: true, temperature: 0.3, maxTokens: 512 },
          cb: {
            onFirstToken: (ms) => { ttft = ms; },
            onDelta: (d) => { content += d; }
          },
          allowFallback: false
        });
        content = res.content;
        const tps = res.totalMs > 0 && res.usage?.completionTokens ? (res.usage.completionTokens / (res.totalMs / 1000)) : (content.split(/\s+/).length / (res.totalMs / 1000));
        return {
          modelRef: ref, status: 'ok', content,
          ttftMs: res.ttftMs ?? ttft, totalMs: res.totalMs,
          completionTokens: res.usage?.completionTokens,
          tokensPerSec: isFinite(tps) ? tps : undefined,
          costUsd: res.costUsd,
          completeness: res.finishReason === 'length' ? 'truncated' : 'ok'
        };
      } catch (e) {
        return { modelRef: ref, status: 'error', content, ttftMs: ttft, completeness: 'error', error: errText(e) };
      }
    }));

    running = false;
    await draw(rows, promptText);
  }

  async function runJudge(rows: BenchRow[]): Promise<void> {
    const judgeRef = (el.querySelector('#judge-model') as HTMLSelectElement).value;
    const out = el.querySelector('#judge-out') as HTMLElement;
    if (!judgeRef) { toast(t('toast.noModelSelected'), 'err'); return; }
    if (rows.filter((r) => r.status === 'ok').length < 2) { toast(t('benchmark.needTwo'), 'err'); return; }
    out.innerHTML = `<div class="row" style="margin-top:8px">${spinner()} <span class="muted">${t('common.loading')}</span></div>`;

    const lang = document.documentElement.lang;
    const evalPrompt = [
      lang === 'fa' ? 'شما داور بی‌طرف پاسخ‌های مدل‌های زبانی هستید. هر پاسخ را از ۱ تا ۱۰ بر اساس دقت، کامل بودن، واضح بودن امتیاز دهید.' : 'You are an impartial judge of LLM answers. Score each answer 1-10 on accuracy, completeness and clarity.',
      '',
      lang === 'fa' ? 'سوال:' : 'Question:',
      rows.length ? '' : '',
      (el.querySelector('#b-prompt') as HTMLTextAreaElement).value.trim(),
      '',
      lang === 'fa' ? 'پاسخ‌ها:' : 'Answers:'
    ];
    rows.forEach((r, i) => {
      if (r.status === 'ok') evalPrompt.push(`[${i + 1}] ${label(r.modelRef)}:\n${r.content.slice(0, 2000)}`);
    });
    evalPrompt.push('', lang === 'fa'
      ? 'خروجی را دقیقاً در این قالب JSON بده: {"scores":[{"index":1,"score":7,"reason":"..."}]} فقط JSON.'
      : 'Output exactly this JSON: {"scores":[{"index":1,"score":7,"reason":"..."}]} JSON only.');

    try {
      const res = await gatewayChat({
        modelRef: judgeRef,
        messages: [{ role: 'user', content: evalPrompt.join('\n') }],
        opts: { stream: false, temperature: 0.1, maxTokens: 800 },
        allowFallback: true
      });
      const jsonMatch = res.content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('Judge returned non-JSON');
      const parsed = JSON.parse(jsonMatch[0]) as { scores: { index: number; score: number; reason?: string }[] };
      for (const s of parsed.scores || []) {
        const row = rows[s.index - 1];
        if (row && row.status === 'ok') {
          row.judgeScore = Math.max(1, Math.min(10, Number(s.score)));
          row.judgeReason = s.reason || '';
        }
      }
      const box = el.querySelector('#b-results') as HTMLElement;
      const judgeSection = box.querySelector('#judge-out') as HTMLElement;
      judgeSection.innerHTML = `<table class="tbl"><thead><tr><th>${t('common.model')}</th><th>${t('benchmark.judgeScore')}</th><th>${t('benchmark.judgeReason')}</th></tr></thead>
        <tbody>${rows.filter((r) => r.judgeScore !== undefined).map((r) => `<tr>
          <td>${escapeHtml(label(r.modelRef))}</td>
          <td><strong>${r.judgeScore}/10</strong></td>
          <td class="muted">${escapeHtml(r.judgeReason || '')}</td></tr>`).join('')}</tbody></table>
        <p class="muted">${t('benchmark.judgeModel')}: ${escapeHtml(label(judgeRef))}</p>`;
    } catch (e) {
      out.innerHTML = `<div class="badge err" style="margin-top:8px">${escapeHtml(errText(e))}</div>`;
    }
  }

  await draw();
}
