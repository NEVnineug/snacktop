// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Deploy target: the shop domain by default; GitHub Pages sets SITE_URL / BASE_PATH (see .github/workflows).
const site = process.env.SITE_URL || 'https://snacktop.com.ua';
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  integrations: [
    sitemap({
      filter: (page) => !/\/(checkout|favorites|search)\//.test(page),
    }),
  ],
  devToolbar: { enabled: false },
});
