import { t, getLang } from '../core/i18n';
import { chat as gatewayChat } from '../gateway/gateway';
import { escapeHtml } from '../core/util';
import { pageHead, toast, modelPickerHtml, bindModelPicker, availableModelOptions, spinner } from '../ui/components';
import { errText } from './providers.view';

interface Issue { key: string; suggestion: string }

const VAGUE_WORDS = ['چیز', 'چیزها', 'خوب', 'بهتر', 'چندتا', 'و غیره', 'الخ', 'things', 'stuff', 'nice', 'good', 'etc', 'some', 'better', 'better than'];
const FORMAT_WORDS = ['json', 'جدول', 'فهرست', 'لیست', 'بولت', 'فرمت', 'قالب', 'markdown', 'table', 'list', 'bullet', 'steps', 'مراحل', 'گام'];
const ROLE_WORDS = ['تو یک', 'تو یه', 'شما یک', 'نقش', 'به عنوان', 'you are', 'act as', 'as a', 'role of', 'your role', 'pretend'];
const CONSTRAINT_WORDS = ['حداکثر', 'حداقل', 'کمتر از', 'بیشتر از', 'خط', 'کلمه', 'توکن', 'پاراگراف', 'maximum', 'minimum', 'at most', 'at least', 'words', 'lines', 'sentences', 'characters', 'no more than'];
const AUDIENCE_WORDS = ['مخاطب', 'برای کاربران', 'برای مدیران', 'برای ', 'audience', 'for beginners', 'for experts', 'readers', 'for a'];

export function analyzePrompt(prompt: string): { score: number; issues: Issue[] } {
  const text = prompt.toLowerCase();
  const words = prompt.trim().split(/\s+/).filter(Boolean);
  const issues: Issue[] = [];

  if (words.length < 8) issues.push({ key: 'optimizer.ruleTooShort', suggestion: '…' });
  if (!ROLE_WORDS.some((w) => text.includes(w))) issues.push({ key: 'optimizer.ruleNoRole', suggestion: '…' });
  if (words.length < 30) issues.push({ key: 'optimizer.ruleNoContext', suggestion: '…' });
  if (!FORMAT_WORDS.some((w) => text.includes(w))) issues.push({ key: 'optimizer.ruleNoFormat', suggestion: '…' });
  if (!CONSTRAINT_WORDS.some((w) => text.includes(w))) issues.push({ key: 'optimizer.ruleNoConstraints', suggestion: '…' });
  if (!AUDIENCE_WORDS.some((w) => text.includes(w))) issues.push({ key: 'optimizer.ruleNoAudience', suggestion: '…' });
  const vagueHits = VAGUE_WORDS.filter((w) => text.includes(w));
  if (vagueHits.length > 0) issues.push({ key: 'optimizer.ruleVague', suggestion: vagueHits.map((w) => `"${w}"`).join(', ') });

  const score = Math.max(5, 100 - issues.length * 15);
  return { score, issues };
}

function suggestionsFor(issue: Issue, lang: string): string {
  const fa = lang === 'fa';
  switch (issue.key) {
    case 'optimizer.ruleTooShort': return fa ? 'پرامپت را با جزئیات هدف، ورودی‌ها و نتیجه موردانتظار کامل کنید.' : 'Expand the prompt with goal, inputs and the expected outcome.';
    case 'optimizer.ruleNoRole': return fa ? 'یک نقش مشخص تعیین کنید، مثلاً: «تو یک متخصص … هستی».' : 'Define a role, e.g. "You are an expert …".';
    case 'optimizer.ruleNoContext': return fa ? 'زمینه، داده‌ها و محدودیت‌های واقعی مسئله را اضافه کنید.' : 'Add context, data and the real constraints of the task.';
    case 'optimizer.ruleNoFormat': return fa ? 'فرمت خروجی را صریح کنید (JSON، جدول، فهرست، تعداد بخش‌ها…).' : 'Specify the output format explicitly (JSON, table, list, sections…).';
    case 'optimizer.ruleNoConstraints': return fa ? 'محدودیت طول و دامنه تعیین کنید (حداکثر کلمات، زبان، سبک…).' : 'Set length and scope constraints (max words, language, style…).';
    case 'optimizer.ruleNoAudience': return fa ? 'مخاطب هدف را مشخص کنید (سطح دانش، زبان، کاربرد).' : 'Specify the target audience (knowledge level, language, use).';
    case 'optimizer.ruleVague': return fa ? `عبارات مبهم را با معیار دقیق جایگزین کنید: ${issue.suggestion}.` : `Replace vague wording with precise criteria: ${issue.suggestion}.`;
    default: return '';
  }
}

