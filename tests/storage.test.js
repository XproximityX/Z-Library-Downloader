import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createChromeStorageBackend,
  createMemoryBackend,
  createStorage,
} from '../extension/lib/storage.js';

function freshStorage() {
  return createStorage(createMemoryBackend());
}

test('loadDownloads returns [] before anything is stored', async () => {
  assert.deepEqual(await freshStorage().loadDownloads(), []);
});

test('addDownload prepends entries and stamps a date', async () => {
  const storage = freshStorage();
  await storage.addDownload({ href: '/dl/first' });
  const downloads = await storage.addDownload({ href: '/dl/second' });
  assert.equal(downloads[0].href, '/dl/second');
  assert.equal(downloads[1].href, '/dl/first');
  assert.equal(typeof downloads[0].date, 'string');
});

test('addDownload de-duplicates by href, most recent first', async () => {
  const storage = freshStorage();
  await storage.addDownload({ href: '/dl/same', label: 'old' });
  const downloads = await storage.addDownload({ href: '/dl/same', label: 'new' });
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].label, 'new');
});

test('addDownload caps the list at 50 entries', async () => {
  const storage = freshStorage();
  for (let i = 0; i < 55; i += 1) {
    await storage.addDownload({ href: `/dl/book-${i}` });
  }
  const downloads = await storage.loadDownloads();
  assert.equal(downloads.length, 50);
  assert.equal(downloads[0].href, '/dl/book-54');
});

test('clearDownloads empties the stored list', async () => {
  const storage = freshStorage();
  await storage.addDownload({ href: '/dl/one' });
  await storage.clearDownloads();
  assert.deepEqual(await storage.loadDownloads(), []);
});

test('toggleFavorite adds then removes a book by id', async () => {
  const storage = freshStorage();
  assert.equal(await storage.toggleFavorite({ id: 'abc', title: 'Dune' }), true);
  assert.equal(await storage.isFavorite('abc'), true);
  assert.equal(await storage.toggleFavorite('abc'), false);
  assert.equal(await storage.isFavorite('abc'), false);
});

test('addHistory de-duplicates case-insensitively and caps at 10', async () => {
  const storage = freshStorage();
  for (let i = 0; i < 12; i += 1) {
    await storage.addHistory(`query-${i}`);
  }
  await storage.addHistory('QUERY-0');
  const history = await storage.loadHistory();
  assert.equal(history.length, 10);
  assert.equal(history[0], 'QUERY-0');
  assert.deepEqual(await freshStorage().addHistory('   '), []);
});

test('chrome backend wraps a callback-style chrome.storage.local', async () => {
  const entries = new Map();
  const localApi = {
    get(keys, callback) {
      const result = {};
      for (const key of keys) {
        if (entries.has(key)) result[key] = entries.get(key);
      }
      callback(result);
    },
    set(pairs, callback) {
      for (const [key, value] of Object.entries(pairs)) entries.set(key, value);
      callback();
    },
  };
  const storage = createStorage(createChromeStorageBackend(localApi));
  await storage.addDownload({ href: '/dl/remote' });
  assert.equal((await storage.loadDownloads())[0].href, '/dl/remote');
});

test('chrome backend wraps a promise-style chrome.storage.local', async () => {
  const entries = new Map();
  const localApi = {
    get(keys) {
      const result = {};
      for (const key of keys) {
        if (entries.has(key)) result[key] = entries.get(key);
      }
      return Promise.resolve(result);
    },
    set(pairs) {
      for (const [key, value] of Object.entries(pairs)) entries.set(key, value);
      return Promise.resolve();
    },
  };
  const storage = createStorage(createChromeStorageBackend(localApi));
  await storage.addDownload({ href: '/dl/promise' });
  assert.equal((await storage.loadDownloads())[0].href, '/dl/promise');
});
