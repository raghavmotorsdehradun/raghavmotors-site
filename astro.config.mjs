// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import preact from '@astrojs/preact';
import { loadEnv } from 'vite';
import { buildCdnMap } from './scripts/cdn-lib.mjs';

// Read PUBLIC_SITE_URL from the build environment first, then from .env files (.env.production on deploy).
const env = loadEnv(process.env.NODE_ENV === 'development' ? 'development' : 'production', process.cwd(), 'PUBLIC_');
const isBuild = process.argv.includes('build');

export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || (isBuild ? env.PUBLIC_SITE_URL : '') || 'http://localhost:4321',
  output: 'server',
  // src/worker.ts: default entry + the bundled catalogue loaded at Worker startup (outside the 10 ms per-request CPU limit).
  adapter: cloudflare({ imageService: 'passthrough', workerEntryPoint: { path: 'src/worker.ts' } }),
  integrations: [preact()],
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'auto' },
  prefetch: false,
  devToolbar: { enabled: false },
  // The admin's WASM WebP encoder must not be pre-bundled by Vite in `astro dev`.
  // __BUILD_ID__: changes on every build; part of the site version that keys every cached page (src/lib/cache/version.ts).
  vite: {
    optimizeDeps: { exclude: ['@jsquash/webp'] },
    // Do NOT set rollupOptions.output.experimentalMinChunkSize: tried 3 Dec 2026, Rollup folded the
    // tiny shared public chunks (routes, config, taps) into the admin's webp_enc*.js chunks, so every
    // public page started loading admin encoder glue.
    // __CDN_MAP__: which fixed images are uploaded to the CDN and unchanged (src/lib/img.ts, docs/cdn.md).
    define: { __CDN_MAP__: JSON.stringify(buildCdnMap()), __BUILD_ID__: JSON.stringify((process.env.WORKERS_CI_COMMIT_SHA || '').slice(0, 7) || Date.now().toString(36)) },
  },
});