const REWRITE_SYSTEM: Record<string, string> = {
  fa: 'تو یک مهندس پرامپت خبره هستی. پرامپت کاربر را بازنویسی کن: نقش مشخص، زمینه کامل، فرمت خروجی صریح، محدودیت‌های دقیق و بدون ابهام. فقط متن پرامپت نهایی را برگردان، بدون هیچ توضیح اضافه. زبان پرامپت خروجی باید همان زبان پرامپت ورودی باشد.',
  en: 'You are an expert prompt engineer. Rewrite the user prompt: clear role, complete context, explicit output format, precise constraints, no ambiguity. Return ONLY the final prompt text with no commentary. Keep the output language the same as the input prompt language.'
};

export async function renderOptimizer(el: HTMLElement): Promise<void> {
  const saved = sessionStorage.getItem('optimizer-input') || '';
  let selected: string[] = [];
  const options = await availableModelOptions();
  const initial = sessionStorage.getItem('optimizer-model');
  if (initial && options.find((o) => o.ref === initial)) selected = [initial];

  el.innerHTML = `
    ${pageHead('optimizer.title', 'optimizer.subtitle')}
    <div class="card">
      <div class="field"><label>${t('optimizer.input')}</label><textarea id="opt-input" rows="6">${escapeHtml(saved)}</textarea></div>
      <button class="btn" id="opt-analyze">${t('optimizer.analyze')}</button>
    </div>
    <div id="opt-analysis"></div>
    <div class="card">
      <h2>${t('optimizer.aiRewrite')}</h2>
      <div id="opt-picker">${modelPickerHtml(options, selected, 1)}</div>
      <button class="btn block" id="opt-ai" style="margin-top:10px" ${selected.length ? '' : 'disabled'}>${t('optimizer.runAi')}</button>
      <div id="opt-ai-out" style="margin-top:10px"></div>
    </div>
  `;

  const picker = el.querySelector('#opt-picker') as HTMLElement;
  bindModelPicker(picker, 1, selected, (sel) => {
    selected = sel;
    if (sel[0]) sessionStorage.setItem('optimizer-model', sel[0]);
    const btn = el.querySelector('#opt-ai') as HTMLButtonElement;
    if (btn) btn.disabled = sel.length === 0;
  });

  el.querySelector('#opt-analyze')?.addEventListener('click', () => {
    const prompt = (el.querySelector('#opt-input') as HTMLTextAreaElement).value.trim();
    if (!prompt) { toast(t('toast.enterPrompt'), 'err'); return; }
    const lang = getLang();
    const { score, issues } = analyzePrompt(prompt);
    const box = el.querySelector('#opt-analysis') as HTMLElement;
    box.innerHTML = `<div class="card">
      <h2>${t('optimizer.analysis')}</h2>
      <div class="score-bar"><span>${t('optimizer.score')}</span><div class="bar"><div style="width:${score}%"></div></div><strong>${score}/100</strong></div>
      ${issues.length === 0
        ? `<span class="badge ok">${t('optimizer.ruleGood')}</span>`
        : `<h3>${t('optimizer.issues')}</h3><ul>${issues.map((i) => `<li><strong>${t(i.key)}</strong> — ${escapeHtml(suggestionsFor(i, lang))}</li>`).join('')}</ul>`}
    </div>`;
  });

  el.querySelector('#opt-ai')?.addEventListener('click', async () => {
    const prompt = (el.querySelector('#opt-input') as HTMLTextAreaElement).value.trim();
    if (!prompt) { toast(t('toast.enterPrompt'), 'err'); return; }
    if (selected.length === 0) { toast(t('toast.noModelSelected'), 'err'); return; }
    const out = el.querySelector('#opt-ai-out') as HTMLElement;
    out.innerHTML = `<div class="row">${spinner()} <span class="muted">${t('common.loading')}</span></div>`;
    try {
      const res = await gatewayChat({
        modelRef: selected[0],
        messages: [
          { role: 'system', content: REWRITE_SYSTEM[getLang()] || REWRITE_SYSTEM.en },
          { role: 'user', content: prompt }
        ],
        opts: { temperature: 0.4, stream: false },
        allowFallback: true
      });
      const optimized = res.content.trim();
      out.innerHTML = `
        <div class="field"><label>${t('optimizer.optimized')}</label><textarea id="opt-result" rows="8">${escapeHtml(optimized)}</textarea></div>
        <div class="row">
          <button class="btn small" id="opt-apply">${t('optimizer.apply')}</button>
          <button class="btn small secondary" id="opt-send">${t('prompts.sendToChat')}</button>
        </div>`;
      out.querySelector('#opt-apply')?.addEventListener('click', () => {
        (el.querySelector('#opt-input') as HTMLTextAreaElement).value = (out.querySelector('#opt-result') as HTMLTextAreaElement).value;
        toast(t('toast.saved'), 'ok');
      });
      out.querySelector('#opt-send')?.addEventListener('click', () => {
        sessionStorage.setItem('chat-prompt', (out.querySelector('#opt-result') as HTMLTextAreaElement).value);
        location.hash = '#/chat';
      });
    } catch (e) {
      out.innerHTML = `<div class="badge err">${escapeHtml(errText(e))}</div>`;
    }
  });

  sessionStorage.removeItem('optimizer-input');
}
