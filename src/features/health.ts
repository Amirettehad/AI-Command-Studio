/* Provider Health Monitor: real probes against each configured provider,
 * status history persisted in IndexedDB. */

import { dbAll, dbPut, dbDelete } from '../core/idb';
import { getConfigs, adapterFor, hasProviderKey, presetFor } from '../gateway/gateway';
import { GatewayError } from '../gateway/types';
import { nowISO, uid } from '../core/util';
import { bus } from '../core/bus';

export type HealthState = 'healthy' | 'degraded' | 'down' | 'unknown';

export interface HealthRecord {
  id: string;              // providerId
  state: HealthState;
  latencyMs: number | null;
  modelsFound: number | null;
  errorKind?: string;
  checkedAt: string;
}

export interface HealthHistoryEntry {
  id: string;
  providerId: string;
  state: HealthState;
  latencyMs: number | null;
  checkedAt: string;
}

const AUTO_INTERVAL_MS = 5 * 60 * 1000;
let autoTimer: ReturnType<typeof setInterval> | null = null;

export async function getHealth(): Promise<HealthRecord[]> {
  const rows = await dbAll<HealthRecord>('health');
  return rows.filter((r) => !r.id.startsWith('h_'));
}

export async function getHealthHistory(limit = 100): Promise<HealthHistoryEntry[]> {
  const rows = await dbAll<HealthHistoryEntry>('health');
  return rows
    .filter((r) => r.id.startsWith('h_') && r.checkedAt)
    .sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))
    .slice(0, limit);
}

export async function checkProvider(providerId: string): Promise<HealthRecord> {
  const cfg = getConfigs().find((c) => c.id === providerId);
  if (!cfg) throw new Error('Provider not found');
  const preset = presetFor(cfg);
  const rec: HealthRecord = {
    id: providerId,
    state: 'unknown',
    latencyMs: null,
    modelsFound: null,
    checkedAt: nowISO()
  };
  if (preset?.needsKey && !(await hasProviderKey(providerId))) {
    rec.state = 'down';
    rec.errorKind = 'auth';
  } else {
    const started = performance.now();
    try {
      const models = await adapterFor(cfg).listModels(cfg, null);
      const latency = performance.now() - started;
      rec.latencyMs = Math.round(latency);
      rec.modelsFound = models.length;
      rec.state = latency > 5000 ? 'degraded' : 'healthy';
    } catch (e) {
      rec.state = 'down';
      rec.errorKind = e instanceof GatewayError ? e.kind : 'api';
    }
  }
  await dbPut('health', rec as unknown as { id: string } & Record<string, unknown>);
  await appendHistory(rec);
  bus.emit('health-updated', rec);
  return rec;
}

async function appendHistory(rec: HealthRecord): Promise<void> {
  const entry: HealthHistoryEntry = {
    id: uid('h'),
    providerId: rec.id,
    state: rec.state,
    latencyMs: rec.latencyMs,
    checkedAt: rec.checkedAt
  };
  await dbPut('health', entry as unknown as { id: string } & Record<string, unknown>);
}

export async function checkAllProviders(): Promise<HealthRecord[]> {
  const ids = getConfigs().filter((c) => c.enabled || c.presetId.startsWith('custom')).map((c) => c.id);
  const results: HealthRecord[] = [];
  for (const id of ids) {
    try { results.push(await checkProvider(id)); } catch { /* skip */ }
  }
  return results;
}

export function startAutoMonitor(): void {
  if (autoTimer) return;
  autoTimer = setInterval(() => { void checkAllProviders(); }, AUTO_INTERVAL_MS);
}

export function stopAutoMonitor(): void {
  if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
}

export async function clearHealthHistory(): Promise<void> {
  const rows = await dbAll<HealthHistoryEntry>('health');
  for (const r of rows.filter((x) => x.id.startsWith('h_'))) await dbDelete('health', r.id);
}
