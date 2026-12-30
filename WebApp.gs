const APPROVED_SOURCES = 'PUBLISHED_DOC_IDS';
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
  if (src === false || requestedTab === false || section === false || !approvedSource_(src)) {
    return errorPage_('Page unavailable', 'Check the link or contact the person who shared it.');
  }

  const doc = Docs.Documents.get(src, {
    includeTabsContent: true,
    suggestionsViewMode: 'PREVIEW_WITHOUT_SUGGESTIONS'
  });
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

function approvedSource_(src) {
  const setting = PropertiesService.getScriptProperties().getProperty(APPROVED_SOURCES) || '';
  return setting.split(/[\s,]+/).includes(src);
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
