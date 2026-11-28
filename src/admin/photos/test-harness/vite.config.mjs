// Stand-alone Vite config for testing the photo pipeline outside Astro (dev: port 4415).
// Not part of the site build. Run from the repo root: npx vite -c src/admin/photos/test-harness/vite.config.mjs
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig({
  root,
  // Own cache so this never fights an astro dev server over node_modules/.vite.
  cacheDir: process.env.HARNESS_CACHE || '/tmp/rm-harness-vite-cache',
  optimizeDeps: { include: ['preact', 'preact/hooks', 'preact/jsx-runtime', 'preact/jsx-dev-runtime', '@supabase/supabase-js', 'heic2any'], exclude: ['@jsquash/webp'] },
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  server: { port: 4415, host: '127.0.0.1', fs: { allow: [fileURLToPath(new URL('../../../..', import.meta.url))] } },
  build: { outDir: process.env.HARNESS_OUT || 'dist-harness', emptyOutDir: true, manifest: true },
});
