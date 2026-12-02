// Stand-alone Vite config for the uniform-photo test page (dev: port 4416). Not part of the site build.
// Run from the repo root: npx vite -c src/admin/photos/test-harness/uniform/vite.config.mjs
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('.', import.meta.url));
const repo = fileURLToPath(new URL('../../../../..', import.meta.url));
export default defineConfig({
  root,
  publicDir: repo + 'public', // serves /models/ (model parts and the onnxruntime wasm files) like the site does
  cacheDir: process.env.HARNESS_CACHE || '/tmp/rm-uniform-vite-cache',
  optimizeDeps: { exclude: ['@jsquash/webp', 'onnxruntime-web'], include: ['heic2any'] },
  server: { port: 4416, host: '127.0.0.1', fs: { allow: [repo] } },
});
