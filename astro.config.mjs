// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  // GitHub user sites are served from the lowercase username.
  site: 'https://jaeincha.github.io',
  integrations: [mdx(), sitemap()],
});
