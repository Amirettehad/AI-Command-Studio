import { t } from '../core/i18n';
import { chat as gatewayChat, getConfigs, getConfig, presetFor } from '../gateway/gateway';
import { webllmStatus } from '../gateway/local';
import { getSettings } from '../core/settings';
import { dbPut, dbGet, kvGet, kvSet } from '../core/idb';
import { escapeHtml, nowISO, uid, renderMarkdown } from '../core/util';
import { pageHead, toast, openModal, spinner, modelPickerHtml, bindModelPicker, availableModelOptions, type ModelOption } from '../ui/components';
import { errText } from './providers.view';

interface TurnOutput {
  modelRef: string;
  content: string;
  status: 'streaming' | 'done' | 'error' | 'aborted';
  error?: string;
  ttftMs?: number;
  totalMs?: number;
  promptTokens?: number;
  completionTokens?: number;
  costUsd?: number | null;
  fallbackFrom?: string;
}

interface ChatTurn {
  id: string;
  prompt: string;
  outputs: TurnOutput[];
}

let turns: ChatTurn[] = [];
let selected: string[] = [];
let options: ModelOption[] = [];
let focusedModel: string | null = null;   // after "continue with this model"
let bestPicks = new Map<string, string>(); // turnId -> modelRef
let abortCtl: AbortController | null = null;
let streaming = false;

export async function renderChat(el: HTMLElement): Promise<void> {
  options = await availableModelOptions();
  const saved = await kvGet<string[]>('chat-models');
  const def = await kvGet<string>('chat-default-model');
  selected = (saved && saved.length ? saved : def ? [def] : []).filter((r) => options.find((o) => o.ref === r)).slice(0, 4);
  if (def) { focusedModel = def; await kvSet('chat-default-model', ''); }

  const openId = sessionStorage.getItem('open-chat-id');
  if (openId) {
    sessionStorage.removeItem('open-chat-id');
    await openSavedChat(openId, el);
    return;
  }

  draw(el);

  const incoming = sessionStorage.getItem('chat-prompt');
  if (incoming) {
    sessionStorage.removeItem('chat-prompt');
    const input = el.querySelector('#prompt-input') as HTMLTextAreaElement | null;
    if (input) input.value = incoming;
  }
}

function draw(el: HTMLElement): void {
  const settings = getSettings();
  const localReady = webllmStatus().activeModel;
  el.innerHTML = `
    ${pageHead('chat.title', 'chat.subtitle', `
      <button class="btn small secondary" id="new-chat">${t('chat.newChat')}</button>
      <button class="btn small secondary" id="save-chat">${t('chat.saveChat')}</button>`)}
    ${localReady ? `<div class="card" style="padding:8px 12px"><span class="badge local">${t('chat.localModelReady')}: ${escapeHtml(localReady)}</span></div>` : ''}
    <div class="card">
      <h2>${t('chat.pickModels')}</h2>
      ${focusedModel ? `<div class="muted" style="margin-bottom:6px">🎯 ${t('chat.continueWith')}: <strong>${escapeHtml(modelLabel(focusedModel))}</strong> <button class="btn small secondary" id="unfocus">✕</button></div>` : ''}
      <div id="model-picker">${modelPickerHtml(options, selected, 4)}</div>
      <div class="row" style="margin-top:10px">
        <div class="field grow" style="margin:0"><label>${t('chat.systemPrompt')}</label><input id="sys-prompt"/></div>
      </div>
      <div class="row" style="margin-top:8px">
        <div class="field" style="width:130px;margin:0"><label>${t('chat.temperature')}</label><input id="temp" type="number" min="0" max="2" step="0.1" value="0.7"/></div>
        <div class="field" style="width:150px;margin:0"><label>${t('chat.maxTokens')}</label><input id="maxtok" type="number" min="64" max="8192" step="64" value="1024"/></div>
        <div class="field" style="width:150px;margin:0"><label>${t('settings.streamDefault')}</label>
          <select id="stream-sel"><option value="1" ${settings.streamDefault ? 'selected' : ''}>${t('common.yes')}</option><option value="0" ${settings.streamDefault ? '' : 'selected'}>${t('common.no')}</option></select>
        </div>
      </div>
    </div>
    <div id="transcript"></div>
    <div class="card">
      <div class="field" style="margin:0">
        <textarea id="prompt-input" placeholder="${t('chat.message')}" rows="3"></textarea>
      </div>
      <div class="row" style="margin-top:8px">
        <button class="btn grow" id="send" ${selected.length === 0 ? 'disabled' : ''}>${t('chat.sendToAll')}</button>
        <button class="btn danger" id="stop" style="display:none">${t('common.stop')}</button>
      </div>
    </div>
  `;

  const picker = el.querySelector('#model-picker') as HTMLElement;
  bindModelPicker(picker, 4, selected, (sel) => {
    selected = sel;
    void kvSet('chat-models', sel);
    const send = el.querySelector('#send') as HTMLButtonElement;
    if (send) send.disabled = sel.length === 0;
  });

  el.querySelector('#unfocus')?.addEventListener('click', () => { focusedModel = null; draw(el); });
  el.querySelector('#new-chat')?.addEventListener('click', () => {
    if (streaming) abortCtl?.abort();
    turns = []; bestPicks.clear(); focusedModel = null;
    draw(el);
  });
  el.querySelector('#save-chat')?.addEventListener('click', () => void saveChat());
  el.querySelector('#send')?.addEventListener('click', () => void send(el));
  el.querySelector('#stop')?.addEventListener('click', () => abortCtl?.abort());

  const input = el.querySelector('#prompt-input') as HTMLTextAreaElement;
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(el); }
  });

  drawTranscript(el);
}

