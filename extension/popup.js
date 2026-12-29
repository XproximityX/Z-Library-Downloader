/**
 * Toolbar popup. Reads local state directly through lib/storage.js
 * (extension pages have chrome.storage.local access) and renders the
 * most recent download clicks recorded by the content script.
 */

import { defaultStorage } from './lib/storage.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

async function render() {
  const list = document.getElementById('downloads-list');
  const empty = document.getElementById('downloads-empty');
  if (!list || !empty) return;

  const downloads = await defaultStorage.loadDownloads();
  empty.hidden = downloads.length > 0;
  list.innerHTML = downloads
    .slice(0, 10)
    .map(
      (download) => `<li>
        <a href="${escapeHtml(download.href)}" target="_blank" rel="noopener">
          ${escapeHtml(download.label || download.title || download.href)}
        </a>
        <span class="download-list__meta">${escapeHtml(download.date ?? '')}</span>
      </li>`,
    )
    .join('');
}

document.getElementById('clear-downloads')?.addEventListener('click', async () => {
  await defaultStorage.clearDownloads();
  await render();
});

render();
