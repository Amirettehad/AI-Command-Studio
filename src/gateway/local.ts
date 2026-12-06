import type { ProviderAdapter, ProviderConfig, ModelInfo, ChatOptions, ChatResult, StreamCallbacks } from './types';
import { GatewayError } from './types';

/*
 * In-browser local execution. Two runtimes, both loaded lazily from CDN only
 * when the user actually starts a local model (keeps the PWA shell small):
 *
 *  - WebLLM  (@mlc-ai/web-llm): WebGPU inference, model weights cached in
 *    the browser; the model catalog is read live from the library's
 *    prebuiltAppConfig (never hardcoded here).
 *  - Transformers.js (@huggingface/transformers): WASM/WebGPU pipeline for
 *    small models; the user picks any text-generation repo id, suggested
 *    entries come from the onnx-community organization.
 */

const WEBLLM_CDN = 'https://esm.run/@mlc-ai/web-llm';
const TRANSFORMERS_CDN = 'https://esm.run/@huggingface/transformers';

export const LOCAL_WEBLLM_PROVIDER = 'local-webllm';
export const LOCAL_TRANSFORMERS_PROVIDER = 'local-transformers';

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyEngine = any;
type AnyModule = any;

let webllmMod: AnyModule | null = null;
let webllmEngine: AnyEngine | null = null;
let webllmLoadingModel: string | null = null;

export function webllmStatus(): { engineReady: boolean; activeModel: string | null } {
  return { engineReady: !!webllmEngine, activeModel: webllmEngine ? webllmLoadingModel : null };
}

export function stopLocalEngines(): void {
  try { webllmEngine?.interruptGenerate?.(); } catch { /* ignore */ }
  webllmEngine = null;
  webllmLoadingModel = null;
}

async function loadWebllm(onProgress?: (msg: string) => void): Promise<AnyModule> {
  if (webllmMod) return webllmMod;
  onProgress?.('Loading WebLLM runtime…');
  webllmMod = await import(/* @vite-ignore */ WEBLLM_CDN);
  return webllmMod;
}

export async function listWebllmModels(onProgress?: (msg: string) => void): Promise<ModelInfo[]> {
  const mod = await loadWebllm(onProgress);
  const list = mod.prebuiltAppConfig?.model_list;
  if (!Array.isArray(list)) throw new GatewayError('api', 'WebLLM prebuilt model list unavailable');
  const now = new Date().toISOString();
  return list
    .filter((m: AnyEngine) => m.model_id)
    .map((m: AnyEngine): ModelInfo => {
      const vram = m.vram_required_MB || (m.overrides?.vram_required_MB);
      const low = !!m.low_resource_required;
      return {
        id: `${LOCAL_WEBLLM_PROVIDER}::${m.model_id}`,
        providerId: LOCAL_WEBLLM_PROVIDER,
        modelId: m.model_id,
        displayName: m.model_id,
        kind: 'local',
        tier: 'free-nokey',
        contextLength: m.overrides?.context_window_size ?? m.context_window_size,
        pricing: { promptPer1M: 0, completionPer1M: 0 },
        capabilities: low ? ['chat', 'low-resource'] : ['chat'],
        free: true,
        lastChecked: now,
        source: 'local-runtime'
      };
    })
    .sort((a: ModelInfo, b: ModelInfo) => a.displayName.localeCompare(b.displayName));
}

export async function ensureWebllmEngine(
  modelId: string,
  onProgress?: (msg: string, pct?: number) => void,
  signal?: AbortSignal
): Promise<AnyEngine> {
  const mod = await loadWebllm(onProgress);
  if (webllmEngine && webllmLoadingModel === modelId) return webllmEngine;
  if (webllmEngine) { try { webllmEngine.unload?.(); } catch { /* ignore */ } webllmEngine = null; }
  webllmLoadingModel = modelId;
  const engine = await mod.CreateMLCEngine(modelId, {
    initProgressCallback: (report: AnyEngine) => {
      onProgress?.(report.text || '', report.progress);
    }
  });
  webllmEngine = engine;
  return engine;
}

