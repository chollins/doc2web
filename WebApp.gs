const APPROVED_SOURCES = 'PUBLISHED_DOC_IDS';
const DOC_CACHE_TTL = 'DOC_CACHE_TTL_SECONDS';
const DEFAULT_CACHE_TTL = 60;
const MAX_CACHE_TTL = 600;
const CACHE_VALUE_LIMIT = 100000;
const SOURCE_ID = /^[A-Za-z0-9_-]{1,200}$/;
const TAB_ID = /^[A-Za-z0-9._-]{1,200}$/;
const SECTION_ID = /^[A-Za-z0-9._-]{1,200}$/;

function doGet(event) {
  let view;
  try {
    view = loadPage_(event?.parameters || {});
  } catch (error) {
    console.error('A published Google Doc could not be rendered.');
    view = errorPage_('Page unavailable', 'This page could not be loaded. Try again or contact the person who shared the link.');
  }

  const template = HtmlService.createTemplateFromFile('Index');
  template.theme = renderTheme_(view.settings?.theme);
  template.view = renderPage_(view);
  return template.evaluate()
    .setTitle(view.error ? view.title : view.tab.title + ' | ' + view.title)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function loadPage_(params) {
  const src = requestValue_(params, 'src', SOURCE_ID, null);
  const requestedTab = requestValue_(params, 'tab', TAB_ID, undefined);
  const section = requestValue_(params, 'section', SECTION_ID, undefined);
  if (src === null) {
    return errorPage_('Open a published document', 'Use the website link shared by the document’s publisher.');
  }
  const properties = PropertiesService.getScriptProperties();
  if (src === false || requestedTab === false || section === false || !approvedSource_(src, properties)) {
    return errorPage_('Page unavailable', 'Check the link or contact the person who shared it.');
  }

  const doc = readSourceDocument_(src, documentCacheTtl_(properties.getProperty(DOC_CACHE_TTL)));
  const base = ScriptApp.getService().getUrl();
  const tabLink = (tabId, sectionId) => base + '?src=' + encodeURIComponent(src) +
    (tabId ? '&tab=' + encodeURIComponent(tabId) : '') +
    (sectionId ? '&section=' + encodeURIComponent(sectionId) : '');
  return buildPage_(doc, src, requestedTab, section, tabLink, createImageLoader_());
}

function requestValue_(params, key, pattern, missing) {
  if (!Object.prototype.hasOwnProperty.call(params, key)) return missing;
  const values = params[key];
  return Array.isArray(values) && values.length === 1 && typeof values[0] === 'string' &&
    pattern.test(values[0]) ? values[0] : false;
}

function approvedSource_(src, properties) {
  const setting = properties.getProperty(APPROVED_SOURCES) || '';
  return setting.split(/[\s,]+/).includes(src);
}

function documentCacheTtl_(value) {
  const setting = value?.trim() || '';
  const seconds = Number(setting);
  return /^\d+$/.test(setting) && seconds <= MAX_CACHE_TTL ? seconds : DEFAULT_CACHE_TTL;
}

function readSourceDocument_(src, ttl) {
  // Include the TTL so a change to Script Properties takes effect on the next request.
  const key = 'published-doc:v1:' + ttl + ':' + src;
  let cache;
  if (ttl > 0) {
    try {
      cache = CacheService.getScriptCache();
      const entry = cache.get(key);
      if (entry) {
        const blob = Utilities.newBlob(Utilities.base64Decode(entry), 'application/x-gzip');
        return JSON.parse(Utilities.ungzip(blob).getDataAsString('UTF-8'));
      }
    } catch (error) {
      // Cache failures and unreadable entries are recoverable by fetching the source.
    }
  }

  const doc = Docs.Documents.get(src, {
    includeTabsContent: true,
    suggestionsViewMode: 'PREVIEW_WITHOUT_SUGGESTIONS'
  });
  if (cache) {
    try {
      const compressed = Utilities.gzip(Utilities.newBlob(JSON.stringify(doc)));
      const entry = Utilities.base64Encode(compressed.getBytes());
      if (entry.length <= CACHE_VALUE_LIMIT) cache.put(key, entry, ttl);
    } catch (error) {
      // A cache write failure should never prevent serving the document.
    }
  }
  return doc;
}

function errorPage_(title, message, home) {
  return { error: true, title, message, home };
}

function createImageLoader_() {
  const cache = new Map();
  const maxImageBytes = 768 * 1024;
  let bytesRemaining = 2 * 1024 * 1024;
  let fetchesRemaining = 16;
  return function loadImage(uri) {
    if (cache.has(uri)) return cache.get(uri);
    if (typeof uri !== 'string' ||
        !/^https:\/\/(?:[a-z0-9-]+\.)+googleusercontent\.com\/[^\s\\]+$/i.test(uri) ||
        fetchesRemaining === 0 || bytesRemaining === 0) return null;

    fetchesRemaining--;
    let source = null;
    try {
      const response = UrlFetchApp.fetch(uri, {
        followRedirects: false,
        muteHttpExceptions: true
      });
      if (response.getResponseCode() === 200) {
        const blob = response.getBlob();
        const type = blob.getContentType()?.toLowerCase();
        if (['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(type)) {
          const bytes = blob.getBytes();
          if (bytes.length > 0 && bytes.length <= Math.min(maxImageBytes, bytesRemaining)) {
            bytesRemaining -= bytes.length;
            source = 'data:' + type + ';base64,' + Utilities.base64Encode(bytes);
          }
        }
      }
    } catch (error) {
      // Temporary Docs image URLs can contain authorization. Keep them out of logs and HTML.
    }
    cache.set(uri, source);
    return source;
  };
}
