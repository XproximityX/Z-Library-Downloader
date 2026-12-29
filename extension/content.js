/**
 * Passive content script for z-lib.gd pages.
 *
 * This shell deliberately changes no DOM and handles no site forms:
 * it only observes clicks (in capture phase, so the site's own
 * delegated handlers still run normally) and forwards metadata to
 * the background service worker via chrome.runtime messages. That
 * keeps the extension additive — recording a click locally must never
 * get in the way of the browser session that actually downloads files.
 *
 * Loaded as a classic script (no imports/exports) so it works as-is
 * with the content_scripts declaration in manifest.json.
 */

(function () {
  if (window.__zlDownloaderLoaded) return;
  window.__zlDownloaderLoaded = true;

  function sendMessage(message) {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
        chrome.runtime.sendMessage(message, () => {
          // Clear any "message channel closed" noise when the service
          // worker is asleep; there is nothing to do with the response.
          void chrome.runtime.lastError;
        });
      }
    } catch {
      // The page may have been loaded before the extension was enabled.
    }
  }

  function entryFromDownloadButton(link) {
    const text = link.textContent.replace(/\s+/g, ' ').trim();
    return {
      href: link.getAttribute('href') ?? '',
      bookId: link.dataset.book_id ?? '',
      isbn: link.dataset.isbn ?? '',
      label: text.slice(0, 120),
      title: document.title,
    };
  }

  document.addEventListener(
    'click',
    (event) => {
      const downloadLink = event.target.closest?.('a.dlButton');
      if (downloadLink) {
        sendMessage({ type: 'ZL_RECORD_DOWNLOAD', entry: entryFromDownloadButton(downloadLink) });
        return;
      }

      const converterLink = event.target.closest?.('a.converterLink');
      if (converterLink) {
        // The site's own delegated handler POSTs the conversion; this
        // message only records that a format was requested.
        sendMessage({
          type: 'ZL_CONVERSION_CLICKED',
          bookId: converterLink.dataset.book_id ?? '',
          format: converterLink.dataset.format ?? converterLink.textContent.trim(),
        });
      }
    },
    true,
  );
})();
