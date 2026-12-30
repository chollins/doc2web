function buildPage_(doc, src, requestedTab, section, tabLink, loadImage) {
  const tabsById = new Map();
  const sourceTabs = doc.tabs || [];
  const settingsTab = sourceTabs.find(isSettingsTab_);
  const tabs = readTabs_(sourceTabs.filter(tab => !isSettingsTab_(tab)), tabsById);
  if (!tabs.length) return errorPage_('Document unavailable', 'This document has no readable tabs.');
  const selected = requestedTab ? tabsById.get(requestedTab) : tabs[0];
  if (!selected) {
    return errorPage_('Page unavailable', 'This tab may have been removed from the document.', tabLink());
  }

  const context = { src, selected, tabsById, tabLink, loadImage, headings: [], headingCount: 0 };
  const blocks = readBlocks_(selected.content.body?.content, context);
  const firstHeading = context.headings[0];
  const outline = firstHeading?.level === 1 ? context.headings.slice(1) : context.headings;
  const settings = readSettings_(settingsTab, context);
  return {
    title: settings.title || doc.title || 'Published document',
    home: tabLink(),
    tabs,
    tab: selected,
    pageHeading: firstHeading?.level === 1 ? null : selected.title,
    outline,
    blocks,
    settings,
    section: section && context.headings.some(heading => heading.id === section) ? section : null,
    tabLink
  };
}

function readTabs_(items, tabsById) {
  return (items || []).map(item => {
    const properties = item.tabProperties;
    const tab = {
      id: properties.tabId,
      title: properties.title || 'Untitled tab',
      content: item.documentTab || {}
    };
    tabsById.set(tab.id, tab);
    tab.children = readTabs_(item.childTabs, tabsById);
    return tab;
  });
}

function readBlocks_(items, context, inTable = false) {
  const blocks = [];
  const listStack = [];
  for (const element of items || []) {
    const paragraph = element.paragraph;
    const bullet = paragraph?.bullet || paragraph?.paragraphStyle?.bullet;
    if (bullet?.listId) {
      appendListItem_(blocks, listStack, bullet, readRuns_(paragraph.elements, context), context);
      continue;
    }
    listStack.length = 0;
    if (paragraph) {
      const runs = readRuns_(paragraph.elements, context);
      for (const id of paragraph.positionedObjectIds || []) {
        const object = context.selected.content.positionedObjects?.[id]?.positionedObjectProperties?.embeddedObject;
        const image = readImage_(object, context);
        if (image) runs.push(image);
      }
      if (!runs.some(run => run.kind === 'image' || run.text?.trim())) continue;
      const style = paragraph.paragraphStyle;
      const level = Number(/^HEADING_([1-6])$/.exec(style?.namedStyleType)?.[1]);
      if (!inTable && level) {
        const localId = SECTION_ID.test(style.headingId || '') ?
          style.headingId : 'auto-heading-' + ++context.headingCount;
        const id = (context.headingPrefix || '') + localId;
        const text = runs.map(run => run.text || run.alt || '').join('').trim();
        const heading = { id, level, text };
        context.headings.push(heading);
        blocks.push({ kind: 'heading', ...heading, runs });
      } else {
        blocks.push({ kind: 'paragraph', runs, style: style?.namedStyleType });
      }
    } else if (element.table) {
      blocks.push({ kind: 'table', rows: element.table.tableRows.map(row => ({
        header: row.tableRowStyle?.tableHeader === true,
        cells: row.tableCells.map(cell => ({
          rowSpan: cell.tableCellStyle?.rowSpan,
          colSpan: cell.tableCellStyle?.columnSpan,
          blocks: readBlocks_(cell.content, context, true)
        }))
      })) });
    }
  }
  return blocks;
}

function appendListItem_(blocks, stack, bullet, runs, context) {
  const depth = Math.min(bullet.nestingLevel || 0, stack.length);
  stack.length = Math.min(stack.length, depth + 1);
  let list = stack[depth];
  if (list?.id !== bullet.listId) {
    const levels = context.selected.content.lists?.[bullet.listId]?.listProperties?.nestingLevels;
    const level = levels?.[bullet.nestingLevel || 0] || {};
    const types = { DECIMAL: '1', ZERO_DECIMAL: '1', UPPER_ALPHA: 'A',
      ALPHA: 'a', UPPER_ROMAN: 'I', ROMAN: 'i' };
    list = {
      kind: 'list', id: bullet.listId, type: types[level.glyphType] || null,
      start: level.startNumber, items: []
    };
    stack[depth] = list;
    const parentList = stack[depth - 1];
    const parentItem = parentList?.items[parentList.items.length - 1];
    (parentItem?.children || blocks).push(list);
  }
  list.items.push({ runs, children: [] });
}

function readRuns_(elements, context) {
  const runs = [];
  for (const [index, element] of (elements || []).entries()) {
    if (element.textRun) {
      const style = element.textRun.textStyle || {};
      const text = index === elements.length - 1 ?
        element.textRun.content.replace(/\n$/, '') : element.textRun.content;
      runs.push({ kind: 'text', text, bold: style.bold, italic: style.italic,
        underline: style.underline, strike: style.strikethrough, href: readLink_(style.link, context) });
    } else if (element.inlineObjectElement) {
      const objectId = element.inlineObjectElement.inlineObjectId;
      const object = context.selected.content.inlineObjects?.[objectId]?.inlineObjectProperties?.embeddedObject;
      const image = readImage_(object, context);
      if (image) runs.push(image);
    } else if (element.richLink?.richLinkProperties) {
      const link = element.richLink.richLinkProperties;
      runs.push({ kind: 'text', text: link.title || link.uri || '', href: safeLink_(link.uri) });
    } else if (element.person?.personProperties) {
      const person = element.person.personProperties;
      runs.push({ kind: 'text', text: person.name || person.email || '' });
    }
  }
  return runs;
}

function readImage_(object, context) {
  if (!object?.imageProperties) return null;
  return { kind: 'image', source: context.loadImage(object.imageProperties.contentUri),
    alt: object.description || object.title || '' };
}

function readLink_(link, context) {
  if (!link) return null;
  if (link.url) return safeLink_(link.url);
  const heading = link.heading?.id || link.headingId;
  const bookmark = link.bookmark?.id || link.bookmarkId;
  const tab = link.heading?.tabId || link.bookmark?.tabId || link.tabId || context.selected.id;
  if (heading && SECTION_ID.test(heading) && context.tabsById.has(tab)) {
    return tab === context.selected.id ? '#section-' + heading : context.tabLink(tab, heading);
  }
  if (bookmark) {
    return 'https://docs.google.com/document/d/' + encodeURIComponent(context.src) +
      '/edit?tab=' + encodeURIComponent(tab) + '#bookmark=' + encodeURIComponent(bookmark);
  }
  return link.tabId && context.tabsById.has(tab) ? context.tabLink(tab) : null;
}

function safeLink_(url) {
  return typeof url === 'string' && /^(?:https?:\/\/[^\s\\]+|(?:mailto|tel):[^\s\\]+)$/i.test(url) ?
    url : null;
}