function modelLabel(ref: string): string {
  return options.find((o) => o.ref === ref)?.label || ref;
}

function drawTranscript(el: HTMLElement): void {
  const tr = el.querySelector('#transcript') as HTMLElement;
  if (turns.length === 0) { tr.innerHTML = ''; return; }
  tr.innerHTML = turns.map((turn) => `
    <div class="user-msg">${escapeHtml(turn.prompt)}</div>
    <div class="chat-columns cols-${Math.min(turn.outputs.length, 4)}" data-turn="${turn.id}">
      ${turn.outputs.map((o) => bubbleHtml(turn, o)).join('')}
    </div>
  `).join('');
  bindBubbles(el);
}

function bubbleHtml(turn: ChatTurn, o: TurnOutput): string {
  const isBest = bestPicks.get(turn.id) === o.modelRef;
  const body = o.status === 'error'
    ? `<div class="badge err">${t('chat.error')}: ${escapeHtml(o.error || '')}</div> <button class="btn small secondary" data-retry="${turn.id}|${o.modelRef}">${t('chat.retry')}</button>`
    : `<div class="cb-body">${o.content ? renderMarkdown(o.content) : (o.status === 'streaming' ? spinner() : '<span class="muted">…</span>')}</div>`;
  return `<div class="chat-bubble ${isBest ? 'best' : ''}" data-out="${escapeHtml(o.modelRef)}">
    <div class="cb-head">
      <strong>${escapeHtml(modelLabel(o.modelRef))}</strong>
      <div class="row">
        ${o.fallbackFrom ? `<span class="badge warn">${t('chat.fallbackUsed')}</span>` : ''}
        ${o.status === 'done' ? `<button class="btn small secondary" data-best="${turn.id}|${o.modelRef}">${t('chat.pickBest')}</button>
        <button class="btn small secondary" data-cont="${o.modelRef}">${t('chat.continueWith')}</button>` : ''}
      </div>
    </div>
    ${body}
    ${o.status !== 'error' ? `<div class="cb-stats" style="margin-top:8px">
      ${o.ttftMs !== undefined ? `<span>${t('chat.ttft')}: ${(o.ttftMs / 1000).toFixed(2)}s</span>` : ''}
      ${o.totalMs !== undefined ? `<span>${t('chat.duration')}: ${(o.totalMs / 1000).toFixed(2)}s</span>` : ''}
      ${o.completionTokens !== undefined ? `<span>${t('chat.tokens')}: ${o.completionTokens}</span>` : ''}
      ${o.costUsd !== null && o.costUsd !== undefined ? `<span>${t('chat.cost')}: ${o.costUsd === 0 ? t('common.free') : '$' + o.costUsd.toFixed(5)}</span>` : ''}
    </div>` : ''}
  </div>`;
}

function bindBubbles(el: HTMLElement): void {
  el.querySelectorAll('[data-best]').forEach((b) => {
    b.addEventListener('click', () => {
      const [turnId, ref] = ((b as HTMLElement).dataset.best || '').split('|');
      bestPicks.set(turnId, ref);
      toast(t('chat.bestPicked'), 'ok');
      drawTranscript(el);
    });
  });
  el.querySelectorAll('[data-cont]').forEach((b) => {
    b.addEventListener('click', () => {
      focusedModel = (b as HTMLElement).dataset.cont!;
      draw(el);
    });
  });
  el.querySelectorAll('[data-retry]').forEach((b) => {
    b.addEventListener('click', () => void retryTurn(el, ...(((b as HTMLElement).dataset.retry || '').split('|') as [string, string])));
  });
}

async function retryTurn(el: HTMLElement, turnId: string, modelRef: string): Promise<void> {
  const turn = turns.find((x) => x.id === turnId);
  if (!turn || streaming) return;
  const out = turn.outputs.find((o) => o.modelRef === modelRef);
  if (!out) return;
  await runOne(el, turn, out, turn.prompt);
}

