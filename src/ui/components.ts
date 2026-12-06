import { escapeHtml, copyText } from '../core/util';
import { t } from '../core/i18n';

/* ---------- toast ---------- */

let toastWrap: HTMLElement | null = null;

export function toast(msg: string, kind: 'ok' | 'err' | '' = ''): void {
  if (!toastWrap) {
    toastWrap = document.createElement('div');
    toastWrap.className = 'toast-wrap';
    document.body.appendChild(toastWrap);
  }
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  toastWrap.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

/* ---------- modal ---------- */

export function openModal(title: string, bodyHtml: string): { close: () => void; el: HTMLElement } {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `<div class="modal"><h3>${escapeHtml(title)}</h3><div class="modal-body">${bodyHtml}</div></div>`;
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.body.appendChild(backdrop);
  function close(): void { backdrop.remove(); }
  return { close, el: backdrop.querySelector('.modal') as HTMLElement };
}

export function confirmDialog(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    const m = openModal(t('common.confirmDelete'), `
      <p>${escapeHtml(message)}</p>
      <div class="row">
        <button class="btn danger" data-act="yes">${t('common.yes')}</button>
        <button class="btn secondary" data-act="no">${t('common.no')}</button>
      </div>`);
    m.el.querySelector('[data-act="yes"]')?.addEventListener('click', () => { m.close(); resolve(true); });
    m.el.querySelector('[data-act="no"]')?.addEventListener('click', () => { m.close(); resolve(false); });
  });
}

/* ---------- formatting helpers ---------- */

export function badge(tier: string, free?: boolean): string {
  if (tier === 'local' || tier === 'free-nokey') return `<span class="badge local">${t('common.local')}</span>`;
  if (free || tier === 'free-key') return `<span class="badge free">${t('common.free')}</span>`;
  return `<span class="badge paid">${t('common.paid')}</span>`;
}

export function pageHead(titleKey: string, subKey: string, actions = ''): string {
  return `<div class="page-head row between">
    <div><h1>${t(titleKey)}</h1><p>${t(subKey)}</p></div>
    <div class="row">${actions}</div>
  </div>`;
}

export function emptyState(msgKey: string): string {
  return `<div class="empty">${t(msgKey)}</div>`;
}

export async function copyButtonHandler(btn: HTMLButtonElement, getText: () => string): Promise<void> {
  const ok = await copyText(getText());
  toast(ok ? t('toast.copied') : t('toast.error'), ok ? 'ok' : 'err');
}

export function spinner(): string {
  return `<span class="spinner"></span>`;
}

/* ---------- shared model picker ---------- */

import { allCachedModels } from '../gateway/gateway';
import { webllmStatus } from '../gateway/local';
import type { ModelInfo } from '../gateway/types';

export interface ModelOption {
  ref: string;            // providerId::modelId
  label: string;
  providerName: string;
  free: boolean;
  local: boolean;
}

export async function availableModelOptions(): Promise<ModelOption[]> {
  const models: ModelInfo[] = await allCachedModels();
  const opts: ModelOption[] = models.map((m) => ({
    ref: m.id,
    label: m.displayName,
    providerName: m.providerId,
    free: !!m.free || m.kind === 'local',
    local: m.kind === 'local'
  }));
  const st = webllmStatus();
  if (st.activeModel) {
    opts.unshift({
      ref: `local-webllm::${st.activeModel}`,
      label: st.activeModel,
      providerName: 'local-webllm',
      free: true,
      local: true
    });
  }
  return opts;
}

export function modelPickerHtml(opts: ModelOption[], selected: string[], max = 4): string {
  if (opts.length === 0) return emptyState('hub.noModels');
  return `<div class="model-pick">${opts.map((o) => `
    <label class="${selected.includes(o.ref) ? 'checked' : ''}">
      <input type="checkbox" data-ref="${escapeHtml(o.ref)}" ${selected.includes(o.ref) ? 'checked' : ''} />
      <span class="grow">${escapeHtml(o.label)}<div class="mp-meta">${escapeHtml(o.providerName)}</div></span>
      ${o.local ? '<span class="badge local">' + t('common.local') + '</span>' : (o.free ? '<span class="badge free">' + t('common.free') + '</span>' : '')}
    </label>`).join('')}</div>
    <div class="muted" style="margin-top:6px">${selected.length}/${max}</div>`;
}

export function bindModelPicker(
  root: HTMLElement,
  max: number,
  selected: string[],
  onChange: (sel: string[]) => void
): void {
  root.addEventListener('change', (e) => {
    const target = e.target as HTMLInputElement;
    if (!target || !target.dataset.ref) return;
    const ref = target.dataset.ref;
    if (target.checked) {
      if (!selected.includes(ref)) {
        if (selected.length >= max) { target.checked = false; toast(t('chat.pickModels'), 'err'); return; }
        selected.push(ref);
      }
    } else {
      const i = selected.indexOf(ref);
      if (i >= 0) selected.splice(i, 1);
    }
    root.querySelectorAll('label').forEach((l) => {
      const cb = l.querySelector('input') as HTMLInputElement;
      l.classList.toggle('checked', !!cb?.checked);
    });
    const counter = root.nextElementSibling;
    if (counter && counter.classList.contains('muted')) counter.textContent = `${selected.length}/${max}`;
    onChange([...selected]);
  });
}
