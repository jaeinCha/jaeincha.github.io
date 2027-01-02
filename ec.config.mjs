// @ts-check
// Code block settings (Expressive Code). Kept in its own file so notebook
// cells can use the same highlighting as code blocks in posts.
import { defineEcConfig } from 'astro-expressive-code';
import { pluginLineNumbers } from '@expressive-code/plugin-line-numbers';
import { pluginCollapsibleSections } from '@expressive-code/plugin-collapsible-sections';

export default defineEcConfig({
  // VS Code's default themes, following the Light switch.
  themes: ['dark-plus', 'light-plus'],
  useDarkModeMediaQuery: false,
  themeCssSelector: (theme) => `[data-theme='${theme.type}']`,
  plugins: [pluginLineNumbers(), pluginCollapsibleSections()],
  defaultProps: { showLineNumbers: false },
  styleOverrides: {
    borderRadius: '6px',
    borderColor: 'var(--border)',
    codeFontFamily: "'Martian Mono', ui-monospace, monospace",
    codeFontSize: '0.75rem',
    codeLineHeight: '1.5rem',
    uiFontFamily: "'Special Gothic', sans-serif",
    frames: { shadowColor: 'transparent', editorActiveTabIndicatorTopColor: 'transparent', editorActiveTabIndicatorBottomColor: 'var(--blue)' },
  },
});
