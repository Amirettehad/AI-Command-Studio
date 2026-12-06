import { t } from '../core/i18n';
import { dbAll, dbPut, dbDelete } from '../core/idb';
import { escapeHtml, nowISO, uid, fmtDate, download } from '../core/util';
import { pageHead, toast, confirmDialog, openModal } from '../ui/components';

export interface PromptVersion {
  body: string;
  savedAt: string;
}

export interface PromptDoc {
  id: string;
  title: string;
  body: string;
  category: string;
  tags: string[];
  versions: PromptVersion[];
  createdAt: string;
  updatedAt: string;
}

export async function getAllPrompts(): Promise<PromptDoc[]> {
  const rows = await dbAll<PromptDoc>('prompts');
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function savePromptDoc(doc: PromptDoc): Promise<void> {
  await dbPut('prompts', doc as unknown as { id: string } & Record<string, unknown>);
}

export function extractVariables(body: string): string[] {
  const found = new Set<string>();
  for (const m of body.matchAll(/\{\{\s*([\w-]+)\s*\}\}/g)) found.add(m[1]);
  return [...found];
}

export async function renderPrompts(el: HTMLElement): Promise<void> {
  let prompts = await getAllPrompts();
  let query = '';

  function draw(): void {
    const list = prompts.filter((p) =>
      !query || (p.title + ' ' + p.body + ' ' + p.tags.join(' ')).toLowerCase().includes(query)
    );
    el.innerHTML = `
      ${pageHead('prompts.title', 'prompts.subtitle', `<button class="btn small" id="new-prompt">+ ${t('prompts.new')}</button>`)}
      <div class="field"><input id="p-q" placeholder="${t('prompts.searchPlaceholder')}" value="${escapeHtml(query)}"/></div>
      <div id="prompt-list">
        ${list.map((p) => `
          <div class="list-item" style="flex-direction:column;align-items:stretch">
            <div class="row between">
              <strong>${escapeHtml(p.title)}</strong>
              <span class="badge">${t('prompts.version')} ${p.versions.length}</span>
            </div>
            <div class="li-sub" style="white-space:pre-wrap;max-height:60px;overflow:hidden">${escapeHtml(p.body.slice(0, 220))}${p.body.length > 220 ? '…' : ''}</div>
            <div class="row" style="margin-top:6px">
              ${p.category ? `<span class="badge">${escapeHtml(p.category)}</span>` : ''}
              ${p.tags.map((tg) => `<span class="badge">#${escapeHtml(tg)}</span>`).join('')}
            </div>
            <div class="row" style="margin-top:8px">
              <button class="btn small" data-edit="${p.id}">${t('common.edit')}</button>
              <button class="btn small secondary" data-chat="${p.id}">${t('prompts.sendToChat')}</button>
              <button class="btn small secondary" data-opt="${p.id}">${t('prompts.optimize')}</button>
              <button class="btn small secondary" data-var="${p.id}">${t('prompts.fillVariables')}</button>
              <button class="btn small danger" data-del="${p.id}">${t('common.delete')}</button>
            </div>
            <div class="muted" style="margin-top:4px">${fmtDate(p.updatedAt, document.documentElement.lang)}</div>
          </div>`).join('') || `<div class="empty">${t('common.empty')}</div>`}
      </div>`;

    el.querySelector('#new-prompt')?.addEventListener('click', () => editor(null));
    el.querySelector('#p-q')?.addEventListener('input', (e) => { query = (e.target as HTMLInputElement).value.toLowerCase(); draw(); });
    el.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => editor(prompts.find((p) => p.id === (b as HTMLElement).dataset.edit) || null)));
    el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (await confirmDialog(t('history.deleteConfirm'))) {
        await dbDelete('prompts', (b as HTMLElement).dataset.del!);
        prompts = await getAllPrompts();
        toast(t('toast.deleted'), 'ok');
        draw();
      }
    }));
    el.querySelectorAll('[data-chat]').forEach((b) => b.addEventListener('click', async () => {
      const p = prompts.find((x) => x.id === (b as HTMLElement).dataset.chat);
      if (!p) return;
      await openPromptVariables(p, true);
    }));
    el.querySelectorAll('[data-var]').forEach((b) => b.addEventListener('click', async () => {
      const p = prompts.find((x) => x.id === (b as HTMLElement).dataset.var);
      if (!p) return;
      await openPromptVariables(p, false);
    }));
    el.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => {
      const p = prompts.find((x) => x.id === (b as HTMLElement).dataset.opt);
      if (!p) return;
      sessionStorage.setItem('optimizer-input', p.body);
      location.hash = '#/optimizer';
    }));
  }

  function editor(existing: PromptDoc | null): void {
    const m = openModal(existing ? t('common.edit') : t('prompts.new'), `
      <div class="field"><label>${t('prompts.titleField')}</label><input id="pe-title" value="${escapeHtml(existing?.title || '')}"/></div>
      <div class="field"><label>${t('prompts.body')}</label><textarea id="pe-body" rows="8">${escapeHtml(existing?.body || '')}</textarea>
        <div class="hint">${t('prompts.variables')}</div></div>
      <div class="field"><label>${t('prompts.category')}</label><input id="pe-cat" value="${escapeHtml(existing?.category || '')}"/></div>
      <div class="field"><label>${t('prompts.tags')}</label><input id="pe-tags" value="${escapeHtml((existing?.tags || []).join(', '))}"/></div>
      ${existing && existing.versions.length ? `<details><summary class="muted">${t('prompts.versions')} (${existing.versions.length})</summary>
        ${existing.versions.slice().reverse().map((v, i) => `
          <div class="row between" style="border-top:1px solid var(--border);padding:6px 0">
            <span class="muted">v${existing.versions.length - i} · ${fmtDate(v.savedAt, document.documentElement.lang)}</span>
            <button class="btn small secondary" data-restore="${existing.versions.length - i - 1}">${t('prompts.restoreVersion')}</button>
          </div>`).join('')}
      </details>` : ''}
      <button class="btn block" id="pe-save" style="margin-top:10px">${t('common.save')}</button>`);

    m.el.querySelectorAll('[data-restore]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = parseInt((b as HTMLElement).dataset.restore!, 10);
        const body = m.el.querySelector('#pe-body') as HTMLTextAreaElement;
        body.value = existing!.versions[idx].body;
        toast(t('prompts.saved'), 'ok');
      });
    });

    m.el.querySelector('#pe-save')?.addEventListener('click', async () => {
      const title = (m.el.querySelector('#pe-title') as HTMLInputElement).value.trim();
      const body = (m.el.querySelector('#pe-body') as HTMLTextAreaElement).value;
      if (!title || !body.trim()) { toast(t('toast.error'), 'err'); return; }
      const tags = (m.el.querySelector('#pe-tags') as HTMLInputElement).value.split(',').map((s) => s.trim()).filter(Boolean);
      const now = nowISO();
      if (existing) {
        if (existing.body !== body) existing.versions.push({ body: existing.body, savedAt: existing.updatedAt });
        existing.title = title; existing.body = body; existing.tags = tags;
        existing.category = (m.el.querySelector('#pe-cat') as HTMLInputElement).value.trim();
        existing.updatedAt = now;
        await savePromptDoc(existing);
      } else {
        await savePromptDoc({
          id: uid('p'), title, body, tags,
          category: (m.el.querySelector('#pe-cat') as HTMLInputElement).value.trim(),
          versions: [], createdAt: now, updatedAt: now
        });
      }
      m.close();
      prompts = await getAllPrompts();
      toast(t('prompts.saved'), 'ok');
      draw();
    });
  }

  async function openPromptVariables(p: PromptDoc, toChat: boolean): Promise<void> {
    const vars = extractVariables(p.body);
    let body = p.body;
    if (vars.length > 0) {
      const m = openModal(t('prompts.fillVariables'), `
        ${vars.map((v) => `<div class="field"><label>{{${escapeHtml(v)}}}</label><input data-var="${escapeHtml(v)}"/></div>`).join('')}
        <button class="btn block" id="pv-ok">${t('prompts.use')}</button>`);
      m.el.querySelector('#pv-ok')?.addEventListener('click', () => {
        for (const v of vars) {
          const val = (m.el.querySelector(`[data-var="${v}"]`) as HTMLInputElement).value;
          body = body.replace(new RegExp(`\\{\\{\\s*${v}\\s*\\}\\}`, 'g'), val);
        }
        m.close();
        use(body);
      });
    } else use(body);

    async function use(finalBody: string): Promise<void> {
      if (toChat) {
        sessionStorage.setItem('chat-prompt', finalBody);
        location.hash = '#/chat';
      } else {
        download(`prompt-${p.title}.txt`, finalBody, 'text/plain');
      }
    }
  }

  draw();
}
