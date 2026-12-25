const assert = require('node:assert/strict');
const test = require('node:test');
const { documentFixture } = require('./fixture.cjs');
const { buildHarness } = require('./harness.cjs');

test('rejects missing, malformed, duplicate and unapproved sources before reading Docs', () => {
  const app = buildHarness();
  assert.equal(app.render().title, 'Open a published document');
  for (const params of [
    { src: ['unapproved'] }, { src: ['https://docs.google.com/document/d/fixture'] },
    { src: ['fixture', 'unapproved'] }, { src: ['fixture'], tab: ['t.0', 't.child'] },
    { src: ['fixture'], section: ['#invalid'] }
  ]) {
    assert.equal(app.render(params).title, 'Page unavailable');
  }
  assert.deepEqual(app.reads, []);
});

test('renders tab navigation, section links, rich content and accessible table headers', () => {
  const app = buildHarness();
  const { html, title } = app.render({ src: ['fixture'] });
  assert.equal(title, 'Overview | Publishing fixture');
  assert.match(html, /aria-current="page">Overview/);
  assert.match(html, /src=fixture&amp;tab=t.child/);
  assert.match(html, /href="#section-h.details" target="_self"/);
  assert.match(html, /<em><strong>Bold and italic<\/strong><\/em>/);
  assert.match(html, /<ol type="1" start="3"><li>Numbered<ul><li>Nested/);
  assert.match(html, /<th scope="col"><p>Name<\/p><\/th>/);
  assert.match(html, /<td colspan="2"><p>Spanning value/);
  assert.match(html, /&lt;script&gt;unsafe\(\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /javascript:|image\/png;base64|Nested tab content/);
  assert.deepEqual(app.downloads, []);
});

test('renders a deep-linked nested tab and embeds authorized images without exposing temporary URLs', () => {
  const app = buildHarness();
  const { html, title } = app.render({ src: ['fixture'], tab: ['t.child'], section: ['h.child'] });
  assert.equal(title, 'Child page | Publishing fixture');
  assert.match(html, /data-section="section-h.child"/);
  assert.match(html, /aria-current="page">Child page/);
  assert.match(html, /src="data:image\/png;base64,[^"]+" alt="An example image"/);
  assert.equal(app.downloads.length, 1);
  assert.match(html, /Image omitted/);
  assert.doesNotMatch(html, /googleusercontent\.com|untrusted\.test/);
  assert.equal(app.render({ src: ['fixture'], tab: ['t.unknown'] }).title, 'Page unavailable');
});

test('reads new source content on each request', () => {
  const doc = documentFixture();
  const app = buildHarness({ doc });
  app.render({ src: ['fixture'] });
  doc.title = 'Updated title';
  assert.equal(app.render({ src: ['fixture'] }).title, 'Overview | Updated title');
  assert.deepEqual(app.reads, ['fixture', 'fixture']);
});

test('restricts image fetching to temporary Google content URLs', () => {
  const app = buildHarness();
  for (const url of [
    'http://lh3.googleusercontent.com/docs/image',
    'https://lh3.googleusercontent.com.untrusted.test/docs/image',
    'https://lh3.googleusercontent.com@untrusted.test/docs/image',
    'https://lh3.googleusercontent.com\\@untrusted.test/docs/image',
    'https://169.254.169.254/docs/image'
  ]) assert.equal(app.loadImage(url), null);
  assert.deepEqual(app.downloads, []);
});
