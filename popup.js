'use strict';

// Connect first thing: if the popup is closed again right away (second click of a double click),
// the background script sees the disconnect and copies the citation directly.
const bgPort = chrome.runtime.connect({ name: 'popup' });

const $ = id => document.getElementById(id);
const fields = [...document.querySelectorAll('[data-key]')];

let settings = { ...SC.DEFAULTS };
let abbrMap = {};
let data = null;
let overrides = {};
let output = { text: '', html: '' };
let saveAbbrTimer = null;

function setStatus(msg, cls) {
  const s = $('status');
  s.textContent = msg || '';
  s.className = cls || '';
}

function update() {
  const d = data || { authors: [] };
  const vals = SC.buildValues(d, settings, abbrMap, overrides);
  output = SC.render(SC.templateFor(settings), vals, settings);

  const pv = $('preview');
  if (SC.hasData(d) || Object.keys(overrides).length) {
    pv.innerHTML = output.html;
    pv.classList.remove('empty');
  } else {
    pv.textContent = 'このページから論文情報が見つかりませんでした。下に DOI を入れて「取得」してください。';
    pv.classList.add('empty');
  }
  $('title').textContent = d.title || '';
  $('title').title = d.title || '';

  for (const inp of fields) {
    const k = inp.dataset.key;
    inp.classList.toggle('edited', k in overrides);
    if (document.activeElement !== inp) inp.value = k in overrides ? overrides[k] : vals[k].text;
  }
  if (document.activeElement !== $('doi')) $('doi').value = d.doi || '';
  const ok = !!output.text;
  $('copyRich').disabled = !ok;
  $('copyPlain').disabled = !ok;
}

async function copy(rich) {
  if (!output.text) return;
  try {
    if (rich) {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([output.html], { type: 'text/html' }),
        'text/plain': new Blob([output.text], { type: 'text/plain' })
      })]);
    } else {
      await navigator.clipboard.writeText(output.text);
    }
    setStatus(rich ? '書式付きでコピーしました ✓' : 'テキストでコピーしました ✓', 'ok');
  } catch (e) {
    setStatus('コピーに失敗しました: ' + e.message, 'err');
  }
}

async function lookupDoi(doi, base) {
  setStatus('Crossref から取得中…');
  const cr = await SC.fetchCrossref(doi);
  if (cr) {
    data = SC.merge(base, cr);
    setStatus('');
  } else {
    setStatus('Crossref から取得できませんでした', 'err');
  }
  update();
  return !!cr;
}

async function init() {
  settings = await chrome.storage.sync.get(SC.DEFAULTS);
  abbrMap = (await chrome.storage.local.get({ abbrMap: {} })).abbrMap;

  const sel = $('preset');
  for (const [k, p] of Object.entries(SC.PRESETS)) sel.add(new Option(p.label, k));
  sel.value = settings.preset;
  const nf = $('nameFormat');
  for (const [k, label] of Object.entries(SC.NAME_FORMATS)) nf.add(new Option(label, k));
  nf.value = settings.nameFormat in SC.NAME_FORMATS ? settings.nameFormat : SC.DEFAULTS.nameFormat;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) bgPort.postMessage({ tabId: tab.id });
  let meta = { url: tab && tab.url };
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractFromPage });
    if (res && res.result) meta = res.result;
  } catch (e) {
    // chrome:// pages, the PDF viewer, the Web Store etc. cannot be scripted; fall back to the URL.
  }
  if (!meta.url && tab) meta.url = tab.url;
  data = SC.fromMeta(meta);
  update();

  if (settings.useCrossref && data.doi) await lookupDoi(data.doi, data);
  else if (!SC.hasData(data)) setStatus('');

  if (settings.autoCopy && SC.hasData(data)) await copy(settings.copyRich);
}

$('copyRich').addEventListener('click', () => copy(true));
$('copyPlain').addEventListener('click', () => copy(false));

// Double-click the preview to copy with formatting.
const preview = $('preview');
preview.addEventListener('mousedown', e => { if (e.detail > 1) e.preventDefault(); }); // no word selection on double-click
preview.addEventListener('dblclick', async () => {
  if (!output.text || preview.classList.contains('empty')) return;
  await copy(true);
  preview.classList.add('flash');
  setTimeout(() => preview.classList.remove('flash'), 500);
});

$('preset').addEventListener('change', e => {
  settings.preset = e.target.value;
  chrome.storage.sync.set({ preset: settings.preset });
  update();
});

$('nameFormat').addEventListener('change', e => {
  settings.nameFormat = e.target.value;
  chrome.storage.sync.set({ nameFormat: settings.nameFormat });
  delete overrides.author;   // re-format the author from the data
  update();
});

for (const inp of fields) {
  inp.addEventListener('input', () => {
    const k = inp.dataset.key;
    overrides[k] = inp.value;
    // Remember a corrected journal abbreviation for next time.
    if (k === 'journal' && settings.useAbbrev && data && data.journal) {
      abbrMap[data.journal] = inp.value.trim();
      if (!abbrMap[data.journal]) delete abbrMap[data.journal];
      clearTimeout(saveAbbrTimer);
      saveAbbrTimer = setTimeout(() => chrome.storage.local.set({ abbrMap }), 400);
    }
    update();
  });
}

$('resetEdits').addEventListener('click', () => {
  overrides = {};
  update();
});

async function doLookup() {
  const doi = SC.normalizeDoi($('doi').value);
  if (!doi) { setStatus('DOI を認識できません', 'err'); return; }
  overrides = {};
  const base = data && data.doi === doi ? data : { authors: [], doi };
  await lookupDoi(doi, base);
}
$('lookup').addEventListener('click', doLookup);
$('doi').addEventListener('keydown', e => { if (e.key === 'Enter') doLookup(); });

$('openOptions').addEventListener('click', e => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

init();
