# Z-Library Downloader — extension shell

A Manifest V3 browser extension for z-lib.gd. This first pass is a
**shell**: it records download clicks locally in your browser and shows
them in a toolbar popup. It does not yet re-implement the site's
search, book pages, or the daily-limit gate — those live in the
`premium-ui` prototype (`../zl-analysis/premium-ui`), which will be
brought into this repository as a `webapp/` folder once its parsers
are reused here (see "Next steps").

## Load it unpacked

1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this `extension` folder.
4. Open [z-lib.gd](https://z-lib.gd), click a book's download button,
   then click the extension's toolbar icon to see it in
   *Recent downloads*.

No build step is required: the service worker and popup use native ES
modules, and the content script is a plain classic script.

## What it does today

- **Content script** (`content.js`) — passively observes clicks on
  `a.dlButton` and `a.converterLink` in capture phase and forwards
  metadata (href, `data-book_id`, `data-isbn`, label) to the background
  via `chrome.runtime.sendMessage`. It changes no DOM, so it cannot
  interfere with the site's own delegated handlers.
- **Background service worker** (`background.js`) — routes messages:
  `ZL_RECORD_DOWNLOAD` stores an entry; `ZL_GET_STATE` returns the
  downloads, favorites, and search history. It is stateless (MV3
  service workers can sleep between events); all data lives in
  `chrome.storage.local`.
- **Popup** (`popup.html`, `popup.js`, `popup.css`) — lists the ten
  most recent downloads and links to the Premium UI at
  `http://127.0.0.1:8000` (when the local dev server is running).
- **Storage** (`lib/storage.js`) — an async, injectable-backend
  wrapper over `chrome.storage.local` that mirrors the sync
  `localStorage` semantics of `premium-ui/js/store.js`: the same
  `zl-premium-ui:` key prefix, most-recent-first, de-duplicated,
  capped lists (50 downloads, 100 favorites, 10 history entries).
  An in-memory backend keeps it testable under Node (`npm test` from
  the repository root).

## Privacy notes

The extension requests only the `storage` permission and host access
to `z-lib.gd`. Download clicks are recorded locally — nothing is sent
to a server by this shell, and no credentials are handled yet.

## Next steps

1. Wire `fetchDownloadPage` (from `premium-ui/js/api.js`) into the
   download flow so the app can detect "Daily limit reached" gate
   pages and surface them in the UI.
2. Decide how much of `premium-ui` moves into this repository as a
   `webapp/` folder, and whether its parsers are shared with the
   extension via copy or a small build step.
3. Investigate the `length=0` pass-2 behaviour of the proxy's
   `fetch_remote()` (see `premium-ui/HANDOFF.md`) with status/headers
   logging before deciding if it is benign.
