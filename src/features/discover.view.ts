import { t } from '../core/i18n';
import { PRESETS } from '../gateway/presets';
import { addPresetProvider, getConfigs } from '../gateway/gateway';
import { checkDevice, type DeviceReport } from '../models/device';
import {
  listWebllmModels, ensureWebllmEngine, stopLocalEngines, webllmStatus,
  listTransformersModels, getPipeline, LOCAL_WEBLLM_PROVIDER, LOCAL_TRANSFORMERS_PROVIDER
} from '../gateway/local';
import { escapeHtml, fmtBytes, fmtDate } from '../core/util';
import { badge, pageHead, toast, spinner } from '../ui/components';

const VERIFIED_DATE = '2026-12-06';

let device: DeviceReport | null = null;

export async function renderDiscover(el: HTMLElement): Promise<void> {
  el.innerHTML = `
    ${pageHead('discover.title', 'discover.subtitle')}
    <div id="device-card"></div>
    <div class="card">
      <h2>1 · ${t('discover.cat1')}</h2>
      <p class="muted">${t('discover.cat1desc')}</p>
      <div id="webllm-area"></div>
      <div id="tf-area" style="margin-top:10px"></div>
    </div>
    <div class="card">
      <h2>2 · ${t('discover.cat2')}</h2>
      <p class="muted">${t('discover.cat2desc')}</p>
      <div id="free-list"></div>
    </div>
    <div class="card">
      <h2>3 · ${t('discover.cat3')}</h2>
      <p class="muted">${t('discover.cat3desc')}</p>
      <div id="paid-list"></div>
    </div>
    <p class="muted">${t('common.lastChecked')}: ${fmtDate(VERIFIED_DATE + 'T12:00:00Z', t('app.name') ? (document.documentElement.lang) : 'fa')} · ${t('hub.updated')} ${t('common.source')}: openrouter.ai / console.groq.com / ai.google.dev</p>
  `;

  renderDevice(el.querySelector('#device-card') as HTMLElement);
  renderWebllm(el.querySelector('#webllm-area') as HTMLElement);
  renderTransformers(el.querySelector('#tf-area') as HTMLElement);

  const free = PRESETS.filter((p) => p.tier === 'free-key');
  const paid = PRESETS.filter((p) => p.tier === 'paid');
  (el.querySelector('#free-list') as HTMLElement).innerHTML = free.map(presetCard).join('');
  (el.querySelector('#paid-list') as HTMLElement).innerHTML = paid.map(presetCard).join('');

  el.querySelectorAll('[data-enable-provider]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = (btn as HTMLElement).dataset.enableProvider!;
      await addPresetProvider(id);
      toast(t('toast.saved'), 'ok');
      location.hash = '#/providers';
    });
  });
}

function presetCard(p: typeof PRESETS[number]): string {
  const added = !!getConfigs().find((c) => c.id === p.id);
  const fa = document.documentElement.lang === 'fa';
  const note = fa ? (p.freeTierNoteFa || p.freeTierNote) : p.freeTierNote;
  const limits = fa ? (p.limitsNoteFa || p.limitsNote) : p.limitsNote;
  return `<div class="list-item" style="flex-direction:column;align-items:stretch">
    <div class="row between">
      <strong>${escapeHtml(p.name)}</strong>
      <div class="row">${badge(p.tier)} ${p.supportsCors ? '<span class="badge ok">CORS ✓</span>' : ''}</div>
    </div>
    ${note ? `<div class="muted">${escapeHtml(note)}</div>` : ''}
    ${limits ? `<div class="muted">${t('common.limits')}: ${escapeHtml(limits)}</div>` : ''}
    <div class="row" style="margin-top:8px">
      <button class="btn small" data-enable-provider="${p.id}">${added ? t('nav.providers') + ' →' : t('common.add')}</button>
      <a class="btn small secondary" href="${p.docsUrl}" target="_blank" rel="noreferrer">${t('providers.docs')}</a>
      ${p.signupUrl ? `<a class="btn small secondary" href="${p.signupUrl}" target="_blank" rel="noreferrer">${t('providers.apiKey')}</a>` : ''}
    </div>
  </div>`;
}

async function renderDevice(container: HTMLElement): Promise<void> {
  device = await checkDevice();
  const fa = document.documentElement.lang === 'fa';
  container.innerHTML = `<div class="card">
    <h2>${t('discover.deviceCheck')}</h2>
    <div class="kv">
      <dt>${t('discover.webgpu')}</dt><dd>${device.webgpu ? '<span class="badge ok">✓</span>' : '<span class="badge err">✗</span>'}</dd>
      <dt>${t('discover.ram')}</dt><dd>${device.deviceMemoryGB ? '~' + device.deviceMemoryGB + ' GB' : t('common.unknown')}</dd>
      <dt>${t('discover.cores')}</dt><dd>${device.cores ?? t('common.unknown')}</dd>
      <dt>${t('discover.storageFree')}</dt><dd>${device.storageFreeBytes !== null ? fmtBytes(device.storageFreeBytes) : t('common.unknown')}</dd>
    </div>
    <p class="muted" style="margin-bottom:0">${device.verdict === 'ok' ? t('discover.verdictOk') : t('discover.verdictWeak')}</p>
    ${device.verdict === 'no-webgpu' && fa ? '<p class="muted">مرورگر شما WebGPU ندارد (اندروید: Chrome نسخه ۱۲۱+). با Transformers.js می‌توانید مدل‌های خیلی سبک را با WASM اجرا کنید.</p>' : ''}
  </div>`;
}

