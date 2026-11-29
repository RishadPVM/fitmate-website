import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://fitmate.fit',
  output: 'static',
  trailingSlash: 'always',
  compressHTML: true,
  build: {
    inlineStylesheets: 'always',
  },
});
