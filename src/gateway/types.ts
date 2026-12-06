/* Core gateway types shared by every provider adapter. */

export type ProviderKind = 'cloud' | 'local';

export type Tier = 'free-key' | 'paid' | 'free-nokey';

export interface ProviderPreset {
  id: string;
  name: string;
  kind: ProviderKind;
  tier: Tier;
  baseUrl: string;
  docsUrl: string;
  signupUrl?: string;
  freeTierNote?: string;
  freeTierNoteFa?: string;
  limitsNote?: string;
  limitsNoteFa?: string;
  supportsCors?: boolean;         // known to accept direct browser calls
  modelsEndpoint: string;         // OpenAI-compatible /models path
  needsKey: boolean;
  keyUrl?: string;
}

export interface ProviderConfig {
  id: string;
  presetId: string;              // preset id or 'custom'
  name: string;
  baseUrl: string;
  corsProxy?: string;
  enabled: boolean;
  priority: number;              // lower = preferred
  createdAt: string;
}

export interface PricingInfo {
  promptPer1M?: number;          // USD per 1M prompt tokens
  completionPer1M?: number;      // USD per 1M completion tokens
}

export interface ModelInfo {
  id: string;                    // unique: providerId::modelId (or local id)
  providerId: string;
  modelId: string;               // provider-native id
  displayName: string;
  kind: ProviderKind;
  tier: Tier;
  contextLength?: number;
  pricing?: PricingInfo;
  capabilities: string[];        // e.g. ['chat','tools','vision','reasoning']
  free?: boolean;
  lastChecked: string;           // ISO date of last live verification
  source: 'live' | 'local-runtime';
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface TokenUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface ChatResult {
  content: string;
  finishReason?: string;
  usage?: TokenUsage;
  costUsd?: number | null;       // null = unknown pricing; 0 = free tier
  ttftMs?: number;
  totalMs: number;
  fallbackFrom?: string;
}

export interface StreamCallbacks {
  onDelta?: (text: string) => void;
  onFirstToken?: (ttftMs: number) => void;
}

export interface ProviderAdapter {
  listModels(cfg: ProviderConfig, apiKey: string | null, signal?: AbortSignal): Promise<ModelInfo[]>;
  chat(
    cfg: ProviderConfig,
    apiKey: string | null,
    modelId: string,
    messages: ChatMessage[],
    opts: ChatOptions,
    cb: StreamCallbacks
  ): Promise<ChatResult>;
}

export class GatewayError extends Error {
  kind: 'auth' | 'rate-limit' | 'cors' | 'network' | 'timeout' | 'api' | 'aborted' | 'config';
  status?: number;
  constructor(kind: GatewayError['kind'], message: string, status?: number) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}
