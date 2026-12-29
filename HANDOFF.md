# Handoff — Z-Library Downloader

This repo is home for the plugin. The `premium-ui` prototype stays
local only, in `../zl-analysis/premium-ui`, and will be retired once
the plugin goes live; its parsers and proxy lessons transfer, but its
code has not yet been merged here as a `webapp/` folder. Detailed
notes live in that folder's `HANDOFF.md` (§1–4); this file is the
plugin-focused checkpoint committed to GitHub.

## Goal:

Download ebooks from z-lib.gd without logging in or owning a premium
account, by recording download clicks locally and making the site's
IP-based daily-limit gate visible instead of leaving it entirely to
your browser session on the site.

## Path:

- **Plugin (GitHub):** `/home/xproximity/Projects/Z-Library/Z-Library-Downloader`
  — load unpacked: `chrome://extensions` → Developer mode → Load
  unpacked → select `extension/`; tests: `npm test`.
- **Prototype (local only):**
  `/home/xproximity/Projects/Z-Library/zl-analysis/premium-ui` —
  `python3 server.py` → http://127.0.0.1:8000; tests:
  `node --test tests/parsers.test.js` and
  `python3 -m unittest discover -s tests -p 'test_*.py'`.

## Done:

- Proxy `server.py` (~287 lines, stdlib only) solves 503 PoW
  interstitials in `fetch_remote()` and fetches search/book pages via
  `/api/fetch`; live probes confirmed pass-2 `length=0` is a real
  HTTP `204` dkey handshake, not a fetch bug.
- Parsers cover search results, book pages, and the download gate —
  `parseDownloadPage` extracts Daily limit reached header, message,
  hint, and `z-btn` actions from fixture `dl-dune.html`; 22 Node tests
  passing.
- Download clicks are recorded locally via `addDownload()` →
  localStorage Recent Downloads (`#/library`), additively: anchors
  still open `${BASE_URL}${book.download}` in a new tab on z-lib.gd.
- MV3 extension shell scaffolded in `extension/` (commit `a5df88c`):
  passive content script records `.dlButton`/`.converterLink` clicks,
  background routes `ZL_RECORD_DOWNLOAD` / `ZL_GET_STATE` over
  `lib/storage.js` (`chrome.storage.local`, same `zl-premium-ui:`
  prefix as `store.js`), popup lists recent downloads; 9 Node tests
  passing.
- Repo cloned locally as a sibling of `zl-analysis` and pushed to
  XproximityX/Z-Library-Downloader (`main`); premium-ui remains local
  only, not yet merged as a `webapp/`.

## Current state / Blocker:

- **Exact file:** `zl-analysis/premium-ui/js/app.js` —
  `attachDownloadHandlers()` (line 166) records clicks via
  `data-download-href`, but does not call `fetchDownloadPage()` from
  `js/api.js` (line 385), which no UI code imports yet.
- **Symptom:** When a user clicks Download, the browser opens
  z-lib.gd directly in a new tab; the proxy, PoW interstitial, and
  gate are handled by the browser session. So the app records a click
  in `#/library` even when a file starts streaming or the Daily limit
  reached gate appears. `fetchDownloadPage` parses gate pages against
  fixtures, but header/message/hint/actions are not yet surfaced (for
  example as a toast or badge) — recording remains additive only.
- **Secondary:** `zl-analysis/premium-ui/server.py` —
  `_extract_set_cookies` drops attributes, so expired `c_time`
  (`Expires=Thu, 01 Jan 1970`) stays `'null'` in the jar; and
  `fetch_remote()` starts with a fresh `cookies={}` each call, so a
  `book_dkey3` issued during one `/api/fetch` call is not carried
  into the next. Both were observed harmless in probes; revisit only
  if chaining `/dl/` requests becomes necessary.

## Relevant files:

Only what is needed next — premium-ui paths are local only:

- `zl-analysis/premium-ui/js/app.js` — download handlers (line 166),
  search results (241–273), book-detail links (314, 334).
- `zl-analysis/premium-ui/js/api.js` — `fetchPage()`,
  `parseDownloadPage()` (329), `fetchDownloadPage()` (385).
- `zl-analysis/premium-ui/server.py` — `_fetch_once()`,
  `fetch_remote()`, `solve_pow()`; only for length=0 / cookie
  follow-ups.
- `Z-Library-Downloader/extension/lib/storage.js` +
  `tests/storage.test.js` — async `chrome.storage.local` mirror of
  `premium-ui/js/store.js`.
- `Z-Library-Downloader/extension/content.js` + `background.js` —
  passive recording in the live browser; popup lists stored downloads.
- `zl-analysis/premium-ui/tests/fixtures/dl-dune.html` (52 KB gate
  page) + `tests/parsers.test.js` — parser fixtures and tests.

## Do not repeat:

- Browser session only: opening links directly handles PoW and the
  gate, but the app learns nothing about whether a download started.
- Proxy-only fetching: `fetch_remote()` handles search/book pages,
  but `/dl/` responses vary by ID (some return the file body on pass
  2, others rotate `book_dkey3`), so an empty non-HTML body is not
  necessarily "still interstitial".
- Recording a click = download started: `addDownload()` is additive
  only; My Library entries appear regardless of streaming, gate, or
  browser session on z-lib.gd.
- Client-side `solvePow` in `js/api.js` is the fallback for static
  servers; keep server-side `solve_pow` primary and do not re-solve
  PoW in the extension yet.
- The gate is app-controlled: the limit counts IP on z-lib.gd
  (more than 5 downloads / 24 hours); signing in apparently removes
  it — the fixture shows Login / Create Account actions only.

## Next step:

One concrete action: in `premium-ui/js/app.js`, import
`fetchDownloadPage` and call it from `attachDownloadHandlers()`
before opening the link, surfacing the gate header/message as a
subtle toast or badge when `isDailyLimit` — with no change to
recording or the existing `target="_blank"` behaviour. Confirm with
the existing parser tests.

Sequence after that:

1. Load the extension unpacked manually and click a download on live
   z-lib.gd; check the popup lists it.
2. Decide whether `parseDownloadPage` semantics should port into the
   extension (copy vs. a small build step), rather than merging
   premium-ui as a `webapp/` now.
3. Only then revisit the `server.py` cookie-expiry / fresh-cookies
   nuance, if chaining `/dl/` requests becomes necessary.

*Process note: if you catch yourself re-reading the same file or
repeating the same check, STOP — update this file's Current state /
Blocker first, then ask how to proceed.*

