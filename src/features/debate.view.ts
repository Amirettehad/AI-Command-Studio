import { t } from '../core/i18n';
import { chat as gatewayChat } from '../gateway/gateway';
import { dbAll, dbPut, dbDelete } from '../core/idb';
import { escapeHtml, nowISO, uid, fmtDate } from '../core/util';
import { pageHead, toast, confirmDialog, modelPickerHtml, bindModelPicker, availableModelOptions, spinner } from '../ui/components';
import { errText } from './providers.view';

interface DebateTurn { round: number; role: string; modelRef: string; content: string }
interface DebateDoc {
  id: string;
  topic: string;
  createdAt: string;
  turns: DebateTurn[];
  synthesis?: string;
}

export async function renderDebate(el: HTMLElement): Promise<void> {
  const options = await availableModelOptions();
  let pro: string[] = [], con: string[] = [], judge: string[] = [];
  let running = false;

  async function draw(live?: DebateDoc): Promise<void> {
    const history = await dbAll<DebateDoc>('debates');
    history.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    el.innerHTML = `
      ${pageHead('debate.title', 'debate.subtitle')}
      <div class="card">
        <div class="field"><label>${t('debate.topic')}</label><textarea id="d-topic" rows="2"></textarea></div>
        <div class="field"><label>${t('debate.rolePro')}</label><div id="d-pro">${modelPickerHtml(options, pro, 1)}</div></div>
        <div class="field"><label>${t('debate.roleCon')}</label><div id="d-con">${modelPickerHtml(options, con, 1)}</div></div>
        <div class="field"><label>${t('debate.roleJudge')}</label><div id="d-judge">${modelPickerHtml(options, judge, 1)}</div></div>
        <div class="field" style="max-width:130px"><label>${t('debate.rounds')}</label>
          <select id="d-rounds"><option>1</option><option selected>2</option><option>3</option></select></div>
        <button class="btn block" id="d-start" ${pro.length && con.length && judge.length ? '' : 'disabled'}>${t('debate.start')}</button>
        <div class="muted" style="margin-top:6px">${t('debate.needThree')}</div>
      </div>
      <div id="d-live"></div>
      <div class="card">
        <h2>${t('history.debates')}</h2>
        ${history.map((h) => `
          <div class="list-item">
            <div class="li-main" data-open="${h.id}" style="cursor:pointer">
              <div class="li-title">${escapeHtml(h.topic.slice(0, 70))}</div>
              <div class="li-sub">${fmtDate(h.createdAt, document.documentElement.lang)} · ${h.turns.length} ${t('debate.round')}</div>
            </div>
            <button class="btn small danger" data-del="${h.id}">${t('common.delete')}</button>
          </div>`).join('') || `<div class="empty">${t('common.empty')}</div>`}
      </div>`;

    bindPicker(el.querySelector('#d-pro') as HTMLElement, pro);
    bindPicker(el.querySelector('#d-con') as HTMLElement, con);
    bindPicker(el.querySelector('#d-judge') as HTMLElement, judge);

    el.querySelector('#d-start')?.addEventListener('click', () => void run());
    el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (await confirmDialog(t('history.deleteConfirm'))) {
        await dbDelete('debates', (b as HTMLElement).dataset.del!);
        toast(t('toast.deleted'), 'ok');
        await draw();
      }
    }));
    el.querySelectorAll('[data-open]').forEach((n) => n.addEventListener('click', () => {
      const h = history.find((x) => x.id === (n as HTMLElement).dataset.open);
      if (h) renderLive(h, true);
    }));

    if (live) renderLive(live, true);
  }

  function bindPicker(root: HTMLElement, slot: string[]): void {
    bindModelPicker(root, 1, slot, () => {
      const btn = el.querySelector('#d-start') as HTMLButtonElement;
      if (btn) btn.disabled = !(pro.length && con.length && judge.length);
    });
  }

  function renderLive(doc: DebateDoc, saved = false): void {
    const live = el.querySelector('#d-live') as HTMLElement;
    live.innerHTML = `<div class="card">
      <h2>${escapeHtml(doc.topic)}</h2>
      ${doc.turns.map((tr) => `
        <div style="border-top:1px solid var(--border);padding:8px 0">
          <div class="row between">
            <strong>${t('debate.round')} ${tr.round} · ${t('debate.role' + tr.role) || tr.role}</strong>
            <span class="muted ltr">${escapeHtml(modelLabel(tr.modelRef))}</span>
          </div>
          <div class="muted" style="white-space:pre-wrap">${escapeHtml(tr.content)}</div>
        </div>`).join('')}
      ${doc.synthesis ? `<h3 style="margin-top:10px">${t('debate.synthesis')}</h3>
        <div style="white-space:pre-wrap">${escapeHtml(doc.synthesis)}</div>` : ''}
      ${saved ? '' : `<button class="btn small secondary block" id="d-save" style="margin-top:10px">${t('debate.save')}</button>`}
    </div>`;
    if (!saved) {
      live.querySelector('#d-save')?.addEventListener('click', async () => {
        await dbPut('debates', doc as unknown as { id: string } & Record<string, unknown>);
        toast(t('toast.saved'), 'ok');
        await draw(doc);
      });
    }
  }

  function modelLabel(ref: string): string {
    return options.find((o) => o.ref === ref)?.label || ref;
  }

  async function ask(modelRef: string, messages: { role: 'user'; content: string }[]): Promise<string> {
    const res = await gatewayChat({
      modelRef, messages,
      opts: { stream: false, temperature: 0.6, maxTokens: 700 },
      allowFallback: true
    });
    return res.content.trim();
  }

  async function run(): Promise<void> {
    if (running) return;
    const topic = (el.querySelector('#d-topic') as HTMLTextAreaElement).value.trim();
    if (!topic) { toast(t('toast.enterPrompt'), 'err'); return; }
    if (!(pro[0] && con[0] && judge[0])) { toast(t('debate.needThree'), 'err'); return; }
    running = true;
    const btn = el.querySelector('#d-start') as HTMLButtonElement;
    btn.innerHTML = spinner() + ' ' + t('debate.running');
    btn.disabled = true;

    const rounds = parseInt((el.querySelector('#d-rounds') as HTMLSelectElement).value, 10);
    const lang = document.documentElement.lang;
    const doc: DebateDoc = { id: uid('db'), topic, createdAt: nowISO(), turns: [] };

    const proClaim = lang === 'fa'
      ? `موضوع: «${topic}». شما مدافع این موضع هستید. استدلال اصلی خود را در حداکثر ۲۵۰ کلمه ارائه کنید.`
      : `Topic: "${topic}". You are the advocate. Present your main argument in max 250 words.`;
    const conClaim = lang === 'fa'
      ? `موضوع: «${topic}». شما منتقد این موضع هستید. مهم‌ترین ایرادها را در حداکثر ۲۵۰ کلمه ارائه کنید.`
      : `Topic: "${topic}". You are the critic. Present the strongest objections in max 250 words.`;

    for (let round = 1; round <= rounds; round++) {
      try {
        const proText = await ask(pro[0], [{ role: 'user', content: round === 1 ? proClaim : proClaim + '\n\n' + contextOf(doc, lang) }]);
        doc.turns.push({ round, role: 'Pro', modelRef: pro[0], content: proText });
        renderLive(doc);
      } catch (e) { doc.turns.push({ round, role: 'Pro', modelRef: pro[0], content: '⚠ ' + errText(e) }); }

      try {
        const conText = await ask(con[0], [{ role: 'user', content: round === 1 ? conClaim : conClaim + '\n\n' + contextOf(doc, lang) }]);
        doc.turns.push({ round, role: 'Con', modelRef: con[0], content: conText });
        renderLive(doc);
      } catch (e) { doc.turns.push({ round, role: 'Con', modelRef: con[0], content: '⚠ ' + errText(e) }); }
    }

    const synthesisPrompt = lang === 'fa'
      ? `موضوع: «${topic}». با توجه به مناظره زیر، تناقض‌ها را شناسایی کن، نقاط قوت هر طرف را بگو و یک جمع‌بندی بی‌طرف ارائه کن (حداکثر ۳۰۰ کلمه).\n\n${doc.turns.map((tr) => `[${t('debate.role' + tr.role)} — دور ${tr.round}]:\n${tr.content}`).join('\n\n')}`
      : `Topic: "${topic}". Based on the debate below, identify contradictions, strengths of each side, and give an impartial synthesis (max 300 words).\n\n${doc.turns.map((tr) => `[${tr.role} — round ${tr.round}]:\n${tr.content}`).join('\n\n')}`;
    try {
      doc.synthesis = await ask(judge[0], [{ role: 'user', content: synthesisPrompt }]);
    } catch (e) {
      doc.synthesis = '⚠ ' + errText(e);
    }
    running = false;
    renderLive(doc);
  }

  function contextOf(doc: DebateDoc, lang: string): string {
    const prev = doc.turns.slice(-4).map((tr) => `[${tr.role}]: ${tr.content.slice(0, 500)}`).join('\n\n');
    return (lang === 'fa' ? 'آنچه تاکنون گفته شده:\n\n' : 'What has been said so far:\n\n') + prev + (lang === 'fa' ? '\n\nپاسخ قبلی را نقد کن و استدلال خود را تقویت کن.' : '\n\nCritique the previous statements and strengthen your argument.');
  }

  await draw();
}