export const webllmAdapter: ProviderAdapter = {
  async listModels(cfg, _key, signal) {
    if (signal?.aborted) throw new GatewayError('aborted', 'Aborted');
    return listWebllmModels();
  },
  async chat(cfg, _key, modelId, messages, opts: ChatOptions, cb: StreamCallbacks): Promise<ChatResult> {
    const started = performance.now();
    if (!('gpu' in navigator)) {
      throw new GatewayError('config', 'WebGPU is not available in this browser/device');
    }
    const engine = await ensureWebllmEngine(modelId, (msg) => cb.onDelta?.(msg));
    let ttft: number | undefined;
    let content = '';
    const chunks = await engine.chat.completions.create({
      messages,
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens,
      stream: true,
      stream_options: { include_usage: true }
    });
    let usage: AnyEngine | undefined;
    let finishReason: string | undefined;
    for await (const chunk of chunks) {
      if (opts.signal?.aborted) { engine.interruptGenerate?.(); break; }
      if (chunk.usage) usage = chunk.usage;
      const delta = chunk.choices?.[0]?.delta?.content;
      if (delta) {
        if (ttft === undefined) { ttft = performance.now() - started; cb.onFirstToken?.(ttft); }
        content += delta;
        cb.onDelta?.(delta);
      }
      const fr = chunk.choices?.[0]?.finish_reason;
      if (fr) finishReason = fr;
    }
    return {
      content,
      finishReason: finishReason,
      usage: usage ? {
        promptTokens: usage.prompt_tokens,
        completionTokens: usage.completion_tokens,
        totalTokens: usage.total_tokens
      } : undefined,
      costUsd: 0,
      ttftMs: ttft,
      totalMs: performance.now() - started
    };
  }
};

/* ---------- Transformers.js ---------- */

let tfMod: AnyModule | null = null;
const tfPipes = new Map<string, AnyEngine>();

export const SUGGESTED_TF_MODELS = [
  'onnx-community/Llama-3.2-1B-Instruct-q4f16',
  'onnx-community/Qwen2.5-0.5B-Instruct',
  'HuggingFaceTB/SmolLM2-360M-Instruct'
];

export async function listTransformersModels(): Promise<ModelInfo[]> {
  const now = new Date().toISOString();
  return SUGGESTED_TF_MODELS.map((repo) => ({
    id: `${LOCAL_TRANSFORMERS_PROVIDER}::${repo}`,
    providerId: LOCAL_TRANSFORMERS_PROVIDER,
    modelId: repo,
    displayName: repo.split('/').pop() || repo,
    kind: 'local' as const,
    tier: 'free-nokey' as const,
    pricing: { promptPer1M: 0, completionPer1M: 0 },
    capabilities: ['chat', 'wasm'],
    free: true,
    lastChecked: now,
    source: 'local-runtime' as const
  }));
}

export async function getPipeline(repo: string, onProgress?: (msg: string, pct?: number) => void): Promise<AnyEngine> {
  if (!tfMod) {
    onProgress?.('Loading Transformers.js runtime…');
    tfMod = await import(/* @vite-ignore */ TRANSFORMERS_CDN);
  }
  let pipe = tfPipes.get(repo);
  if (pipe) return pipe;
  pipe = await tfMod.pipeline('text-generation', repo, {
    progress_callback: (p: AnyEngine) => {
      if (p && typeof p.progress === 'number') onProgress?.(`Downloading ${p.file || repo}…`, p.progress);
    }
  });
  tfPipes.set(repo, pipe);
  return pipe;
}

export const transformersAdapter: ProviderAdapter = {
  async listModels() { return listTransformersModels(); },
  async chat(cfg, _key, repo, messages, opts, cb): Promise<ChatResult> {
    const started = performance.now();
    const mod = tfMod || await import(/* @vite-ignore */ TRANSFORMERS_CDN);
    const pipe = await getPipeline(repo, (msg) => cb.onDelta?.(msg));
    const sys = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
    const convo = messages.filter((m) => m.role !== 'system');
    let ttft: number | undefined;
    let content = '';
    const streamer = new mod.TextStreamer(pipe.tokenizer, {
      skip_prompt: true,
      callback_function: (text: string) => {
        if (!text) return;
        if (ttft === undefined) { ttft = performance.now() - started; cb.onFirstToken?.(ttft); }
        content += text;
        cb.onDelta?.(text);
      }
    });
    const promptText = convo.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n') + '\nAssistant:';
    const out = await pipe(sys ? `${sys}\n\n${promptText}` : promptText, {
      max_new_tokens: opts.maxTokens ?? 512,
      temperature: opts.temperature ?? 0.7,
      do_sample: true,
      streamer
    });
    let text = content;
    if (!text && Array.isArray(out) && out[0]?.generated_text) {
      const g = out[0].generated_text;
      text = typeof g === 'string' ? g.split('Assistant:').pop() || '' : (g[g.length - 1]?.content ?? '');
    }
    return {
      content: text,
      finishReason: 'stop',
      usage: undefined,
      costUsd: 0,
      ttftMs: ttft,
      totalMs: performance.now() - started
    };
  }
};
