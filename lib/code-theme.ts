/**
 * Code in ink: weight and shade instead of hues, the same in the page's code blocks as in its editors.
 * Comment greys keep 4.5:1 on the code background.
 */
const theme = (name: string, type: 'light' | 'dark', c: { bg: string; fg: string; strong: string; soft: string; faint: string }) => ({
  name,
  type,
  colors: { 'editor.background': c.bg, 'editor.foreground': c.fg },
  settings: [
    { settings: { background: c.bg, foreground: c.fg } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: c.faint, fontStyle: 'italic' } },
    { scope: ['string', 'string.quoted', 'punctuation.definition.string', 'constant.character.escape'], settings: { foreground: c.soft } },
    { scope: ['keyword', 'keyword.control', 'storage', 'storage.type', 'storage.modifier'], settings: { foreground: c.strong, fontStyle: 'bold' } },
    { scope: ['keyword.operator', 'punctuation', 'meta.brace'], settings: { foreground: c.soft, fontStyle: '' } },
    { scope: ['entity.name.function', 'support.function', 'variable.language', 'constant.language', 'constant.numeric', 'entity.name.type', 'support.class', 'entity.name.tag', 'support.type.property-name'], settings: { foreground: c.strong } },
  ],
});

export const inkDark = theme('qrdx-ink-dark', 'dark', { bg: '#0d0d0d', fg: '#c4c4c4', strong: '#fafafa', soft: '#9d9d9d', faint: '#7f7f7f' });
export const inkLight = theme('qrdx-ink-light', 'light', { bg: '#ffffff', fg: '#424242', strong: '#0a0a0a', soft: '#636363', faint: '#747474' });
