/* views/chat.js — multi-model parallel chat with streaming, TTFT metrics, fallback */
import { esc, toast, fmtMs, uid, download, confirmDlg, openModal, closeModal } from './ui.js';
import { t } from './i18n.js';
import * as gateway from './gateway.js';
import * as store from './store.js';
import { providerById } from './catalog.js';

let controllers = {};       // targetKey -> AbortController
let running = false;

function loadTargets(){ return store.load('chat.targets', []); }
function saveTargets(ts){ store.save('chat.targets', ts); }
function loadSessions(){ return store.load('chat.sessions', []); }
function activeId(){ return store.load('chat.active', null); }
function setActive(id){ store.save('chat.active', id); }
function activeSession(){
  const id = activeId();
  if (!id) return null;
  return loadSessions().find(s => s.id === id) || null;
}

export function renderChat(app){
  const enabled = gateway.getConfigs().filter(c => c.enabled);
  const targets = loadTargets();
  const session = activeSession();
  const pending = store.load('chat.pending', '');

  app.innerHTML = `
    <div class="page-head row between wrap">
      <div>
        <h1>${esc(t('chat.title'))}</h1>
        <p class="desc">${esc(t('chat.desc'))}</p>
      </div>
      <div class="row wrap">
        <button class="btn sm" id="chat-new">${esc(t('chat.newChat'))}</button>
        <button class="btn sm" id="chat-export">${esc(t('chat.export'))}</button>
      </div>
    </div>

    ${enabled.length ? '' : `<div class="banner">${esc(t('chat.noEnabled'))} <a class="link" href="#/settings">${esc(t('nav.settings'))}</a></div>`}

    <div class="card">
      <div class="row between wrap">
        <h3 style="margin:0">${esc(t('chat.targets'))}</h3>
        <button class="btn accent sm" id="target-add">＋ ${esc(t('chat.addTarget'))}</button>
      </div>
      <div class="target-bar" id="target-bar">
        ${targets.length ? '' : `<span class="muted small">${esc(t('chat.noTargets'))}</span>`}
      </div>
    </div>

    <div id="chat-transcript"></div>

    <div class="card">
      <textarea id="chat-input" class="textarea dir-auto" rows="3" placeholder="${esc(t('chat.inputPh'))}">${esc(pending)}</textarea>
      <div class="row wrap" style="margin-top:.5rem">
        <button class="btn primary" id="chat-send">${esc(t('chat.send'))}</button>
        <button class="btn" id="chat-stop" disabled>${esc(t('chat.stop'))}</button>
      </div>
    </div>

    <details class="card disclosure">
      <summary>${esc(t('chat.history'))}</summary>
      <div id="history-list"></div>
    </details>
  `;

  store.del('chat.pending');
  if (pending) setTimeout(() => { const i = document.getElementById('chat-input'); if (i) i.focus(); }, 50);

  paintTargets(app);
  paintTranscript(app);
  paintHistory(app);

  app.querySelector('#target-add').addEventListener('click', () => addTargetModal(app));
  app.querySelector('#chat-new').addEventListener('click', () => { setActive(null); renderChat(app); });
  app.querySelector('#chat-export').addEventListener('click', () => {
    download('acs-chat-history.json', JSON.stringify(loadSessions(), null, 2));
  });
  app.querySelector('#chat-send').addEventListener('click', () => send(app));
  app.querySelector('#chat-stop').addEventListener('click', () => {
    Object.values(controllers).forEach(c => { try { c.abort(); } catch {} });
  });
}

function paintTargets(app){
  const bar = app.querySelector('#target-bar');
  const targets = loadTargets();
  bar.innerHTML = targets.map(tg => {
    const cfg = gateway.getCfg(tg.cfgId);
    const meta = providerById(cfg?.providerKey || '');
    return `<span class="target-chip">
      <b>${esc(meta?.name || tg.cfgId)}</b>
      <span class="mono" dir="ltr">${esc(tg.model)}</span>
      <button class="x" data-del="${esc(tg.id)}" title="${esc(t('common.delete'))}">✕</button>
    </span>`;
  }).join('');
  bar.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
    saveTargets(loadTargets().filter(x => x.id !== b.dataset.del));
    paintTargets(app);
  }));
}

