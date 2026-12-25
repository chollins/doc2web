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

module.exports = { documentFixture, pixel };