function renderWebllm(area: HTMLElement): void {
  area.innerHTML = `
    <h3>WebLLM <span class="badge local">WebGPU</span></h3>
    <p class="muted">${t('discover.webllmNote')}</p>
    <div class="row">
      <button class="btn small" id="wll-list">${t('common.models')}</button>
      <button class="btn small danger" id="wll-stop" style="display:none">${t('discover.stopLocal')}</button>
    </div>
    <div id="wll-models" style="margin-top:8px"></div>
  `;
  area.querySelector('#wll-list')?.addEventListener('click', async () => {
    const box = area.querySelector('#wll-models') as HTMLElement;
    box.innerHTML = spinner();
    try {
      const models = await listWebllmModels();
      const st = webllmStatus();
      box.innerHTML = `<div class="model-pick">${models.slice(0, 60).map((m) => `
        <label>
          <input type="radio" name="wll-model" value="${escapeHtml(m.modelId)}" ${st.activeModel === m.modelId ? 'checked' : ''}/>
          <span class="grow">${escapeHtml(m.displayName)}<div class="mp-meta">${(m.capabilities || []).join(' · ')}</div></span>
        </label>`).join('')}</div>
        <button class="btn small block" id="wll-run" style="margin-top:8px">${t('discover.runLocal')}</button>`;
      box.querySelector('#wll-run')?.addEventListener('click', async () => {
        const picked = (box.querySelector('input[name="wll-model"]:checked') as HTMLInputElement | null)?.value;
        if (!picked) { toast(t('toast.noModelSelected'), 'err'); return; }
        if (!device?.webgpu) { toast('WebGPU ' + t('common.error'), 'err'); return; }
        const prog = area.querySelector('#wll-models') as HTMLElement;
        await loadWebllm(picked, prog);
      });
    } catch (e) {
      box.innerHTML = `<div class="empty">${t('common.error')}: ${escapeHtml(String((e as Error).message))}</div>`;
    }
  });
  area.querySelector('#wll-stop')?.addEventListener('click', () => {
    stopLocalEngines();
    toast(t('discover.stopLocal'), 'ok');
    renderWebllm(area);
  });
}

async function loadWebllm(modelId: string, prog: HTMLElement): Promise<void> {
  prog.innerHTML = `<div class="muted">${t('discover.downloading')}</div>
    <div class="progressbar"><div style="width:0%"></div></div>
    <div class="muted" id="wll-progress-text" style="margin-top:4px"></div>`;
  const bar = prog.querySelector('.progressbar > div') as HTMLElement;
  const text = prog.querySelector('#wll-progress-text') as HTMLElement;
  try {
    await ensureWebllmEngine(modelId, (msg, pct) => {
      if (typeof pct === 'number' && isFinite(pct)) bar.style.width = `${Math.round(pct * 100)}%`;
      text.textContent = msg || '';
    });
    toast(t('discover.localActive') + ': ' + modelId, 'ok');
    location.hash = '#/chat';
  } catch (e) {
    prog.innerHTML = `<div class="empty">${t('common.error')}: ${escapeHtml(String((e as Error).message))}</div>`;
  }
}

function renderTransformers(area: HTMLElement): void {
  area.innerHTML = `
    <h3>Transformers.js <span class="badge local">WASM</span></h3>
    <p class="muted">${t('discover.transformersNote')}</p>
    <div class="row">
      <button class="btn small" id="tf-list">${t('common.models')}</button>
    </div>
    <div id="tf-models" style="margin-top:8px"></div>
  `;
  area.querySelector('#tf-list')?.addEventListener('click', async () => {
    const box = area.querySelector('#tf-models') as HTMLElement;
    const models = await listTransformersModels();
    box.innerHTML = `<div class="model-pick">${models.map((m) => `
      <label>
        <input type="radio" name="tf-model" value="${escapeHtml(m.modelId)}"/>
        <span class="grow">${escapeHtml(m.displayName)}<div class="mp-meta ltr">${escapeHtml(m.modelId)}</div></span>
      </label>`).join('')}</div>
      <button class="btn small block" id="tf-run" style="margin-top:8px">${t('discover.runLocal')}</button>`;
    box.querySelector('#tf-run')?.addEventListener('click', async () => {
      const picked = (box.querySelector('input[name="tf-model"]:checked') as HTMLInputElement | null)?.value;
      if (!picked) { toast(t('toast.noModelSelected'), 'err'); return; }
      box.innerHTML = `<div class="muted">${t('discover.downloading')}</div><div class="progressbar"><div style="width:0%"></div></div><div class="muted" id="tf-progress-text" style="margin-top:4px"></div>`;
      const bar = box.querySelector('.progressbar > div') as HTMLElement;
      const text = box.querySelector('#tf-progress-text') as HTMLElement;
      try {
        await getPipeline(picked, (msg: string, pct?: number) => {
          if (typeof pct === 'number' && isFinite(pct)) bar.style.width = `${Math.round(pct * 100)}%`;
          text.textContent = msg || '';
        });
        toast(t('discover.localActive') + ': ' + picked, 'ok');
        location.hash = '#/chat';
      } catch (e) {
        box.innerHTML = `<div class="empty">${t('common.error')}: ${escapeHtml(String((e as Error).message))}</div>`;
      }
    });
  });
}
