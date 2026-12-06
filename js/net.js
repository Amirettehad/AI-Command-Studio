/* net.js — shared low-level fetch helper (timeout + typed errors), environment-safe */
export class NetError extends Error {
  constructor(kind, status, message) {
    super(message);
    this.kind = kind;
    this.status = status || 0;
  }
}

export function describeNetError(e) {
  if (e instanceof NetError) return e;
  if (e && e.name === 'AbortError') return new NetError('abort', 0, 'Aborted');
  if (e && (e.name === 'TimeoutError' || e.message === 'timeout')) return new NetError('timeout', 0, 'Request timed out');
  if (e instanceof TypeError) return new NetError('cors', 0, 'Network/CORS error');
  return new NetError('network', 0, (e && e.message) || 'Network error');
}

export async function fetchJSONSafe(url, { timeout = 20000, headers = {}, signal = null } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException('timeout', 'TimeoutError')), timeout);
  const onAbort = () => ctrl.abort(signal.reason || 'abort');
  if (signal) {
    if (signal.aborted) ctrl.abort(signal.reason || 'abort');
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    if (!res.ok) {
      const txt = (await res.text().catch(() => '')).slice(0, 300);
      throw new NetError('http', res.status, `HTTP ${res.status}: ${txt}`);
    }
    return await res.json();
  } catch (e) {
    throw describeNetError(e);
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}
