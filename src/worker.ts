/**
 * Cloudflare Worker entry (astro.config.mjs: adapter workerEntryPoint). Same as the adapter's
 * default entry, plus one static import: the bundled catalogue (2.4 MB) is loaded and indexed when
 * the Worker starts, not inside the first request. Cloudflare limits startup separately (about 1 s),
 * while each request on the free plan gets only 10 ms of CPU; loading the catalogue costs about
 * 100 ms, so doing it inside a request would put every cold start far over that limit.
 */
import type { SSRManifest } from 'astro';
import { App } from 'astro/app';
import { handle } from '@astrojs/cloudflare/handler';
import { CATALOGUE_SIZE } from './lib/data/catalogue';

// A bare side-effect import is tree-shaken away by the SSR build; using a value keeps it.
(globalThis as { __rmCatalogueSize?: number }).__rmCatalogueSize = CATALOGUE_SIZE;

export function createExports(manifest: SSRManifest) {
  const app = new App(manifest);
  return {
    default: {
      async fetch(request: Request, env: unknown, ctx: unknown) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return handle(manifest, app, request as any, env as any, ctx as any);
      },
    },
  };
}
