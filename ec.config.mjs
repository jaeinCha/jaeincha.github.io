// @ts-check
// Code block settings (Expressive Code). Kept in its own file so notebook
// cells can use the same highlighting as code blocks in posts.
import { defineEcConfig, ExpressiveCodeTheme } from 'astro-expressive-code';
import { pluginLineNumbers } from '@expressive-code/plugin-line-numbers';
import { pluginCollapsibleSections } from '@expressive-code/plugin-collapsible-sections';

// White on black, with gray comments, to match the site in both inks.
const ink = new ExpressiveCodeTheme({
  name: 'ink',
  type: 'dark',
  colors: { 'editor.background': '#000000', 'editor.foreground': '#F5F5F2' },
  settings: [
    { scope: ['comment', 'punctuation.definition.comment', 'string.quoted.docstring'], settings: { foreground: '#A3A3A0' } },
    { scope: ['string', 'constant.numeric', 'constant.language'], settings: { foreground: '#CFCFCB' } },
  ],
});

export default defineEcConfig({
  themes: [ink],
  plugins: [pluginLineNumbers(), pluginCollapsibleSections()],
  defaultProps: { showLineNumbers: false },
  styleOverrides: {
    borderRadius: '6px',
    borderColor: '#4A4A48',
    codeFontFamily: "'Martian Mono', ui-monospace, monospace",
    codeFontSize: '0.75rem',
    codeLineHeight: '1.5rem',
    uiFontFamily: "'Special Gothic', sans-serif",
    frames: { shadowColor: 'transparent', editorBackground: '#000000', terminalBackground: '#000000', editorTabBarBackground: '#000000', terminalTitlebarBackground: '#000000', editorActiveTabBackground: '#000000', editorActiveTabIndicatorTopColor: 'transparent', editorActiveTabIndicatorBottomColor: '#F5F5F2' },
  },
});
