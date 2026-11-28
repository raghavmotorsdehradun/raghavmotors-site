// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import preact from '@astrojs/preact';
import { loadEnv } from 'vite';

// Read PUBLIC_SITE_URL from the build environment first, then from .env files (.env.production on deploy).
const env = loadEnv(process.env.NODE_ENV === 'development' ? 'development' : 'production', process.cwd(), 'PUBLIC_');
const isBuild = process.argv.includes('build');

export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || (isBuild ? env.PUBLIC_SITE_URL : '') || 'http://localhost:4321',
  output: 'server',
  adapter: cloudflare({ imageService: 'passthrough' }),
  integrations: [preact()],
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'auto' },
  prefetch: false,
  devToolbar: { enabled: false },
  // The admin's WASM WebP encoder must not be pre-bundled by Vite in `astro dev`.
  vite: { optimizeDeps: { exclude: ['@jsquash/webp'] } },
});
