/**
 * Async local state for the Z-Library Downloader extension.
 *
 * Mirrors the sync `localStorage` semantics of
 * `premium-ui/js/store.js` (same `zl-premium-ui:` key prefix, most-recent
 * first, de-duplicated, capped lists) but on top of the async
 * `chrome.storage.local` API used by MV3 service workers and popups.
 *
 * The storage backend is injectable, so this module runs unchanged in:
 *   - a background service worker / popup (default chrome backend)
 *   - Node tests (in-memory backend)
 *
 * The in-memory backend is cached per module instance, so two
 * `createStorage()` calls without arguments share it in Node; in a real
 * extension both contexts use the browser's `chrome.storage.local`,
 * which is shared between them regardless.
 */

export const PREFIX = 'zl-premium-ui:';

const MAX_DOWNLOADS = 50;
const MAX_FAVORITES = 100;
const MAX_HISTORY = 10;

function safeCopy(value) {
  if (value === undefined) return value;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return value;
  }
}

/** A promise-based backend backed by a plain Map. Intended for tests. */
export function createMemoryBackend() {
  const entries = new Map();
  return {
    async get(keys) {
      const result = {};
      for (const key of keys) {
        if (entries.has(key)) result[key] = safeCopy(entries.get(key));
      }
      return result;
    },
    async set(pairs) {
      for (const [key, value] of Object.entries(pairs)) {
        entries.set(key, safeCopy(value));
      }
    },
  };
}

function promisify(fn, thisArg) {
  return (...args) =>
    new Promise((resolve, reject) => {
      try {
        const maybePromise = fn.apply(thisArg, [...args, (result) => resolve(result)]);
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.then(resolve).catch(reject);
        }
      } catch (error) {
        reject(error);
      }
    });
}

/**
 * Wrap a `chrome.storage.local`-shaped API (callback- or promise-based)
 * in the promise-based { get(keys), set(pairs) } backend shape.
 */
export function createChromeStorageBackend(localApi) {
  if (!localApi || typeof localApi.get !== 'function' || typeof localApi.set !== 'function') {
    throw new TypeError('createChromeStorageBackend expects a chrome.storage.local-shaped object');
  }
  const get = promisify(localApi.get, localApi);
  const set = promisify(localApi.set, localApi);
  return {
    async get(keys) {
      const result = await get(keys);
      return result ?? {};
    },
    async set(pairs) {
      await set(pairs);
    },
  };
}

let cachedMemoryBackend = null;

function defaultBackend() {
  if (typeof globalThis.chrome?.storage?.local === 'object') {
    return createChromeStorageBackend(globalThis.chrome.storage.local);
  }
  if (!cachedMemoryBackend) cachedMemoryBackend = createMemoryBackend();
  return cachedMemoryBackend;
}

/** Create a storage facade over `backend` (defaults to chrome, else memory). */
export function createStorage(backend = defaultBackend()) {
  async function read(key, fallback) {
    const result = await backend.get([`${PREFIX}${key}`]);
    const value = result[`${PREFIX}${key}`];
    return safeCopy(value === undefined ? fallback : value);
  }

  async function write(key, value) {
    await backend.set({ [`${PREFIX}${key}`]: safeCopy(value) });
  }

  /* Downloads ---------------------------------------------------------- */

  async function loadDownloads() {
    const downloads = await read('downloads', []);
    return Array.isArray(downloads) ? downloads : [];
  }

  /**
   * Record a download locally (called when a book's download button is
   * clicked, before the visitor continues to z-lib.gd). Most recent
   * first, de-duplicated by href, capped at 50 entries.
   */
  async function addDownload(entry) {
    const downloads = (await loadDownloads()).filter((item) => item.href !== entry.href);
    downloads.unshift({ ...entry, date: entry.date ?? new Date().toISOString() });
    await write('downloads', downloads.slice(0, MAX_DOWNLOADS));
    return downloads;
  }

  async function clearDownloads() {
    await write('downloads', []);
  }

  /* Favorites ---------------------------------------------------------- */

  async function loadFavorites() {
    const favorites = await read('favorites', []);
    return Array.isArray(favorites) ? favorites : [];
  }

  async function isFavorite(id) {
    return (await loadFavorites()).some(
      (item) => String(item?.id ?? item) === String(id),
    );
  }

  /**
   * Toggle a book (a full entry or just an id); resolves to whether it
   * is favorited afterwards.
   */
  async function toggleFavorite(bookOrId) {
    const isObject = typeof bookOrId === 'object' && bookOrId !== null;
    const key = String(isObject ? bookOrId.id : bookOrId);
    const favorites = await loadFavorites();
    const index = favorites.findIndex((item) => String(item?.id ?? item) === key);
    if (index === -1) {
      favorites.unshift(isObject ? bookOrId : { id: key });
    } else {
      favorites.splice(index, 1);
    }
    await write('favorites', favorites.slice(0, MAX_FAVORITES));
    return index === -1;
  }

  /* Search history ------------------------------------------------------ */

  async function loadHistory() {
    const history = await read('history', []);
    return Array.isArray(history) ? history : [];
  }

  /** Remember a search query; most recent first, case-insensitive de-dup. */
  async function addHistory(query) {
    const trimmed = typeof query === 'string' ? query.trim() : '';
    if (!trimmed) return loadHistory();
    const history = (await loadHistory()).filter(
      (item) => String(item).toLowerCase() !== trimmed.toLowerCase(),
    );
    history.unshift(trimmed);
    await write('history', history.slice(0, MAX_HISTORY));
    return history;
  }

  return {
    loadDownloads,
    addDownload,
    clearDownloads,
    loadFavorites,
    isFavorite,
    toggleFavorite,
    loadHistory,
    addHistory,
  };
}

/** Shared facade used by background.js and popup.js. */
export const defaultStorage = createStorage();

