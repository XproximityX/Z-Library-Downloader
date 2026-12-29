/**
 * Background service worker (MV3).
 *
 * Routes messages between the passive content scripts (content.js) and
 * anything else that needs local state. MV3 service workers can sleep
 * between events, so this module is deliberately stateless: all data
 * lives in chrome.storage.local via lib/storage.js, and every message
 * handler either answers synchronously or returns `true` to keep the
 * message channel open for an asynchronous `sendResponse` call.
 */

import { defaultStorage } from './lib/storage.js';

chrome.runtime.onInstalled.addListener(() => {
  // Placeholder for first-run defaults; storage keys are created lazily
  // by lib/storage.js on first write.
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message.type !== 'string') return false;

  switch (message.type) {
    case 'ZL_RECORD_DOWNLOAD': {
      if (!message.entry || typeof message.entry.href !== 'string') {
        sendResponse({ ok: true });
        return false;
      }
      defaultStorage
        .addDownload(message.entry)
        .then((downloads) => sendResponse({ ok: true, downloads }))
        .catch((error) => sendResponse({ ok: true, error: String(error) }));
      return true; // asynchronous response
    }

    case 'ZL_GET_STATE': {
      Promise.all([
        defaultStorage.loadDownloads(),
        defaultStorage.loadFavorites(),
        defaultStorage.loadHistory(),
      ])
        .then(([downloads, favorites, history]) =>
          sendResponse({ downloads, favorites, history }),
        )
        .catch((error) => sendResponse({ downloads: [], favorites: [], history: [], error: String(error) }));
      return true; // asynchronous response
    }

    default:
      return false;
  }
});
