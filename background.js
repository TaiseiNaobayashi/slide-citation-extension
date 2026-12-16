'use strict';
// Toolbar icon double click: the first click opens the popup and the second click closes it again.
// A popup that closes within DOUBLE_CLICK_MS of opening is therefore taken as a double click,
// and the citation is copied directly.

importScripts('format.js', 'extract.js');

const DOUBLE_CLICK_MS = 600;

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== 'popup') return;
  const openedAt = Date.now();
  let tabId = null;
  port.onMessage.addListener(msg => { if (msg && msg.tabId) tabId = msg.tabId; });
  port.onDisconnect.addListener(async () => {
    if (Date.now() - openedAt > DOUBLE_CLICK_MS) return;
    const tab = tabId
      ? await chrome.tabs.get(tabId).catch(() => null)
      : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
    if (tab) copyCitation(tab);
  });
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'copy-citation' && tab) copyCitation(tab);
});

async function copyCitation(tab) {
  setBadge(tab.id, '…', '#6e7781', 0);
  const settings = await chrome.storage.sync.get(SC.DEFAULTS);
  const { abbrMap } = await chrome.storage.local.get({ abbrMap: {} });

  let meta = { url: tab.url };
  let scriptable = true;
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractFromPage });
    if (res && res.result) meta = res.result;
  } catch (e) {
    scriptable = false;   // chrome:// pages, the PDF viewer, the Web Store …
  }
  if (!meta.url) meta.url = tab.url;

  let data = SC.fromMeta(meta);
  if (settings.useCrossref && data.doi) data = SC.merge(data, await SC.fetchCrossref(data.doi));

  if (!SC.hasData(data)) {
    setBadge(tab.id, '!', '#cf222e');
    if (scriptable) toast(tab.id, '論文情報が見つかりませんでした（アイコンを1回クリックすると DOI を入力できます）', false);
    return;
  }

  const out = SC.render(SC.templateFor(settings), SC.buildValues(data, settings, abbrMap, {}), settings);
  const ok = await writeClipboard(out, settings.copyRich);
  setBadge(tab.id, ok ? '✓' : '×', ok ? '#1a7f37' : '#cf222e');
  if (scriptable) toast(tab.id, ok ? `コピーしました: ${out.text}` : 'コピーに失敗しました', ok);
}

function setBadge(tabId, text, color, clearAfterMs = 2000) {
  chrome.action.setBadgeBackgroundColor({ tabId, color }).catch(() => {});
  chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  if (clearAfterMs) setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {}), clearAfterMs);
}

function toast(tabId, message, ok) {
  chrome.scripting.executeScript({ target: { tabId }, func: showToast, args: [message, ok] }).catch(() => {});
}

// Injected into the page.
function showToast(message, ok) {
  const id = '__slide_citation_toast__';
  const old = document.getElementById(id);
  if (old) old.remove();
  const host = document.createElement('div');
  host.id = id;
  host.style.cssText = 'all:initial;position:fixed;top:16px;right:16px;z-index:2147483647;';
  const box = document.createElement('div');
  box.textContent = message;
  box.style.cssText = 'font:13px/1.5 system-ui,-apple-system,"Segoe UI","Yu Gothic UI",sans-serif;color:#fff;' +
    `background:${ok ? '#1a7f37' : '#cf222e'};padding:10px 14px;border-radius:8px;` +
    'box-shadow:0 4px 16px rgba(0,0,0,.25);max-width:440px;opacity:0;transition:opacity .2s;';
  host.attachShadow({ mode: 'open' }).appendChild(box);
  document.documentElement.appendChild(host);
  requestAnimationFrame(() => { box.style.opacity = '1'; });
  setTimeout(() => { box.style.opacity = '0'; setTimeout(() => host.remove(), 300); }, 2500);
}

// Service workers have no clipboard access, so the copy happens in an offscreen document.
let creatingOffscreen = null;
async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  creatingOffscreen = creatingOffscreen || chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['CLIPBOARD'],
    justification: 'Copy the citation to the clipboard'
  });
  try { await creatingOffscreen; } finally { creatingOffscreen = null; }
}

async function writeClipboard(out, rich) {
  try {
    await ensureOffscreen();
    const r = await chrome.runtime.sendMessage({ target: 'offscreen', type: 'copy', text: out.text, html: rich ? out.html : '' });
    return !!(r && r.ok);
  } catch (e) {
    return false;
  }
}
