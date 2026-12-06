import type {
  ProviderAdapter, ProviderConfig, ModelInfo, ChatMessage, ChatOptions,
  ChatResult, StreamCallbacks, TokenUsage
} from './types';
import { GatewayError } from './types';

/*
 * One OpenAI-compatible adapter covers every preset that speaks the OpenAI
 * REST dialect (OpenRouter, Groq, Cerebras, Together, Fireworks, SiliconFlow,
 * Novita, Mistral, Gemini OpenAI-compat, HF Router, Ollama, LM Studio and any
 * custom endpoint). New providers need no core change: add a preset.
 */

export function buildRequestUrl(cfg: ProviderConfig, path: string): string {
  const target = cfg.baseUrl.replace(/\/+$/, '') + path;
  const proxy = (cfg.corsProxy || '').trim();
  if (!proxy) return target;
  if (proxy.includes('{url}')) return proxy.replace('{url}', encodeURIComponent(target));
  if (proxy.endsWith('=')) return proxy + encodeURIComponent(target);
  return proxy.replace(/\/+$/, '') + '/' + target;
}

function authHeaders(apiKey: string | null): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) h['Authorization'] = `Bearer ${apiKey}`;
  return h;
}

function mapHttpStatus(status: number, bodyText: string): GatewayError {
  if (status === 401 || status === 403) return new GatewayError('auth', bodyText.slice(0, 300) || 'Unauthorized', status);
  if (status === 429) return new GatewayError('rate-limit', bodyText.slice(0, 300) || 'Rate limited', status);
  return new GatewayError('api', bodyText.slice(0, 300) || `HTTP ${status}`, status);
}

function mapNetworkError(e: unknown): GatewayError {
  if (e instanceof GatewayError) return e;
  if (e instanceof DOMException && e.name === 'AbortError') return new GatewayError('aborted', 'Aborted');
  const msg = e instanceof Error ? e.message : String(e);
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
    return new GatewayError('cors', msg); // browser fetch TypeError is CORS or offline
  }
  return new GatewayError('network', msg);
}

interface RawModel {
  id?: string;
  name?: string;
  context_length?: number;
  context_window?: number;
  pricing?: { prompt?: string | number; completion?: string | number };
  owned_by?: string;
  capabilities?: Record<string, unknown>;
}

function parsePricing(raw: RawModel): ModelInfo['pricing'] | undefined {
  const p = raw.pricing;
  if (!p) return undefined;
  const prompt = typeof p.prompt === 'string' ? parseFloat(p.prompt) : p.prompt;
  const completion = typeof p.completion === 'string' ? parseFloat(p.completion) : p.completion;
  if (!isFinite(prompt as number) && !isFinite(completion as number)) return undefined;
  const toPerM = (v?: number) => (isFinite(v as number) ? (v as number) * 1_000_000 : undefined);
  return { promptPer1M: toPerM(prompt), completionPer1M: toPerM(completion) };
}

export const openAICompatibleAdapter: ProviderAdapter = {
  async listModels(cfg, apiKey, signal): Promise<ModelInfo[]> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    const onOuterAbort = () => controller.abort();
    signal?.addEventListener('abort', onOuterAbort, { once: true });
    try {
      const res = await fetch(buildRequestUrl(cfg, '/models'), {
        headers: authHeaders(apiKey),
        signal: controller.signal
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw mapHttpStatus(res.status, body);
      }
      const json = await res.json();
      const arr: RawModel[] = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
      const now = new Date().toISOString();
      return arr
        .filter((m) => !!m.id)
        .map((m) => {
          const pricing = parsePricing(m);
          const free = (m.id || '').endsWith(':free') || (pricing ? (pricing.promptPer1M ?? 1) === 0 && (pricing.completionPer1M ?? 1) === 0 : false);
          const caps = ['chat'];
          const c = m.capabilities || {};
          if ((c as Record<string, boolean>).tools || /tool/i.test(JSON.stringify(c))) caps.push('tools');
          return {
            id: `${cfg.id}::${m.id}`,
            providerId: cfg.id,
            modelId: m.id!,
            displayName: m.name || m.id!,
            kind: 'cloud' as const,
            tier: free ? 'free-key' as const : 'paid' as const,
            contextLength: m.context_length ?? m.context_window,
            pricing,
            capabilities: caps,
            free,
            lastChecked: now,
            source: 'live' as const
          };
        });
    } catch (e) {
      throw mapNetworkError(e);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onOuterAbort);
    }
  },

  async chat(cfg, apiKey, modelId, messages, opts, cb): Promise<ChatResult> {
    const started = performance.now();
    const controller = new AbortController();
    const timeoutMs = opts.timeoutMs ?? 120_000;
    const timer = setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), timeoutMs);
    const onOuterAbort = () => controller.abort();
    opts.signal?.addEventListener('abort', onOuterAbort, { once: true });
    const stream = opts.stream !== false;
    let ttft: number | undefined;
    try {
      const res = await fetch(buildRequestUrl(cfg, '/chat/completions'), {
        method: 'POST',
        headers: authHeaders(apiKey),
        signal: controller.signal,
        body: JSON.stringify({
          model: modelId,
          messages,
          temperature: opts.temperature ?? 0.7,
          max_tokens: opts.maxTokens,
          stream
        })
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw mapHttpStatus(res.status, body);
      }

      if (!stream || !res.body) {
        const json = await res.json();
        const choice = json?.choices?.[0];
        const content: string = choice?.message?.content ?? '';
        ttft = performance.now() - started;
        cb.onFirstToken?.(ttft);
        cb.onDelta?.(content);
        return finish(content, json?.usage, choice?.finish_reason, ttft, started);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let content = '';
      let usage: TokenUsage | undefined;
      let finishReason: string | undefined;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === '[DONE]') continue;
          let ev: Record<string, unknown>;
          try { ev = JSON.parse(payload); } catch { continue; }
          if (ev.usage && typeof ev.usage === 'object') usage = ev.usage as TokenUsage;
          const choice = (ev.choices as Array<Record<string, unknown>> | undefined)?.[0];
          if (!choice) continue;
          if (typeof choice.finish_reason === 'string' && choice.finish_reason) finishReason = choice.finish_reason as string;
          const delta = choice.delta as Record<string, unknown> | undefined;
          const piece = typeof delta?.content === 'string' ? delta.content : '';
          if (piece) {
            if (ttft === undefined) {
              ttft = performance.now() - started;
              cb.onFirstToken?.(ttft);
            }
            content += piece;
            cb.onDelta?.(piece);
          }
        }
      }
      return finish(content, usage, finishReason, ttft, started);
    } catch (e) {
      throw mapNetworkError(e);
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', onOuterAbort);
    }

    function finish(contentOut: string, usageIn: TokenUsage | undefined, fr: string | undefined, ttftIn: number | undefined, startedAt: number): ChatResult {
      return {
        content: contentOut,
        finishReason: fr,
        usage: usageIn,
        costUsd: null, // resolved by gateway with pricing info
        ttftMs: ttftIn,
        totalMs: performance.now() - startedAt
      };
    }
  }
};
