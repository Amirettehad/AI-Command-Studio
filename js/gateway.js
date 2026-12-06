/* gateway.js — Universal AI Gateway with Provider Adapter pattern.
   All providers are OpenAI-Compatible; adapters normalize headers + endpoints only.
   Streaming (SSE), connection testing, fallback chain, health monitoring.
   API keys are read from the encrypted vault per request and NEVER logged. */
import { PROVIDERS, providerById } from './data/models.js';
import { providerCfg, vault, recordHealth, settings } from './storage.js';
import { t } from './i18n.js';

const CACHE_TTL = 10 * 60 * 1000; // live model list cache 10 min

function headersFor(provider, key) {
  const h = { 'Content-Type': 'application/json' };
  if (key) h['Authorization'] = 'Bearer ' + key;
  if (provider.id === 'openrouter') {
    h['HTTP-Referer'] = location.origin + location.pathname;
    h['X-Title'] = 'AI Command Studio';
  }
  return h;
}

export function enabledProviders() {
  return PROVIDERS.filter((p) => providerCfg.get(p.id).enabled);
}

export function isReady(providerId) {
  const cfg = providerCfg.get(providerId);
  return !!(cfg.enabled && vault.has(providerId));
}

export function friendlyError(status) {
  if (status === 401 || status === 403) return t('gateway.401');
  if (status === 429) return t('gateway.429');
  return 'HTTP ' + status;
}

/* ---------- connection test + live model list ---------- */
export async function testConnection(providerId, { timeoutMs = 15000 } = {}) {
  const provider = providerById(providerId);
  if (!provider) return { ok: false, error: 'unknown provider' };
  const key = await vault.get(providerId);
  if (!key) return { ok: false, error: t('chat.noKey') };
  const started = performance.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(provider.baseUrl + provider.modelsPath, {
      headers: headersFor(provider, key),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    const latency = performance.now() - started;
    if (!res.ok) {
      recordHealth(providerId, false, latency, 'HTTP ' + res.status);
      return { ok: false, error: friendlyError(res.status) };
    }
    const json = await res.json();
    const ids = normalizeModelList(json);
    recordHealth(providerId, true, latency);
    return { ok: true, latency, models: ids };
  } catch (err) {
    clearTimeout(timer);
    const latency = performance.now() - started;
    const msg = err.name === 'AbortError' ? t('gateway.timeout') : t('gateway.network');
    recordHealth(providerId, false, latency, msg);
    return { ok: false, error: msg };
  }
}

function normalizeModelList(json) {
  const arr = (json && json.data) || (json && json.models) || [];
  return arr.map((m) => (typeof m === 'string' ? m : m.id)).filter(Boolean);
}

export async function fetchLiveModels(providerId, { force = false } = {}) {
  const cacheKey = 'liveModels:' + providerId;
  if (!force) {
    const cached = settings.get(cacheKey, null);
    if (cached && Date.now() - cached.at < CACHE_TTL) return cached.ids;
  }
  const res = await testConnection(providerId, { timeoutMs: 15000 });
  if (res.ok && Array.isArray(res.models)) {
    settings.set(cacheKey, { at: Date.now(), ids: res.models });
    return res.models;
  }
  throw new Error(res.error || 'fetch failed');
}

/* ---------- streaming chat completion (SSE). Measures TTFT + total time; returns {text, ttftMs, totalMs, usage}. */
export async function streamChat({ cfg, apiKey, model, messages, onDelta, onFirst, signal }){
  const t0 = performance.now();
  let ttft = null, full = '', usage = null;
  const res = await fetch(cfg.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
    method: 'POST',
    headers: buildHeaders(cfg, apiKey),
    body: JSON.stringify({ model, messages, stream: true }),
    signal
  });
  if (!res.ok){
    let detail = '';
    try {
      const j = await res.json();
      detail = j?.error?.message || JSON.stringify(j).slice(0, 200);
    } catch { detail = (await res.text().catch(() => '')).slice(0, 200); }
    throw new Error('HTTP ' + res.status + ' — ' + detail);
  }
  if (!res.body){
    const j = await res.json();
    full = j?.choices?.[0]?.message?.content || '';
    ttft = performance.now() - t0;
    onDelta?.(full, full); onFirst?.(ttft);
    return { text: full, ttftMs: ttft, totalMs: performance.now() - t0, usage: j?.usage || null };
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  while (true){
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop();
    for (const line of lines){
      const s = line.trim();
      if (!s.startsWith('data:')) continue;
      const payload = s.slice(5).trim();
      if (payload === '[DONE]') continue;
      let j; try { j = JSON.parse(payload); } catch { continue; }
      if (j?.usage) usage = j.usage;
      const d = j?.choices?.[0]?.delta?.content || j?.choices?.[0]?.text || '';
      if (d){
        if (ttft == null){ ttft = performance.now() - t0; onFirst?.(ttft); }
        full += d;
        onDelta?.(full, d);
      }
    }
  }
  return { text: full, ttftMs: ttft, totalMs: performance.now() - t0, usage };
}
