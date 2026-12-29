# Z-Library-Downloader

Tools for discovering and downloading ebooks from
[z-lib.gd](https://z-lib.gd), without needing to log in or own a
premium account. The goal is to record download activity locally in
the browser and make the site's daily-limit gate visible, instead of
leaving it entirely to your browser session on the site.

## Repository layout

- `extension/` — a Manifest V3 browser extension shell (load it
  unpacked; see `extension/README.md`). It passively records download
  clicks on z-lib.gd and shows them in a toolbar popup.
- `webapp/` — planned home for the `premium-ui` prototype (a
  stdlib-only Python proxy plus vanilla-JS frontend). The prototype
  currently lives locally under `../zl-analysis/premium-ui` until it
  is merged here.

## Development

```bash
npm test   # node --test tests/*.test.js (storage module tests)
```

The extension has no build step; the Premium UI prototype is served
with `python3 server.py` from its own folder.
