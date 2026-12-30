function escapeHtml_(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function renderTheme_(declarations) {
  return declarations?.length ? ' style="' + escapeHtml_(declarations.join(';')) + '"' : '';
}

function renderPage_(view) {
  const escape = escapeHtml_;
  if (view.error) {
    return '<main class="message"><h1>' + escape(view.title) + '</h1><p>' + escape(view.message) +
      '</p>' + (view.home ? '<a href="' + escape(view.home) + '">Open the first page</a>' : '') + '</main>';
  }

  const settings = view.settings;
  return '<a class="skip" href="#main" target="_self">Skip to content</a>' +
    '<header class="site-header"><div class="frame masthead"><a href="' + escape(view.home) +
    '">' + escape(view.title) + '</a></div></header>' +
    '<div class="frame layout"><aside class="sidebar">' +
    '<button class="pages-toggle" type="button" aria-expanded="true" aria-controls="page-nav">' +
    '<span>Pages</span><span class="current-page">' + escape(view.tab.title) + '</span></button>' +
    '<nav id="page-nav" aria-label="Pages"><h2>Pages</h2>' +
    renderExternalLinks_(settings.above) + renderTabs_(view.tabs, view.tab.id, view.tabLink) +
    renderExternalLinks_(settings.below) + '</nav></aside>' +
    '<main class="article" id="main" tabindex="-1"' +
    (view.section ? ' data-section="section-' + escape(view.section) + '"' : '') + '>' +
    renderSharedContent_(settings.header, 'shared-header') +
    (view.pageHeading ? '<h1>' + escape(view.pageHeading) + '</h1>' : '') +
    renderArticle_(view.blocks, view.outline) +
    renderSharedContent_(settings.footer, 'shared-footer') + '</main></div>';
}

function renderExternalLinks_(links) {
  if (!links.length) return '';
  return '<ul class="external-links">' + links.map(link =>
    '<li><a href="' + escapeHtml_(link.href) + '">' + escapeHtml_(link.name) + '</a></li>'
  ).join('') + '</ul>';
}

function renderSharedContent_(blocks, className) {
  return blocks.length ? '<div class="' + className + '">' + blocks.map(renderBlock_).join('') + '</div>' : '';
}

function renderTabs_(tabs, current, tabLink) {
  return '<ul>' + tabs.map(tab => '<li><a href="' + escapeHtml_(tabLink(tab.id)) + '"' +
    (tab.id === current ? ' aria-current="page"' : '') + '>' + escapeHtml_(tab.title) + '</a>' +
    (tab.children.length ? renderTabs_(tab.children, current, tabLink) : '') + '</li>').join('') + '</ul>';
}

function renderArticle_(blocks, outline) {
  let toc = '';
  if (outline.length >= 2) {
    toc = '<nav class="outline" aria-label="On this page"><h2>On this page</h2><ul>' +
      outline.map(item => '<li><a href="#section-' + escapeHtml_(item.id) +
        '" target="_self">' + escapeHtml_(item.text) + '</a></li>').join('') + '</ul></nav>';
  }
  const items = blocks.map(renderBlock_);
  if (!items.length) return '<p>This page is empty.</p>';
  const firstHeading = blocks.findIndex(block => block.kind === 'heading' && block.level === 1);
  items.splice(firstHeading < 0 ? 0 : firstHeading + 1, 0, toc);
  return items.join('');
}

function renderBlock_(block) {
  switch (block.kind) {
    case 'heading': {
      const tag = 'h' + block.level;
      return '<' + tag + ' id="section-' + escapeHtml_(block.id) + '" tabindex="-1">' +
        renderRuns_(block.runs) + '</' + tag + '>';
    }
    case 'paragraph': {
      const classes = { TITLE: ' class="doc-title"', SUBTITLE: ' class="subtitle"' };
      return '<p' + (classes[block.style] || '') + '>' + renderRuns_(block.runs) + '</p>';
    }
    case 'list': {
      const tag = block.type ? 'ol' : 'ul';
      const start = Number.isInteger(block.start) && block.start > 0 ? ' start="' + block.start + '"' : '';
      return '<' + tag + (block.type ? ' type="' + block.type + '"' + start : '') + '>' +
        block.items.map(item => '<li>' + renderRuns_(item.runs) +
          item.children.map(renderBlock_).join('') + '</li>').join('') + '</' + tag + '>';
    }
    case 'table':
      return '<div class="table-scroll" role="region" aria-label="Table" tabindex="0"><table><tbody>' +
        block.rows.map(row => '<tr>' + row.cells.map(cell => renderCell_(cell, row.header)).join('') + '</tr>').join('') +
        '</tbody></table></div>';
    default:
      return '';
  }
}

function renderCell_(cell, header) {
  const tag = header ? 'th' : 'td';
  const colspan = Number.isInteger(cell.colSpan) && cell.colSpan > 1 ? ' colspan="' + cell.colSpan + '"' : '';
  const rowspan = Number.isInteger(cell.rowSpan) && cell.rowSpan > 1 ? ' rowspan="' + cell.rowSpan + '"' : '';
  const scope = header && !colspan && !rowspan ? ' scope="col"' : '';
  return '<' + tag + scope + colspan + rowspan + '>' + cell.blocks.map(renderBlock_).join('') + '</' + tag + '>';
}

function renderRuns_(runs) {
  return runs.map(run => {
    if (run.kind === 'image') {
      if (!run.source) return '<span class="image-note">' + escapeHtml_(run.alt || 'Image unavailable') + '</span>';
      return '<img src="' + escapeHtml_(run.source) + '" alt="' + escapeHtml_(run.alt) + '" decoding="async">';
    }
    let text = escapeHtml_(run.text).replace(/\n/g, '<br>');
    if (run.bold) text = '<strong>' + text + '</strong>';
    if (run.italic) text = '<em>' + text + '</em>';
    if (run.underline && !run.href) text = '<u>' + text + '</u>';
    if (run.strike) text = '<s>' + text + '</s>';
    if (run.href) {
      const target = run.href.startsWith('#') ? ' target="_self"' : '';
      text = '<a href="' + escapeHtml_(run.href) + '"' + target + '>' + text + '</a>';
    }
    return text;
  }).join('');
}
