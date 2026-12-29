// @ts-check
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import expressiveCode from 'astro-expressive-code';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import remarkMermaid from './src/plugins/remark-mermaid.mjs';

export default defineConfig({
  // GitHub user sites are served from the lowercase username.
  site: 'https://jaeincha.github.io',
  // The Projects page became Portfolio; keep old links working.
  redirects: {
    '/projects': '/portfolio/',
    '/posts/rob501/03-sample-least-squares-implementation': '/posts/rob501/03-least-squares/',
  },
  markdown: {
    // The remark/rehype pipeline, for math (KaTeX) and mermaid diagrams.
    processor: unified({
      remarkPlugins: [remarkMermaid, remarkMath],
      rehypePlugins: [rehypeKatex],
    }),
  },
  integrations: [
    // Must come before mdx(). Settings are in ec.config.mjs.
    expressiveCode(),
    mdx(),
    sitemap(),
  ],
});
