import { t } from '../core/i18n';
import { dbAll, dbPut, dbDelete, dbClear, kvGet, kvSet, STORES } from '../core/idb';
import { escapeHtml, fmtDate, download } from '../core/util';
import { pageHead, toast, confirmDialog } from '../ui/components';
import { openSavedChat } from './chat.view';
import { getSettings, DEFAULT_SETTINGS } from '../core/settings';

interface ChatDoc {
  id: string; title: string; createdAt: string;
  models: string[];
  turns: { id: string; prompt: string; outputs: { modelRef: string; content: string; status: string }[] }[];
}

export async function renderHistory(el: HTMLElement): Promise<void> {
  const [chats, prompts, benchmarks, debates] = await Promise.all([
    dbAll<ChatDoc>('chats'), dbAll<{ id: string; title: string; updatedAt: string }>('prompts'),
    dbAll<{ id: string; prompt: string; createdAt: string }>('benchmarks'),
    dbAll<{ id: string; topic: string; createdAt: string }>('debates')
  ]);
  const byDate = <T extends { createdAt: string }>(a: T, b: T) => b.createdAt.localeCompare(a.createdAt);
  chats.sort(byDate); prompts.sort(byDate as never); benchmarks.sort(byDate as never); debates.sort(byDate as never);

  const [activeTab] = [location.hash.split('?')[1] || 'chats'];
  const tab = activeTab as 'chats' | 'prompts' | 'benchmarks' | 'debates';

  el.innerHTML = `
    ${pageHead('history.title', 'history.subtitle', `
      <button class="btn small secondary" id="h-export">${t('history.exportAll')}</button>
      <button class="btn small secondary" id="h-import">${t('history.importAll')}</button>
      <input type="file" id="h-file" accept="application/json" style="display:none"/>`)}
    <div class="pill-toggle" id="h-tabs" style="margin-bottom:12px">
      ${['chats', 'prompts', 'benchmarks', 'debates'].map((k) => `<button data-tab="${k}" class="${tab === k ? 'active' : ''}">${t('history.' + k)} (${({ chats, prompts, benchmarks, debates } as Record<string, unknown[]>)[k].length})</button>`).join('')}
    </div>
    <div id="h-list">${listFor(tab)}</div>
    <p class="muted">🔐 ${t('history.backupNote')}</p>`;

  function listFor(which: string): string {
    if (which === 'chats') return chats.map((c) => `
      <div class="list-item">
        <div class="li-main" data-open-chat="${c.id}" style="cursor:pointer">
          <div class="li-title">${escapeHtml(c.title)}</div>
          <div class="li-sub">${fmtDate(c.createdAt, document.documentElement.lang)} · ${c.models.map((m) => escapeHtml(m.split('::')[1] || m)).join(', ')}</div>
        </div>
        <button class="btn small danger" data-del-chat="${c.id}">${t('common.delete')}</button>
      </div>`).join('') || `<div class="empty">${t('common.empty')}</div>`;
    if (which === 'prompts') return prompts.map((p) => `
      <div class="list-item">
        <div class="li-main" data-goto="#/prompts" style="cursor:pointer">
          <div class="li-title">${escapeHtml(p.title)}</div>
          <div class="li-sub">${fmtDate(p.updatedAt, document.documentElement.lang)}</div>
        </div>
      </div>`).join('') || `<div class="empty">${t('common.empty')}</div>`;
    if (which === 'benchmarks') return benchmarks.map((b) => `
      <div class="list-item">
        <div class="li-main" data-goto="#/benchmark" style="cursor:pointer">
          <div class="li-title">${escapeHtml(b.prompt.slice(0, 80))}</div>
          <div class="li-sub">${fmtDate(b.createdAt, document.documentElement.lang)}</div>
        </div>
      </div>`).join('') || `<div class="empty">${t('common.empty')}</div>`;
    return debates.map((d) => `
      <div class="list-item">
        <div class="li-main" data-goto="#/debate" style="cursor:pointer">
          <div class="li-title">${escapeHtml(d.topic.slice(0, 80))}</div>
          <div class="li-sub">${fmtDate(d.createdAt, document.documentElement.lang)}</div>
        </div>
      </div>`).join('') || `<div class="empty">${t('common.empty')}</div>`;
  }

  el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    location.hash = '#/history?' + (b as HTMLElement).dataset.tab;
  }));
  el.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => {
    location.hash = (b as HTMLElement).dataset.goto!;
  }));
  el.querySelectorAll('[data-open-chat]').forEach((b) => b.addEventListener('click', () => {
    sessionStorage.setItem('open-chat-id', (b as HTMLElement).dataset.openChat!);
    location.hash = '#/chat';
  }));
  el.querySelectorAll('[data-del-chat]').forEach((b) => b.addEventListener('click', async () => {
    if (await confirmDialog(t('history.deleteConfirm'))) {
      await dbDelete('chats', (b as HTMLElement).dataset.delChat!);
      toast(t('toast.deleted'), 'ok');
      void renderHistory(el);
    }
  }));

  el.querySelector('#h-export')?.addEventListener('click', async () => {
    const backup: Record<string, unknown> = { app: 'ai-command-studio', version: 1, exportedAt: new Date().toISOString() };
    for (const store of ['chats', 'prompts', 'benchmarks', 'debates', 'usage', 'kv']) {
      if (store === 'kv') {
        backup['settings'] = await kvGet('app-settings');
        backup['provider-configs'] = await kvGet('provider-configs');
        backup['fetch-meta'] = await kvGet('fetch-meta');
      } else {
        backup[store] = await dbAll(store as never);
      }
    }
    download(`ai-command-studio-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(backup, null, 2));
  });

  el.querySelector('#h-import')?.addEventListener('click', () => (el.querySelector('#h-file') as HTMLInputElement).click());
  el.querySelector('#h-file')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text()) as Record<string, unknown>;
      if (data.app !== 'ai-command-studio') throw new Error('bad file');
      for (const store of ['chats', 'prompts', 'benchmarks', 'debates', 'usage']) {
        const rows = data[store] as ({ id: string } & Record<string, unknown>)[] | undefined;
        if (Array.isArray(rows)) {
          await dbClear(store as never);
          for (const row of rows) await dbPut(store as never, row);
        }
      }
      if (data.settings) await kvSet('app-settings', { ...DEFAULT_SETTINGS, ...(data.settings as object) });
      if (data['provider-configs']) await kvSet('provider-configs', data['provider-configs']);
      toast(t('history.imported'), 'ok');
      location.reload();
    } catch {
      toast(t('history.importError'), 'err');
    }
  });
}

export { getSettings, STORES };