async function send(el: HTMLElement): Promise<void> {
  if (streaming) return;
  const input = el.querySelector('#prompt-input') as HTMLTextAreaElement;
  const prompt = input.value.trim();
  if (!prompt) { toast(t('toast.enterPrompt'), 'err'); return; }
  const targets = focusedModel ? [focusedModel] : selected;
  if (targets.length === 0) { toast(t('toast.noModelSelected'), 'err'); return; }

  const turn: ChatTurn = { id: uid('t'), prompt, outputs: targets.map((ref) => ({ modelRef: ref, content: '', status: 'streaming' as const })) };
  turns.push(turn);
  input.value = '';
  drawTranscript(el);

  abortCtl = new AbortController();
  streaming = true;
  toggleSendUI(el, true);

  await Promise.all(turn.outputs.map((o) => runOne(el, turn, o, prompt)));

  streaming = false;
  abortCtl = null;
  toggleSendUI(el, false);
  drawTranscript(el);
}

function historyFor(turn: ChatTurn, modelRef: string): { role: 'user' | 'assistant'; content: string }[] {
  const msgs: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const tr of turns) {
    msgs.push({ role: 'user', content: tr.prompt });
    const out = tr.outputs.find((o) => o.modelRef === modelRef && o.status === 'done');
    if (out && tr.id !== turn.id) msgs.push({ role: 'assistant', content: out.content });
  }
  return msgs;
}

async function runOne(el: HTMLElement, turn: ChatTurn, out: TurnOutput, prompt: string): Promise<void> {
  out.status = 'streaming';
  out.content = '';
  updateBubble(el, turn, out);

  const sysPrompt = (el.querySelector('#sys-prompt') as HTMLInputElement | null)?.value.trim() || '';
  const temp = parseFloat((el.querySelector('#temp') as HTMLInputElement | null)?.value || '0.7');
  const maxTok = parseInt((el.querySelector('#maxtok') as HTMLInputElement | null)?.value || '1024', 10);
  const doStream = (el.querySelector('#stream-sel') as HTMLSelectElement | null)?.value !== '0';

  const messages = [
    ...(sysPrompt ? [{ role: 'system' as const, content: sysPrompt }] : []),
    ...historyFor(turn, out.modelRef),
    { role: 'user' as const, content: prompt }
  ];

  try {
    const result = await gatewayChat({
      modelRef: out.modelRef,
      messages,
      opts: { temperature: temp, maxTokens: maxTok, stream: doStream, signal: abortCtl?.signal },
      cb: {
        onFirstToken: (ttft) => { out.ttftMs = ttft; updateBubble(el, turn, out); },
        onDelta: (delta) => {
          out.content += delta;
          const bubble = el.querySelector(`[data-turn="${turn.id}"] [data-out="${CSS.escape(out.modelRef)}"] .cb-body`);
          if (bubble) bubble.innerHTML = renderMarkdown(out.content);
        }
      },
      allowFallback: true
    });
    out.content = result.content;
    out.status = 'done';
    out.totalMs = result.totalMs;
    out.ttftMs = result.ttftMs;
    out.promptTokens = result.usage?.promptTokens;
    out.completionTokens = result.usage?.completionTokens;
    out.costUsd = result.costUsd;
    out.fallbackFrom = result.fallbackFrom;
  } catch (e) {
    if ((e as Error)?.name === 'AbortError' || (e as any)?.kind === 'aborted') {
      out.status = out.content ? 'done' : 'aborted';
    } else {
      out.status = 'error';
      out.error = errText(e);
    }
  }
  updateBubble(el, turn, out);
  drawTranscript(el);
}

function updateBubble(el: HTMLElement, turn: ChatTurn, out: TurnOutput): void {
  const bubble = el.querySelector(`[data-turn="${turn.id}"] [data-out="${CSS.escape(out.modelRef)}"]`);
  if (bubble) bubble.outerHTML = bubbleHtml(turn, out);
}

function toggleSendUI(el: HTMLElement, on: boolean): void {
  const sendBtn = el.querySelector('#send') as HTMLButtonElement | null;
  const stopBtn = el.querySelector('#stop') as HTMLButtonElement | null;
  if (sendBtn) sendBtn.style.display = on ? 'none' : '';
  if (stopBtn) stopBtn.style.display = on ? '' : 'none';
}

async function saveChat(): Promise<void> {
  if (turns.length === 0) { toast(t('common.empty'), 'err'); return; }
  const id = uid('chat');
  await dbPut('chats', {
    id,
    title: turns[0].prompt.slice(0, 60),
    createdAt: nowISO(),
    models: [...new Set(turns.flatMap((tr) => tr.outputs.map((o) => o.modelRef)))],
    bestPicks: Object.fromEntries(bestPicks),
    turns
  });
  toast(t('chat.saved'), 'ok');
}

export async function openSavedChat(id: string, el: HTMLElement): Promise<void> {
  const data = await dbGet<{ turns: ChatTurn[]; bestPicks: Record<string, string> }>('chats', id);
  if (!data) return;
  turns = data.turns;
  bestPicks = new Map(Object.entries(data.bestPicks || {}));
  focusedModel = null;
  draw(el);
}

export { getConfigs, presetFor, getConfig, openModal };
