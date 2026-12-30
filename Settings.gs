const SETTINGS_TAB_NAME = 'site settings';

const THEME_COLORS = [
  ['header color', '--header', '--header-text'],
  ['page background', '--page'],
  ['panel color', '--panel'],
  ['text color', '--ink'],
  ['accent color', '--action', '--action-text']
];

const THEME_FONTS = new Map([
  ['system', 'system-ui, sans-serif'],
  ['serif', 'Georgia, serif'],
  ['monospace', 'ui-monospace, monospace']
]);

function isSettingsTab_(tab) {
  return tab.tabProperties?.title?.trim().toLowerCase() === SETTINGS_TAB_NAME;
}

function readSettings_(tab, context) {
  const settings = { title: '', theme: [], above: [], below: [], header: [], footer: [] };
  if (!tab) return settings;

  const sections = new Map([
    ['design', []], ['external links', []], ['custom header', []], ['custom footer', []]
  ]);
  let current;
  for (const block of tab.documentTab?.body?.content || []) {
    if (block.paragraph?.paragraphStyle?.namedStyleType === 'HEADING_1') {
      current = sections.get(settingsText_([block]).toLowerCase());
    } else {
      current?.push(block);
    }
  }

  const design = new Map(readSettingsRows_(sections.get('design')).map(([key, value]) =>
    [settingsText_(key?.content).toLowerCase(), settingsText_(value?.content)]
  ));
  settings.title = design.get('site title') || '';
  for (const [key, variable, foreground] of THEME_COLORS) {
    const color = design.get(key);
    if (color && /^#[0-9a-f]{6}$/i.test(color)) {
      settings.theme.push(variable + ':' + color.toLowerCase());
      if (foreground) settings.theme.push(foreground + ':' + contrastingText_(color));
    }
  }
  const font = THEME_FONTS.get(design.get('font')?.toLowerCase());
  if (font) settings.theme.push('--site-font:' + font);

  for (const [label, url, placement] of readSettingsRows_(sections.get('external links'))) {
    const name = settingsText_(label?.content);
    const href = readSettingsUrl_(url?.content);
    const position = settingsText_(placement?.content).toLowerCase() || 'below';
    if (name && href && (position === 'above' || position === 'below')) {
      settings[position].push({ name, href });
    }
  }

  const shared = {
    ...context,
    selected: { id: tab.tabProperties.tabId, content: tab.documentTab || {} },
    headings: [],
    headingCount: 0,
    headingPrefix: 'shared-'
  };
  settings.header = readBlocks_(sections.get('custom header'), shared);
  settings.footer = readBlocks_(sections.get('custom footer'), shared);
  return settings;
}

function readSettingsRows_(blocks) {
  return blocks.flatMap(block => (block.table?.tableRows || []).map(row => row.tableCells || []));
}

function settingsText_(content) {
  return (content || []).map(block => (block.paragraph?.elements || [])
    .map(element => element.textRun?.content || element.richLink?.richLinkProperties?.title || '')
    .join('').trim()).join(' ').trim();
}

function readSettingsUrl_(content) {
  const text = safeLink_(settingsText_(content));
  if (text) return text;
  for (const block of content || []) {
    for (const element of block.paragraph?.elements || []) {
      const url = safeLink_(element.textRun?.textStyle?.link?.url || element.richLink?.richLinkProperties?.uri);
      if (url) return url;
    }
  }
  return null;
}

function contrastingText_(color) {
  const linear = color.slice(1).match(/../g).map(part => {
    const channel = parseInt(part, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  return luminance > 0.179 ? '#000' : '#fff';
}
