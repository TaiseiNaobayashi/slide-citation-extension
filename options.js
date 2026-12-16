'use strict';

const $ = id => document.getElementById(id);
const KEYS = Object.keys(SC.DEFAULTS);
let settings = { ...SC.DEFAULTS };
let abbrMap = {};
let savedTimer = null;

function readField(k) {
  const el = $(k);
  if (!el) return settings[k];
  if (el.type === 'checkbox') return el.checked;
  if (el.type === 'number') return Math.max(1, parseInt(el.value, 10) || 1);
  if (k === 'copyRich') return el.value === 'true';
  return el.value;
}

function writeField(k, v) {
  const el = $(k);
  if (!el) return;
  if (el.type === 'checkbox') el.checked = !!v;
  else el.value = String(v);
}

function preview() {
  const vals = SC.buildValues(SC.SAMPLE, settings, abbrMap, {});
  const out = SC.render(SC.templateFor(settings), vals, settings);
  $('preview').innerHTML = out.html || '<span class="hint">（空）</span>';
}

function flashSaved() {
  $('saved').textContent = '保存しました';
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => { $('saved').textContent = ''; }, 1200);
}

function parseAbbr(text) {
  const map = {};
  for (const line of text.split(/\r?\n/)) {
    const i = line.indexOf('=');
    if (i < 0) continue;
    const full = line.slice(0, i).trim();
    const abbr = line.slice(i + 1).trim();
    if (full && abbr) map[full] = abbr;
  }
  return map;
}

async function init() {
  settings = await chrome.storage.sync.get(SC.DEFAULTS);
  abbrMap = (await chrome.storage.local.get({ abbrMap: {} })).abbrMap;

  const sel = $('preset');
  for (const [k, p] of Object.entries(SC.PRESETS)) sel.add(new Option(p.label, k));
  for (const [k, label] of Object.entries(SC.NAME_FORMATS)) $('nameFormat').add(new Option(label, k));
  for (const k of KEYS) writeField(k, settings[k]);

  const tbl = $('phTable');
  for (const [k, desc] of Object.entries(SC.PLACEHOLDERS)) {
    const tr = tbl.insertRow();
    tr.insertCell().innerHTML = `<code>{${k}}</code>`;
    tr.insertCell().textContent = desc;
  }

  $('abbrMap').value = Object.entries(abbrMap).map(([f, a]) => `${f} = ${a}`).join('\n');

  for (const k of KEYS) {
    const el = $(k);
    if (!el) continue;
    el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', async () => {
      settings[k] = readField(k);
      if (k === 'customTemplate' && settings.preset !== 'custom') {
        settings.preset = 'custom';
        writeField('preset', 'custom');
        await chrome.storage.sync.set({ preset: 'custom' });
      }
      await chrome.storage.sync.set({ [k]: settings[k] });
      preview();
      flashSaved();
    });
  }

  $('preset').addEventListener('change', () => {
    // Show the selected preset's template as a starting point for customization.
    const p = SC.PRESETS[settings.preset];
    if (p && p.template) $('customTemplate').placeholder = p.template;
  });

  $('abbrMap').addEventListener('input', async () => {
    abbrMap = parseAbbr($('abbrMap').value);
    await chrome.storage.local.set({ abbrMap });
    preview();
    flashSaved();
  });

  preview();
}

init();
