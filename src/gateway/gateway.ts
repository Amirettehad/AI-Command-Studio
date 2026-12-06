import { dbPut, dbGet, dbAll, dbDelete, dbClear, kvGet, kvSet } from '../core/idb';
import { vaultGet, vaultSet, vaultDelete } from '../core/vault';
import { getSettings } from '../core/settings';
import { nowISO, uid } from '../core/util';
import { PRESETS, presetById } from './presets';
import { openAICompatibleAdapter } from './openai';
import {
  webllmAdapter, transformersAdapter,
  LOCAL_WEBLLM_PROVIDER, LOCAL_TRANSFORMERS_PROVIDER
} from './local';
import type {
  ProviderConfig, ProviderAdapter, ModelInfo, ChatMessage, ChatOptions,
  ChatResult, StreamCallbacks, ProviderPreset
} from './types';
import { GatewayError } from './types';

/*
 * Universal AI Gateway.
 * Adapter registry: one entry per dialect. OpenAI-compatible presets all
 * share openAICompatibleAdapter; adding a provider with a new protocol means
 * registering one new adapter here and nothing else.
 */

const ADAPTERS: Record<string, ProviderAdapter> = {
  'openai-compatible': openAICompatibleAdapter,
  [LOCAL_WEBLLM_PROVIDER]: webllmAdapter,
  [LOCAL_TRANSFORMERS_PROVIDER]: transformersAdapter
};

const CONFIG_KEY = 'provider-configs';

let configs: ProviderConfig[] = [];

export async function loadProviderConfigs(): Promise<ProviderConfig[]> {
  const stored = await kvGet<ProviderConfig[]>(CONFIG_KEY);
  configs = Array.isArray(stored) ? stored : [];
  return configs;
}

async function saveConfigs(): Promise<void> {
  await kvSet(CONFIG_KEY, configs);
}

export function getConfigs(): ProviderConfig[] {
  return configs;
}

export function getConfig(id: string): ProviderConfig | undefined {
  return configs.find((c) => c.id === id);
}

export async function addPresetProvider(presetId: string): Promise<ProviderConfig> {
  const preset = presetById(presetId);
  if (!preset) throw new Error('Unknown preset');
  const existing = configs.find((c) => c.presetId === presetId);
  if (existing) return existing;
  const cfg: ProviderConfig = {
    id: presetId,
    presetId,
    name: preset.name,
    baseUrl: preset.baseUrl,
    enabled: false,
    priority: configs.length + 1,
    createdAt: nowISO()
  };
  configs.push(cfg);
  await saveConfigs();
  return cfg;
}

export async function addCustomProvider(name: string, baseUrl: string): Promise<ProviderConfig> {
  const cfg: ProviderConfig = {
    id: `custom-${uid()}`,
    presetId: 'custom',
    name,
    baseUrl,
    enabled: true,
    priority: configs.length + 1,
    createdAt: nowISO()
  };
  configs.push(cfg);
  await saveConfigs();
  return cfg;
}

export async function updateProvider(id: string, patch: Partial<ProviderConfig>): Promise<void> {
  const idx = configs.findIndex((c) => c.id === id);
  if (idx >= 0) {
    configs[idx] = { ...configs[idx], ...patch, id };
    await saveConfigs();
  }
}

export async function removeProvider(id: string): Promise<void> {
  configs = configs.filter((c) => c.id !== id);
  await saveConfigs();
  await vaultDelete(`key:${id}`);
  await dbDelete('discovered', `models:${id}`);
}

export async function setProviderKey(providerId: string, key: string): Promise<void> {
  await vaultSet(`key:${providerId}`, key);
}

export async function hasProviderKey(providerId: string): Promise<boolean> {
  return (await vaultGet(`key:${providerId}`)) !== null;
}

async function getKey(providerId: string): Promise<string | null> {
  return vaultGet(`key:${providerId}`);
}

export function adapterFor(cfg: ProviderConfig): ProviderAdapter {
  if (cfg.presetId === LOCAL_WEBLLM_PROVIDER) return webllmAdapter;
  if (cfg.presetId === LOCAL_TRANSFORMERS_PROVIDER) return transformersAdapter;
  return openAICompatibleAdapter;
}

export function presetFor(cfg: ProviderConfig): ProviderPreset | undefined {
  return presetById(cfg.presetId);
}

/* ---------- model discovery cache ('discovered' store) ---------- */

export async function refreshProviderModels(providerId: string, signal?: AbortSignal): Promise<ModelInfo[]> {
  const cfg = getConfig(providerId);
  if (!cfg) throw new GatewayError('config', 'Provider not configured');
  const adapter = adapterFor(cfg);
  const key = await getKey(providerId);
  const models = await adapter.listModels(cfg, key, signal);
  await dbPut('discovered', { id: `models:${providerId}`, models, fetchedAt: nowISO() });
  return models;
}

export async function cachedProviderModels(providerId: string): Promise<{ models: ModelInfo[]; fetchedAt?: string } | null> {
  const row = await dbGet<{ id: string; models: ModelInfo[]; fetchedAt: string }>('discovered', `models:${providerId}`);
  if (!row) return null;
  return { models: row.models, fetchedAt: row.fetchedAt };
}

export async function allCachedModels(): Promise<ModelInfo[]> {
  const rows = await dbAll<{ id: string; models: ModelInfo[] }>('discovered');
  return rows.flatMap((r) => r.models || []);
}

/* ---------- local provider virtual configs ---------- */

