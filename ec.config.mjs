// @ts-check
// Code block settings (Expressive Code). Kept in its own file so notebook
// cells can use the same highlighting as code blocks in posts.
import { defineEcConfig } from 'astro-expressive-code';
import { pluginLineNumbers } from '@expressive-code/plugin-line-numbers';
import { pluginCollapsibleSections } from '@expressive-code/plugin-collapsible-sections';

export default defineEcConfig({
  themes: ['github-light', 'github-dark'],
  // Follow the system setting, and the site's theme button when it's used.
  useDarkModeMediaQuery: true,
  themeCssSelector: (theme) => `[data-theme='${theme.type}']`,
  plugins: [pluginLineNumbers(), pluginCollapsibleSections()],
  defaultProps: { showLineNumbers: false },
  styleOverrides: {
    borderRadius: '8px',
    codeFontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    codeFontSize: '0.875rem',
    uiFontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
});
