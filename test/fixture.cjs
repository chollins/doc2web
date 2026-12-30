const pixel = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGMQigv4DwADBgHAudwvHgAAAABJRU5ErkJggg==';

function text(content, textStyle) {
  return { textRun: { content, textStyle } };
}

function paragraph(content, paragraphStyle, bullet) {
  return { paragraph: {
    elements: typeof content === 'string' ? [text(content)] : content, paragraphStyle, bullet
  } };
}

function heading(content, level, id) {
  return paragraph(content, { namedStyleType: 'HEADING_' + level, headingId: id });
}

function image(objectId) {
  return { inlineObjectElement: { inlineObjectId: objectId } };
}

function imageObject(uri, description) {
  return { inlineObjectProperties: { embeddedObject: {
    description, imageProperties: { contentUri: uri }
  } } };
}

function cell(content, columnSpan = 1) {
  return { content: [paragraph(content)], tableCellStyle: { columnSpan } };
}

function documentFixture() {
  const child = {
    tabProperties: { tabId: 't.child', title: 'Child page' },
    documentTab: {
      body: { content: [
        heading('Child page', 1, 'h.child'), paragraph('Nested tab content'),
        paragraph([image('safe'), image('safe'), image('untrusted')])
      ] },
      inlineObjects: {
        safe: imageObject('https://lh3.googleusercontent.com/docs/example', 'An example image'),
        untrusted: imageObject('https://untrusted.test/image', 'Image omitted')
      }
    }
  };

  return {
    title: 'Publishing fixture',
    tabs: [{
      tabProperties: { tabId: 't.0', title: 'Overview' },
      childTabs: [child],
      documentTab: {
        lists: { a: { listProperties: { nestingLevels: [
          { glyphType: 'DECIMAL', startNumber: 3 }, { glyphType: 'NONE' }
        ] } } },
        body: { content: [
          heading('Overview', 1, 'h.overview'),
          paragraph([text('Bold and italic', { bold: true, italic: true })]),
          paragraph([text('<script>unsafe()</script>', { link: { url: 'javascript:unsafe()' } })]),
          paragraph([text('Visit the child page', { link: { heading: { id: 'h.child', tabId: 't.child' } } })]),
          heading('Details', 2, 'h.details'),
          paragraph('Numbered', {}, { listId: 'a' }), paragraph('Nested', {}, { listId: 'a', nestingLevel: 1 }),
          heading('Reference', 2, 'h.reference'),
          { table: { tableRows: [
            { tableRowStyle: { tableHeader: true }, tableCells: [cell('Name'), cell('Location')] },
            { tableCells: [cell('Spanning value', 2)] }
          ] } }
        ] }
      }
    }]
  };
}

function documentWithSettings() {
  const doc = documentFixture();
  const table = rows => ({ table: { tableRows: rows.map(values => ({ tableCells: values.map(value => cell(value)) })) } });
  doc.tabs.unshift({
    tabProperties: { tabId: 't.settings', title: 'Site settings' },
    childTabs: [{ tabProperties: { tabId: 't.notes', title: 'Editorial notes' } }],
    documentTab: { body: { content: [
      heading('Design', 1),
      table([
        ['Setting', 'Value'], ['Site title', 'Volunteer Guide & Resources'], ['Header color', '#ECB30F'],
        ['Panel color', '#123456;display:none'], ['Font', 'serif'], ['Unsupported setting', 'ignored']
      ]),
      heading('External links', 1),
      table([
        ['Label', 'URL', 'Placement'],
        ['Event website', 'https://example.org/?a=1&b=2', 'above'],
        ['Contact', [text('Email us', { link: { url: 'mailto:event@example.org' } })], 'below'],
        ['Directions', 'https://example.org/directions'],
        ['Bad URL', 'javascript:unsafe()', 'above'],
        ['Bad placement', 'https://example.org/', 'sideways']
      ]),
      heading('Custom header', 1),
      paragraph([text('Welcome, volunteers', { bold: true })]),
      heading('Shared note', 2, 'h.details'),
      heading('Custom footer', 1),
      paragraph('Thanks for volunteering.'),
      heading('Editorial notes', 1),
      paragraph('A note that belongs in the source document only.')
    ] } }
  });
  return doc;
}

module.exports = { documentFixture, documentWithSettings, pixel };