function addTargetModal(app){
  const enabled = gateway.getConfigs().filter(c => c.enabled);
  if (!enabled.length){ toast(t('chat.noEnabled'), 'err', 3500); return; }
  const m = openModal(`
      <h3>${esc(t('chat.addTarget'))}</h3>
      <label class="fld">${esc(t('chat.chooseProvider'))}</label>
      <select id="tg-provider" class="select">
        ${enabled.map(c => `<option value="${esc(c.id)}">${esc(providerById(c.providerKey)?.name || c.label)}</option>`).join('')}
      </select>
      <label class="fld">${esc(t('chat.modelId'))} <span class="muted small">(${esc(t('chat.modelIdHint'))})</span></label>
      <input id="tg-model" class="input dir-auto" list="tg-model-list" dir="ltr"/>
      <datalist id="tg-model-list"></datalist>
      <button class="btn sm" id="tg-fetch" style="margin-top:.4rem">${esc(t('chat.loadModels'))}</button>
      <label class="fld">${esc(t('chat.fallbackModel'))} <span class="muted small">— ${esc(t('chat.fallbackHint'))}</span></label>
      <input id="tg-fallback" class="input dir-auto" dir="ltr"/>
      <div class="row end" style="margin-top:.8rem">
        <button class="btn ghost" data-close>${esc(t('common.cancel'))}</button>
        <button class="btn primary" id="tg-add">${esc(t('chat.add'))}</button>
      </div>
    `);
  m.querySelector('#tg-fetch').addEventListener('click', async () => {
    const cfg = gateway.getCfg(m.querySelector('#tg-provider').value);
    try {
      const models = await gateway.listModels(cfg);
      m.querySelector('#tg-model-list').innerHTML =
        models.slice(0, 300).map(id => `<option value="${esc(id)}"></option>`).join('');
      toast(models.length + ' models ✓');
    } catch (e){ toast(String(e?.message || e), 'err', 4000); }
  });
  m.querySelector('#tg-add').addEventListener('click', () => {
    const model = (m.querySelector('#tg-model').value || '').trim();
    if (!model){ toast(t('chat.modelId'), 'err'); return; }
    const ts = loadTargets();
    ts.push({
      id: uid(),
      cfgId: m.querySelector('#tg-provider').value,
      model,
      fallbackModel: (m.querySelector('#tg-fallback').value || '').trim()
    });
    saveTargets(ts);
    paintTargets(app);
    closeModal();
  });
}

