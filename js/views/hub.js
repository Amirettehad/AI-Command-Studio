/* views/hub.js — AI Model Hub: three-tier discovery with live model lists + device compatibility */
import { PROVIDERS, providerById, LOCAL_MODELS, CATALOG } from '../data/models.js';
import { providerCfg, vault, settings } from '../storage.js';
import { fetchLiveModels } from '../gateway.js';
import { t } from '../i18n.js';
import { h, esc, toast, go, openModal } from '../app.js';

export function renderHub(container) {
  const tierFilter = settings.get('hubFilter', 'all');

  container.appendChild(h('<div class="page-head"><h2>' + t('hub.title') + '</h2><p class="desc">' + t('hub.desc') + '</p></div>'));
  container.appendChild(deviceCard());

  // filter chips
  const filters = h('<div class="row" style="margin-top:.9rem"></div>');
  [['all', 'hub.filter.all'], ['1', 'hub.filter.t1'], ['2', 'hub.filter.t2'], ['3', 'hub.filter.t3']].forEach(([val, key]) => {
    const chip = h('<button class="chip" data-tier="' + val + '">' + t(key) + '</button>');
    if (tierFilter === val) chip.classList.add('active');
    chip.addEventListener('click', () => {
      settings.set('hubFilter', val);
      renderHub(container);
    });
    filters.appendChild(chip);
  });
  container.appendChild(filters);

  const list = h('<div class="grid cols-2" id="modelList"></div>');
  container.appendChild(list);
  paintCards(list, tierFilter, container);

  // providers section
  const secTitle = h('<div class="page-head" style="margin-top:1.4rem"><h2>' + t('settings.keys') + '</h2><p class="desc">' + t('hub.tierNote.t2') + '</p></div>');
  container.appendChild(secTitle);
  PROVIDERS.forEach((p) => container.appendChild(providerCard(p)));
}

function deviceCard() {
  const card = h('<div class="card"><h3>' + t('hub.device') + '</h3></div>');
  const mem = navigator.deviceMemory ? navigator.deviceMemory + ' GB' : t('hub.unknown');
  let webgpu = t('hub.webgpu.no');
  if ('gpu' in navigator) webgpu = t('hub.webgpu.ok');
  card.appendChild(h('<div class="row" style="margin-top:.4rem">'
    + '<span class="badge ' + ('gpu' in navigator ? 'ok' : 'err') + '">' + t('hub.webgpu') + ': ' + webgpu + '</span>'
    + '<span class="badge dim">' + t('hub.ram') + ': ' + mem + '</span>'
    + '<span class="badge dim">' + navigator.hardwareConcurrency + ' cores</span>'
    + '</div>'));
  return card;
}

function paintCards(list, tierFilter, container) {
  list.innerHTML = '';
  const add = (card) => list.appendChild(card);

  if (tierFilter === 'all' || tierFilter === '1') {
    LOCAL_MODELS.forEach((m) => add(localCard(m)));
  }
  if (tierFilter === 'all' || tierFilter === '2' || tierFilter === '3') {
    CATALOG.filter((c) => tierFilter === 'all' || c.tier === Number(tierFilter)).forEach((c) => add(catalogCard(c)));
  }
  if (!list.children.length) add(h('<div class="card muted">' + t('common.empty') + '</div>'));
}

function compatBadge(m) {
  const hasGpu = 'gpu' in navigator;
  const mem = navigator.deviceMemory || 0;
  if (m.engine === 'webllm' && !hasGpu) {
    return '<span class="badge err">' + t('hub.webgpu.no') + '</span>';
  }
  if (mem && mem < m.ramGB) {
    return '<span class="badge t3">' + t('hub.maybeHeavy') + '</span>';
  }
  if (mem) return '<span class="badge ok">' + t('hub.compatible') + '</span>';
  return '';
}

