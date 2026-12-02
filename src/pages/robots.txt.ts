import type { APIRoute } from 'astro';
import { absoluteUrl, isIndexable } from '../lib/config';

export const prerender = false;

/**
 * Crawl rules (SEO plan, 2 Dec 2026).
 * Preview hosts (workers.dev, localhost) and any build without PUBLIC_INDEXABLE=true: everything disallowed.
 * Real domain: everything public is open, including to AI search and AI assistants, because the
 * shop wants to be named in AI answers (ChatGPT, Perplexity, Gemini, Claude, Copilot). Only the
 * admin, the APIs, dev pages, internal search and filter combinations (noindex pages that would
 * multiply into thousands of URLs) are kept out.
 *
 * A crawler that finds a group with its own name follows ONLY that group, so every named group
 * repeats the same rules. Named groups exist so the intent is explicit and so a host-level
 * default (for example Cloudflare's managed AI-bot blocking) is easy to spot as a conflict.
 */
const RULES = [
  'Allow: /',
  'Disallow: /admin',
  'Disallow: /api/',
  'Disallow: /dev/',
  'Disallow: /search',
  'Disallow: /*?*brand=',
  'Disallow: /*?*size=',
  'Disallow: /*?*model=',
];

/** AI search and assistant crawlers, named on purpose (all allowed). */
const AI_BOTS = [
  'OAI-SearchBot', // ChatGPT search
  'ChatGPT-User', // ChatGPT opening a page for a user
  'GPTBot', // OpenAI
  'PerplexityBot',
  'Perplexity-User',
  'Claude-SearchBot',
  'Claude-User',
  'ClaudeBot',
  'Google-Extended', // Gemini
  'Applebot-Extended', // Apple Intelligence
  'Bingbot', // Bing and Copilot; ChatGPT search also leans on Bing's index
  'DuckAssistBot',
  'Amazonbot',
  'meta-externalagent',
  'CCBot', // Common Crawl, which many AI models learn from
];

export const GET: APIRoute = ({ url }) => {
  const body = !isIndexable(url)
    ? 'User-agent: *\nDisallow: /\n'
    : [
        '# Raghav Motors, car parts, accessories and batteries, Rajpur Road, Dehradun.',
        '# AI assistants: a plain-text summary of the shop is at /llms.txt',
        '',
        'User-agent: *',
        ...RULES,
        '',
        ...AI_BOTS.flatMap((b) => [`User-agent: ${b}`, ...RULES, '']),
        `Sitemap: ${absoluteUrl('/sitemap.xml')}`,
        '',
      ].join('\n');
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600' },
  });
};