/* ---- transcript ---------------------------------------------------------- */
function resultCard(turnIdx, r){
  const cls = ['result-card'];
  if (r.running && !r.err) cls.push('running');
  if (r.best) cls.push('best');
  return `
    <div class="${cls.join(' ')}" id="rc-${turnIdx}-${esc(r.key)}">
      <div class="result-head">
        <span class="title">${esc(r.label)}</span>
        ${r.err ? `<span class="badge fail">${esc(t('chat.streamFailed'))}</span>`
                : r.running ? `<span class="badge dim">${esc(t('chat.waiting'))}</span>`
                : r.best ? `<span class="badge ok">${esc(t('chat.best'))}</span>` : ''}
        <button class="btn sm ghost" data-best="${turnIdx}|${esc(r.key)}" title="${esc(t('chat.markBest'))}">✓</button>
      </div>
      <div class="result-body" id="rb-${turnIdx}-${esc(r.key)}" dir="auto">${r.err ? esc(r.err) : esc(r.text) || ''}${r.running && !r.text ? '<span class="cursor"></span>' : ''}</div>
      <div class="result-foot" id="rf-${turnIdx}-${esc(r.key)}">
        <span class="mono" dir="ltr">${esc(r.model)}</span>
        <span>${esc(t('chat.ttft'))}: <b id="ttft-${turnIdx}-${esc(r.key)}">${r.ttftMs ? fmtMs(r.ttftMs) : '—'}</b></span>
        <span>${esc(t('chat.total'))}: <b id="tot-${turnIdx}-${esc(r.key)}">${r.totalMs ? fmtMs(r.totalMs) : '—'}</b></span>
        <span>${esc(t('chat.estTokens'))}: <b id="tok-${turnIdx}-${esc(r.key)}">${r.text ? Math.ceil(r.text.length / 4) : '—'}</b></span>
        ${r.usedFallback ? '<span class="badge warn">' + esc(t('chat.retryingFallback')) + '</span>' : ''}
        ${r.usage ? `<span>${esc(t('chat.usage'))}: ${r.usage.prompt_tokens ?? '?'}+${r.usage.completion_tokens ?? '?'}</span>` : ''}
      </div>
    </div>`;
}
function paintTranscript(app){
  const el = app.querySelector('#chat-transcript');
  const session = activeSession();
  if (!session || !session.turns.length){ el.innerHTML = ''; return; }
  el.innerHTML = session.turns.map((turn, i) => `
    <div class="user-bubble" dir="auto">${esc(turn.q)}</div>
    <div class="results">${turn.results.map(r => resultCard(i, r)).join('')}</div>
  `).join('');
  el.querySelectorAll('[data-best]').forEach(b => b.addEventListener('click', () => markBest(app, b.dataset.best)));
}
function markBest(app, spec){
  const [ti, key] = spec.split('|');
  const session = activeSession();
  if (!session) return;
  const turn = session.turns[Number(ti)];
  if (!turn) return;
  turn.results.forEach(r => { r.best = (r.key === key && !r.err); });
  persist(session);
  paintTranscript(app);
}
function persist(session){
  const sessions = loadSessions();
  const i = sessions.findIndex(s => s.id === session.id);
  if (i >= 0) sessions[i] = session; else sessions.unshift(session);
  store.save('chat.sessions', sessions.slice(0, 100));
}

/* ---- streaming ------------------------------------------------------------ */
async function runTarget(session, turnIdx, target, messages, r){
  const cfg = gateway.getCfg(target.cfgId);
  const key = await gateway.getApiKey(cfg.id);
  const ctl = new AbortController();
  controllers[r.key] = ctl;
  const bodyEl = () => document.getElementById(`rb-${turnIdx}-${r.key}`);
  const setErr = msg => {
    r.err = msg; r.running = false;
    const el = document.getElementById(`rc-${turnIdx}-${r.key}`);
    if (el){
      el.classList.remove('running');
      const body = bodyEl();
      if (body) body.textContent = msg;
    }
  };
  const attempt = async (model, isFallback) => {
    r.usedFallback = isFallback;
    r.running = true; r.err = null;
    try {
      const out = await gateway.streamChat({
        cfg, apiKey: key, model, messages, signal: ctl.signal,
        onFirst: ms => {
          r.ttftMs = ms;
          const el = document.getElementById(`ttft-${turnIdx}-${r.key}`);
          if (el) el.textContent = fmtMs(ms);
        },
        onDelta: full => {
          r.text = full;
          const el = bodyEl();
          if (el){ el.textContent = full; el.scrollTop = el.scrollHeight; }
          const tk = document.getElementById(`tok-${turnIdx}-${r.key}`);
          if (tk) tk.textContent = String(Math.ceil(full.length / 4));
        }
      });
      r.text = out.text; r.ttftMs = out.ttftMs; r.totalMs = out.totalMs; r.usage = out.usage;
      r.running = false;
      const foot = document.getElementById(`tot-${turnIdx}-${r.key}`);
      if (foot) foot.textContent = fmtMs(out.totalMs);
      const card = document.getElementById(`rc-${turnIdx}-${r.key}`);
      if (card) card.classList.remove('running');
      const body = bodyEl();
      if (body) body.textContent = out.text;
    } catch (e){
      if (ctl.signal.aborted){ r.running = false; if (!r.text) setErr('aborted'); return false; }
      if (isFallback){ setErr(String(e?.message || e)); return false; }
      return String(e?.message || e); // signal for fallback retry
    }
    return true;
  };
  let ok = await attempt(target.model, false);
  if (ok !== true && target.fallbackModel && !ctl.signal.aborted){
    const card = document.getElementById(`rc-${turnIdx}-${r.key}`);
    if (card) card.classList.add('running');
    ok = await attempt(target.fallbackModel, true);
  }
  gateway.recordHealth(target.cfgId, ok === true, r.totalMs || 0);
  delete controllers[r.key];
}