function localCard(m) {
  const card = h('<div class="card model-card">'
    + '<div class="row between"><h3>' + esc(m.name) + '</h3><span class="badge t1">' + t('hub.tier1') + '</span></div>'
    + '<p class="mono small muted">' + esc(m.id) + '</p>'
    + '<div class="row small muted" style="margin-top:.4rem">'
    + '<span>' + t('hub.getSize') + ' ' + m.sizeGB + 'GB</span>'
    + '<span>' + t('hub.ramNeed') + ' ' + m.ramGB + 'GB</span>'
    + '<span>' + t('hub.license') + ': ' + esc(m.license) + '</span>'
    + '</div>'
    + '<div style="margin-top:.5rem">' + compatBadge(m) + '</div>'
    + (m.note ? '<p class="hint" style="margin-top:.4rem">' + esc(m.note) + '</p>' : '')
    + '</div>');
  const actions = h('<div class="row" style="margin-top:.7rem">'
    + '<button class="btn primary sm" data-runlocal="' + esc(m.id) + '">' + t('hub.runLocal') + '</button>'
    + '<a class="btn ghost sm" href="' + esc(m.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + t('hub.source') + ' ↗</a>'
    + '<span class="badge dim">' + t('hub.verified') + ': ' + m.verified + '</span>'
    + '</div>');
  card.appendChild(actions);
  return card;
}

function catalogCard(c) {
  const provider = providerById(c.provider);
  const hasKey = vault.has(c.provider);
  const card = h('<div class="card model-card">'
    + '<div class="row between"><h3>' + esc(c.name) + '</h3><span class="badge t' + c.tier + '">' + t('hub.tier' + c.tier) + '</span></div>'
    + '<p class="mono small muted">' + esc(provider.name) + ' · ' + esc(c.model) + '</p>'
    + '<div class="row small muted" style="margin-top:.4rem">'
    + (c.context !== '—' ? '<span>' + t('hub.context') + ': ' + esc(c.context) + '</span>' : '')
    + '<span>' + t('hub.license') + ': ' + esc(c.license) + '</span>'
    + '<span class="badge ' + (hasKey ? 'ok' : 'dim') + '">' + (hasKey ? '🔑 ' + t('settings.masked') : '🔑 ' + t('hub.key') + ': ' + t('common.none')) + '</span>'
    + '</div>'
    + (c.note ? '<p class="hint" style="margin-top:.4rem">' + esc(c.note[document.documentElement.lang] || c.note.fa) + '</p>' : '')
    + '</div>');
  const actions = h('<div class="row" style="margin-top:.7rem">'
    + '<button class="btn primary sm" data-chat="' + esc(c.provider) + '|' + esc(c.model) + '">' + t('hub.chat') + '</button>'
    + '<a class="btn ghost sm" href="' + esc(c.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + t('hub.source') + ' ↗</a>'
    + '<span class="badge dim">' + t('hub.verified') + ': ' + c.verified + '</span>'
    + '</div>');
  actions.querySelector('[data-chat]').addEventListener('click', () => {
    if (!hasKey) { toast(t('hub.keyMissing'), 'err'); go('settings'); return; }
    sessionStorage.setItem('acs:preselect', JSON.stringify({ providerId: c.provider, model: c.model }));
    go('chat');
  });
  card.appendChild(actions);
  return card;
}

function providerCard(p) {
  const cfg = providerCfg.get(p.id);
  const hasKey = vault.has(p.id);
  const card = h('<div class="card">'
    + '<div class="row between"><h3>' + esc(p.name) + '</h3>'
    + '<label class="switch"><input type="checkbox" ' + (cfg.enabled ? 'checked' : '') + '><span class="slider"></span></label>'
    + '</div>'
    + '<p class="mono small muted">' + esc(p.baseUrl) + '</p>'
    + '<p class="hint" style="margin-top:.3rem">' + esc(p.freeNote[document.documentElement.lang] || p.freeNote.fa) + '</p>'
    + '</div>');
  card.querySelector('input').addEventListener('change', (e) => {
    providerCfg.update(p.id, { enabled: e.target.checked });
  });

  const actions = h('<div class="row" style="margin-top:.7rem">'
    + '<button class="btn primary sm" data-act="key">🔑 ' + (hasKey ? t('settings.masked') : t('hub.key')) + '</button>'
    + '<button class="btn sm" data-act="live">' + t('hub.liveModels') + '</button>'
    + '<a class="btn ghost sm" href="' + esc(p.keyUrl) + '" target="_blank" rel="noopener noreferrer">' + t('settings.docs') + ' ↗</a>'
    + '</div>');
  const status = h('<p class="mono small muted" style="margin-top:.5rem;word-break:break-all"></p>');
  actions.querySelector('[data-act="key"]').addEventListener('click', () => keyModal(p));
  actions.querySelector('[data-act="live"]').addEventListener('click', async () => {
    status.textContent = t('common.loading');
    try {
      const ids = await fetchLiveModels(p.id, { force: true });
      const free = ids.filter((id) => /free/i.test(id)).slice(0, 12);
      const show = (free.length ? free : ids.slice(0, 12));
      status.innerHTML = '<b>' + ids.length + '</b> ' + t('hub.modelsCount') + ':<br>' + show.map(esc).join('<br>');
    } catch (err) {
      status.textContent = err.message;
    }
  });
  card.appendChild(actions);
  card.appendChild(status);
  return card;
}

function keyModal(provider, statusEl) {
  const hasKey = vault.has(provider.id);
  const { box, dismiss } = openModal(
    '<h3>' + t('settings.keyFor') + ' ' + esc(provider.name) + '</h3>'
    + '<input id="keyInput" class="input mono" type="password" placeholder="' + t('settings.keyPh') + '" autocomplete="off">'
    + (hasKey ? '<p class="hint" style="margin-top:.4rem">🔒 ' + t('settings.masked') + '</p>' : '')
    + '<p class="hint" style="margin-top:.4rem">⚠ ' + t('settings.securityText') + '</p>'
    + '<div class="row" style="margin-top:1rem">'
    + '<button class="btn ghost" data-close>' + t('common.cancel') + '</button>'
    + (hasKey ? '<button class="btn danger" id="delKey">' + t('common.delete') + '</button>' : '')
    + '<button class="btn primary" id="saveKey">' + t('common.save') + '</button>'
    + '</div>'
  );
  box.querySelector('#saveKey').addEventListener('click', async () => {
    const val = box.querySelector('#keyInput').value.trim();
    if (!val) return;
    await vault.set(provider.id, val);
    providerCfg.update(provider.id, { enabled: true });
    toast(t('common.saved'), 'ok');
    dismiss();
    go('hub');
  });
  const del = box.querySelector('#delKey');
  if (del) del.addEventListener('click', async () => {
    vault.remove(provider.id);
    toast(t('common.deleted'));
    dismiss();
    go('hub');
  });
}
