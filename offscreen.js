'use strict';
// Writes text (and optionally HTML) to the clipboard for the background service worker.

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target !== 'offscreen' || msg.type !== 'copy') return;
  sendResponse({ ok: copy(msg.text || '', msg.html || '') });
});

function copy(text, html) {
  const onCopy = e => {
    e.preventDefault();
    e.clipboardData.setData('text/plain', text);
    if (html) e.clipboardData.setData('text/html', html);
  };
  const buf = document.getElementById('buffer');
  buf.value = text;
  buf.select();
  document.addEventListener('copy', onCopy);
  try {
    return document.execCommand('copy');
  } finally {
    document.removeEventListener('copy', onCopy);
  }
}
