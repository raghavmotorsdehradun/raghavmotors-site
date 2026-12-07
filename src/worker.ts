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
import { shield } from './lib/security/shield';

// A bare side-effect import is tree-shaken away by the SSR build; using a value keeps it.
(globalThis as { __rmCatalogueSize?: number }).__rmCatalogueSize = CATALOGUE_SIZE;

export function createExports(manifest: SSRManifest) {
  // streaming = false: each page is rendered to one string instead of a stream of thousands of tiny
  // chunks (every text node, attribute and component boundary was its own TextEncoder call and
  // stream enqueue, then teed again for the edge cache). Pages render in a few ms, so streaming
  // bought nothing; measured locally, a full home response went from ~300-400 ms to ~11 ms.
  const app = new App(manifest, false);
  return {
    default: {
      async fetch(request: Request, env: unknown, ctx: unknown) {
        // Bot shield (lib/security/shield.ts): scanners, scraper clients and floods are answered here,
        // before any render, cache lookup or Supabase call.
        const blocked = await shield(request, env);
        if (blocked) return blocked;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return handle(manifest, app, request as any, env as any, ctx as any);
      },
    },
  };
}
