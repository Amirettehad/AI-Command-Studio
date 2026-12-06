import { kvGet, kvSet } from './idb';
import { setLang, getLang, type Lang } from './i18n';

export type ThemeMode = 'dark' | 'light' | 'system';

export interface AppSettings {
  lang: Lang;
  theme: ThemeMode;
  timeoutSec: number;
  streamDefault: boolean;
  fallbackEnabled: boolean;
  routerWeights: { quality: number; speed: number; cost: number };
  favoriteModels: string[];
  compareModels: string[];
}

export const DEFAULT_SETTINGS: AppSettings = {
  lang: 'fa',
  theme: 'dark',
  timeoutSec: 120,
  streamDefault: true,
  fallbackEnabled: true,
  routerWeights: { quality: 0.5, speed: 0.25, cost: 0.25 },
  favoriteModels: [],
  compareModels: []
};

let settings: AppSettings = { ...DEFAULT_SETTINGS };
const listeners = new Set<() => void>();

function applyTheme(mode: ThemeMode): void {
  const mq = window.matchMedia('(prefers-color-scheme: light)');
  const light = mode === 'light' || (mode === 'system' && mq.matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
}

export async function loadSettings(): Promise<AppSettings> {
  const stored = await kvGet<Partial<AppSettings>>('app-settings');
  settings = { ...DEFAULT_SETTINGS, ...(stored || {}) };
  setLang(settings.lang);
  applyTheme(settings.theme);
  const mq = window.matchMedia('(prefers-color-scheme: light)');
  mq.addEventListener('change', () => { if (settings.theme === 'system') applyTheme('system'); });
  return settings;
}

export function getSettings(): AppSettings {
  return settings;
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<void> {
  settings = { ...settings, ...patch };
  await kvSet('app-settings', settings);
  if (patch.lang) setLang(patch.lang);
  if (patch.theme) applyTheme(patch.theme);
  for (const fn of listeners) fn();
}

export function onSettingsChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function currentLangIs(lang: Lang): boolean { return getLang() === lang; }
