const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { gzipSync, gunzipSync } = require('node:zlib');
const { documentFixture, pixel } = require('./fixture.cjs');

function buildHarness({ doc = documentFixture(), base = 'https://example.test/exec',
  properties = { PUBLISHED_DOC_IDS: 'fixture, approved-sample' } } = {}) {
  const reads = [];
  const downloads = [];
  const cacheEntries = new Map();
  let now = 0;
  const newBlob = data => ({
    getBytes: () => Buffer.from(data),
    getDataAsString: () => Buffer.from(data).toString('utf8')
  });
  const context = vm.createContext({
    console,
    PropertiesService: {
      getScriptProperties: () => ({ getProperty: key => properties[key] ?? null })
    },
    CacheService: {
      getScriptCache: () => ({
        get(key) {
          const item = cacheEntries.get(key);
          return item?.expires > now ? item.value : null;
        },
        put(key, value, seconds) {
          cacheEntries.set(key, { value, expires: now + seconds });
        }
      })
    },
    Docs: { Documents: { get(id, options) {
      reads.push(id);
      assert.equal(options.includeTabsContent, true);
      assert.equal(options.suggestionsViewMode, 'PREVIEW_WITHOUT_SUGGESTIONS');
      return doc;
    } } },
    ScriptApp: { getService: () => ({ getUrl: () => base }) },
    UrlFetchApp: { fetch(uri, options) {
      downloads.push(uri);
      assert.equal(options.followRedirects, false);
      assert.equal(options.headers, undefined);
      return { getResponseCode: () => 200, getBlob: () => ({
        getContentType: () => 'image/png', getBytes: () => Buffer.from(pixel, 'base64')
      }) };
    } },
    Utilities: {
      newBlob,
      base64Encode: bytes => Buffer.from(bytes).toString('base64'),
      base64Decode: value => Buffer.from(value, 'base64'),
      gzip: blob => newBlob(gzipSync(blob.getBytes())),
      ungzip: blob => newBlob(gunzipSync(blob.getBytes()))
    },
    HtmlService: {
      createTemplateFromFile(name) {
        const template = fs.readFileSync(path.join(__dirname, '..', name + '.html'), 'utf8');
        return { evaluate() {
          const output = {
            html: template.replace('<?!= theme ?>', () => this.theme)
              .replace('<?!= view ?>', () => this.view),
            setTitle(title) { this.title = title; return this; },
            addMetaTag(name, value) {
              this.html = this.html.replace('<head>', '<head><meta name="' + name +
                '" content="' + value + '">');
              return this;
            }
          };
          return output;
        } };
      }
    }
  });
  for (const file of ['WebApp.gs', 'Document.gs', 'Settings.gs', 'Presentation.gs']) {
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    vm.runInContext(source, context, { filename: file });
  }

  return {
    reads, downloads, cacheEntries,
    advanceTime: seconds => { now += seconds; },
    render: (params = {}) => context.doGet({ parameters: params }),
    loadImage: uri => context.createImageLoader_()(uri)
  };
}

module.exports = { buildHarness };
