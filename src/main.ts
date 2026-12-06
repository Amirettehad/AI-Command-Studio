import './ui/styles.css';
import { initVault } from './core/vault';
import { loadSettings } from './core/settings';
import { loadProviderConfigs, ensureLocalProviders } from './gateway/gateway';
import { renderShell, setActiveNav } from './ui/layout';
import { t } from './core/i18n';
import { toast } from './ui/components';

import { renderDiscover } from './features/discover.view';
import { renderProviders } from './features/providers.view';
import { renderHub } from './features/hub.view';
import { renderChat } from './features/chat.view';
import { renderPrompts } from './features/prompts.view';
import { renderOptimizer } from './features/optimizer.view';
import { renderBenchmark } from './features/benchmark.view';
import { renderDebate } from './features/debate.view';
import { renderRouter } from './features/router.view';
import { renderMonitor } from './features/monitor.view';
import { renderUsage } from './features/usage.view';
import { renderHistory } from './features/history.view';
import { renderSettings } from './features/settings.view';

const ROUTES: Record<string, (el: HTMLElement) => void | Promise<void>> = {
  discover: renderDiscover,
  providers: renderProviders,
  hub: renderHub,
  chat: renderChat,
  prompts: renderPrompts,
  optimizer: renderOptimizer,
  benchmark: renderBenchmark,
  debate: renderDebate,
  router: renderRouter,
  monitor: renderMonitor,
  usage: renderUsage,
  history: renderHistory,
  settings: renderSettings
};

async function bootstrap(): Promise<void> {
  const root = document.getElementById('app') as HTMLElement;
  await Promise.all([initVault(), loadSettings()]);
  await loadProviderConfigs();
  await ensureLocalProviders();

  renderShell(root);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* offline not critical */ });
  }

  function navigate(): void {
    const view = document.getElementById('view') as HTMLElement;
    const route = (location.hash.replace(/^#\//, '') || 'discover').split('?')[0];
    const renderer = ROUTES[route] || ROUTES['discover'];
    setActiveNav(route);
    view.innerHTML = `<div class="empty">${t('common.loading')}</div>`;
    try {
      const r = renderer(view);
      if (r instanceof Promise) r.catch((e) => {
        console.error(e);
        view.innerHTML = `<div class="empty">${t('toast.error')}: ${String(e && (e as Error).message || e)}</div>`;
      });
    } catch (e) {
      console.error(e);
      toast(t('toast.error'), 'err');
    }
    window.scrollTo({ top: 0 });
  }

  window.addEventListener('hashchange', navigate);
  navigate();
}

void bootstrap();