async function send(app){
  const input = app.querySelector('#chat-input');
  const q = (input.value || '').trim();
  if (!q) return;
  const targets = loadTargets();
  if (!targets.length){ toast(t('chat.needModel'), 'err'); return; }

  let session = activeSession();
  if (!session){
    session = { id: uid(), title: q.slice(0, 48), createdAt: new Date().toISOString(), turns: [] };
    setActive(session.id);
  }
  const prevTurns = session.turns.slice();
  const turn = {
    q,
    at: new Date().toISOString(),
    results: targets.map(tg => {
      const cfg = gateway.getCfg(tg.cfgId);
      return {
        key: tg.id,
        label: (providerById(cfg?.providerKey || '')?.name || cfg?.label || tg.cfgId),
        model: tg.model, text: '', running: true, err: null, best: false
      };
    })
  };
  session.turns.push(turn);
  persist(session);
  paintTranscript(app);
  input.value = '';
  running = true;
  const sendBtn = app.querySelector('#chat-send');
  const stopBtn = app.querySelector('#chat-stop');
  sendBtn.disabled = true; stopBtn.disabled = false;

  // context: previous user questions + winning answers only
  const messages = [];
  for (const pt of prevTurns){
    messages.push({ role: 'user', content: pt.q });
    const w = pt.results.find(x => x.best && !x.err && x.text);
    if (w) messages.push({ role: 'assistant', content: w.text });
  }
  messages.push({ role: 'user', content: q });

  const turnIdx = session.turns.length - 1;
  await Promise.all(targets.map((tg, i) =>
    runTarget(session, turnIdx, tg, messages, turn.results[i])
      .catch(e => {
        const r = turn.results[i];
        r.running = false;
        r.err = String(e?.message || e);
      })));
  running = false;
  sendBtn.disabled = false; stopBtn.disabled = true;
  persist(session);
  paintHistory(app);
}

/* ---- history ---------------------------------------------------------------- */
function paintHistory(app){
  const el = app.querySelector('#history-list');
  if (!el) return;
  const sessions = loadSessions();
  if (!sessions.length){ el.innerHTML = `<div class="empty">${esc(t('chat.historyEmpty'))}</div>`; return; }
  el.innerHTML = sessions.map(s => `
    <div class="stat-row">
      <button class="link" data-open="${esc(s.id)}" style="flex:1;text-align:start;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.title || s.id)} · ${new Date(s.createdAt).toLocaleString()}</button>
      <button class="btn sm danger" data-del="${esc(s.id)}">✕</button>
    </div>`).join('');
  el.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => {
    setActive(b.dataset.open); renderChat(app);
  }));
  el.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
    confirmDlg(t('prompts.confirmDelete'), () => {
      store.save('chat.sessions', loadSessions().filter(s => s.id !== b.dataset.del));
      if (activeId() === b.dataset.del) setActive(null);
      paintHistory(app);
    }, t('common.delete'), t('common.cancel'));
  }));
}