export const LOCAL_PROVIDER_IDS = [LOCAL_WEBLLM_PROVIDER, LOCAL_TRANSFORMERS_PROVIDER];

export async function ensureLocalProviders(): Promise<void> {
  for (const id of LOCAL_PROVIDER_IDS) {
    if (!configs.find((c) => c.id === id)) {
      const preset = presetById(id);
      configs.push({
        id,
        presetId: id,
        name: preset?.name || id,
        baseUrl: preset?.baseUrl || '',
        enabled: true,
        priority: 99,
        createdAt: nowISO()
      });
    }
  }
  await saveConfigs();
}

/* ---------- unified chat with fallback + usage accounting ---------- */

export interface ChatRequest {
  modelRef: string;                       // 'providerId::modelId'
  messages: ChatMessage[];
  opts?: ChatOptions;
  cb?: StreamCallbacks;
  allowFallback?: boolean;
}

function splitRef(modelRef: string): { providerId: string; modelId: string } {
  const i = modelRef.indexOf('::');
  if (i < 0) throw new GatewayError('config', `Invalid model ref: ${modelRef}`);
  return { providerId: modelRef.slice(0, i), modelId: modelRef.slice(i + 2) };
}

export function resolveCost(model: ModelInfo | undefined, usage: { promptTokens?: number; completionTokens?: number } | undefined): number | null {
  if (!model) return null;
  if (model.kind === 'local' || model.free) return 0;
  const p = model.pricing;
  if (!p || (p.promptPer1M === undefined && p.completionPer1M === undefined)) return null;
  let cost = 0;
  if (usage?.promptTokens !== undefined && p.promptPer1M !== undefined) cost += (usage.promptTokens / 1e6) * p.promptPer1M;
  if (usage?.completionTokens !== undefined && p.completionPer1M !== undefined) cost += (usage.completionTokens / 1e6) * p.completionPer1M;
  return cost;
}

async function modelFor(providerId: string, modelId: string): Promise<ModelInfo | undefined> {
  const cached = await cachedProviderModels(providerId);
  return cached?.models.find((m) => m.modelId === modelId);
}

export async function chat(req: ChatRequest): Promise<ChatResult> {
  const { providerId, modelId } = splitRef(req.modelRef);
  const cfg = getConfig(providerId);
  if (!cfg) throw new GatewayError('config', 'Provider not configured');
  const settings = getSettings();
  const timeoutMs = req.opts?.timeoutMs ?? settings.timeoutSec * 1000;

  const attempt = async (cfgId: string, mid: string, fallbackFrom?: string): Promise<ChatResult> => {
    const c = getConfig(cfgId)!;
    const key = await getKey(cfgId);
    const preset = presetFor(c);
    if (preset?.needsKey && !key && c.presetId !== 'custom') {
      throw new GatewayError('auth', 'API key missing');
    }
    const adapter = adapterFor(c);
    const model = await modelFor(cfgId, mid);
    const result = await adapter.chat(c, key, mid, req.messages, { ...req.opts, timeoutMs }, req.cb || {});
    const cost = resolveCost(model, result.usage);
    const out: ChatResult = { ...result, costUsd: cost === null ? null : cost, fallbackFrom };
    await recordUsage(c, mid, out, model);
    return out;
  };

  try {
    if (!cfg.enabled && !LOCAL_PROVIDER_IDS.includes(cfg.id)) {
      throw new GatewayError('config', 'Provider disabled');
    }
    return await attempt(providerId, modelId);
  } catch (primaryErr) {
    const ge = primaryErr instanceof GatewayError ? primaryErr : new GatewayError('api', String(primaryErr));
    if (ge.kind === 'aborted') throw ge;
    if (req.allowFallback === false || !settings.fallbackEnabled) throw ge;

    const candidates = configs
      .filter((c) => c.enabled && c.id !== providerId && adapterFor(c) !== undefined)
      .sort((a, b) => a.priority - b.priority);
    for (const cand of candidates) {
      const cached = await cachedProviderModels(cand.id);
      if (!cached || cached.models.length === 0) continue;
      const pick = cached.models.find((m) => m.modelId === modelId && m.free)
        || cached.models.find((m) => m.free)
        || cached.models[0];
      if (!pick) continue;
      try {
        return await attempt(cand.id, pick.modelId, `${providerId}::${modelId}`);
      } catch { continue; }
    }
    throw ge;
  }
}

/* ---------- usage records ---------- */

export interface UsageRecord {
  id: string;
  ts: string;
  providerId: string;
  providerName: string;
  modelId: string;
  promptTokens?: number;
  completionTokens?: number;
  costUsd: number | null;
  latencyMs: number;
  ok: boolean;
}

export async function recordUsage(cfg: ProviderConfig, modelId: string, result: ChatResult, model?: ModelInfo): Promise<void> {
  const rec: UsageRecord = {
    id: uid('u'),
    ts: nowISO(),
    providerId: cfg.id,
    providerName: cfg.name,
    modelId,
    promptTokens: result.usage?.promptTokens,
    completionTokens: result.usage?.completionTokens,
    costUsd: result.costUsd ?? (model ? resolveCost(model, result.usage) : null),
    latencyMs: Math.round(result.totalMs),
    ok: true
  };
  await dbPut('usage', rec as unknown as { id: string } & Record<string, unknown>);
}

export async function getUsage(): Promise<UsageRecord[]> {
  const rows = await dbAll<UsageRecord>('usage');
  return rows.sort((a, b) => b.ts.localeCompare(a.ts));
}

export async function clearUsage(): Promise<void> {
  await dbClear('usage');
}
