/**
 * Bot shield: the first thing every Worker request meets (src/worker.ts), before Astro, the edge
 * cache or Supabase. Its job is to keep automated traffic from using up the free tiers (Worker
 * requests and CPU, Supabase reads and writes) while never getting in the way of a customer on a
 * phone, of Google / Bing, or of the AI crawlers that robots.txt invites.
 *
 * Static files (photos, fonts, /_astro, prerendered admin pages) never reach the Worker: Cloudflare
 * serves them from the assets store for free, so none of this applies to them.
 *
 * What it does, cheapest check first:
 *  1. Scanner paths (/wp-admin, /.env, *.php, /.git ...): a 404 of a few bytes, no page render.
 *  2. Unwanted clients: no User-Agent at all, scraping libraries (python-requests, Scrapy, Go's
 *     http client ...) and the heavy SEO crawlers (Ahrefs, Semrush, MJ12, DotBot, Petal, Bytespider)
 *     get a bare 403. robots.txt stays readable for everyone. curl and wget are NOT blocked (the
 *     team uses them to check the site); they are still rate limited.
 *  3. Rate limits per visitor (IPv4 address, or the /64 network for IPv6 so a bot cannot rotate
 *     through its own block of addresses), with Cloudflare's free Workers rate-limit bindings
 *     (wrangler.jsonc "ratelimits"). Counts are kept per Cloudflare location and are approximate;
 *     that is fine here, the point is to stop floods, not to count exactly.
 *       RL_LEAD    POST /api/lead                         10 a minute
 *       RL_SEARCH  /api/search and /search                120 a minute (type-ahead is debounced
 *                                                         250 ms, so a fast typist sends about 2/s)
 *       RL_PAGE    everything else the Worker answers      240 a minute
 *       RL_CRAWL   the same, for a known search/AI crawler 900 a minute (Googlebot and friends spread
 *                  over many addresses; a 429 only slows a crawler down, it never drops the site).
 *                  Anyone can TYPE "Googlebot" in a User-Agent, so the higher limit is given only when
 *                  the request also comes from that company's own network (Cloudflare's request.cf.asn,
 *                  free on every plan; CRAWLER_ASN below). A crawler name from any other network is
 *                  counted like a visitor (RL_PAGE): still never blocked, just the normal limit.
 *     Over the limit: 429 with Retry-After, no body, nothing rendered or fetched.
 *     A binding that is missing (astro dev, tests) or that errors lets the request through.
 *
 * Numbers are generous on purpose: a person reading the site makes a handful of Worker requests a
 * minute (the HTML page; everything else is static). Tune here, and in wrangler.jsonc.
 */

export interface RateLimiter {
  limit(opts: { key: string }): Promise<{ success: boolean }>;
}
type Env = Partial<Record<'RL_PAGE' | 'RL_SEARCH' | 'RL_LEAD' | 'RL_CRAWL', RateLimiter>>;

/** Paths only vulnerability scanners ask for. Nothing on this site lives there. */
const SCANNER =
  /^\/(?:wp-|wordpress|xmlrpc|phpmyadmin|pma|cgi-bin|\.env|\.git|\.svn|\.hg|\.aws|\.ssh|\.ds_store|vendor\/|config\.|server-status|actuator|boaform|owa\/|ecp\/|autodiscover|hnap1|solr|druid|console\/|telescope|_ignition|\.well-known\/(?!security\.txt|apple-app-site-association|assetlinks\.json|traffic-advice))|\.(?:php\d?|asp|aspx|jsp|cgi|env|ini|sql|bak|old|swp|log|yml|yaml|toml|sh|exe|dll)$/i;

/**
 * Clients that are blocked outright. Libraries first (a real browser never sends these), then SEO
 * crawlers that fetch thousands of pages a day for their own databases and bring the shop nothing.
 * NOT listed, on purpose: Googlebot, Bingbot, Applebot, DuckDuckBot, every AI crawler named in
 * robots.txt, link previews (WhatsApp, facebookexternalhit, Twitterbot, TelegramBot, LinkedInBot,
 * Slackbot), HeadlessChrome (our own tests and Google's renderer), curl, wget.
 */
const BLOCKED_UA =
  /python-requests|python-urllib|aiohttp|httpx|scrapy|go-http-client|java\/\d|okhttp|libwww-perl|lwp::|mechanize|node-fetch|axios\/|guzzlehttp|winhttp|nikto|sqlmap|nmap|masscan|zgrab|nuclei|httpclient|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|bytespider|blexbot|serpstatbot|dataforseobot|barkrowler|megaindex|seekport|zoominfobot|sitecheckerbot|imagesiftbot|velenpublicwebcrawler/i;

/** Search engines and the AI crawlers robots.txt allows: a higher page limit, never blocked. */
const CRAWLER_UA =
  /googlebot|google-inspectiontool|googleother|storebot-google|adsbot-google|mediapartners-google|bingbot|bingpreview|msnbot|applebot|duckduckbot|duckassistbot|yandexbot|oai-searchbot|chatgpt-user|gptbot|perplexitybot|perplexity-user|claudebot|claude-user|claude-searchbot|amazonbot|meta-externalagent|meta-externalfetcher|ccbot|facebookexternalhit|whatsapp|twitterbot|telegrambot|linkedinbot|slackbot/i;

/**
 * Networks (autonomous system numbers) the big crawlers fetch from: Google 15169, Microsoft (Bing, and
 * OpenAI's crawlers on Azure) 8075, Apple 714 + 6185, Yandex 13238 + 208722, Meta 32934, X/Twitter 13414
 * + 35995, LinkedIn 14413, Telegram 62041 + 62014. Cloud networks anyone can rent (AWS, Google Cloud's
 * 396982, Hetzner...) are left out on purpose; crawlers on them get the visitor limit, which is plenty.
 */
const CRAWLER_ASN = new Set([15169, 8075, 714, 6185, 13238, 208722, 32934, 13414, 35995, 14413, 62041, 62014]);

/** A crawler name in the User-Agent AND a request from that company's own network. */
export function verifiedCrawler(ua: string, asn: unknown): boolean {
  return CRAWLER_UA.test(ua) && typeof asn === 'number' && CRAWLER_ASN.has(asn);
}

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

/** One key per visitor: the IPv4 address, or the first four groups (/64) of an IPv6 address. */
export function visitorKey(ip: string | null): string | null {
  if (!ip) return null;
  if (!ip.includes(':')) return ip;
  const parts = ip.toLowerCase().split('::');
  const head = parts[0] ? parts[0].split(':') : [];
  const tail = parts.length > 1 && parts[1] ? parts[1].split(':') : [];
  const full = parts.length > 1 ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return full.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

type Bucket = 'RL_LEAD' | 'RL_SEARCH' | 'RL_PAGE' | 'RL_CRAWL';

export function bucketFor(method: string, path: string, crawler: boolean): Bucket {
  if (path === '/api/lead' && method === 'POST') return 'RL_LEAD';
  if (path === '/api/search' || path === '/search' || path.startsWith('/search/')) return 'RL_SEARCH';
  return crawler ? 'RL_CRAWL' : 'RL_PAGE';
}

/**
 * The answer to send instead of the page, or null to let the request through.
 * Never throws: any surprise lets the request through (a broken shield must not take the site down).
 */
export async function shield(request: Request, env: unknown): Promise<Response | null> {
  try {
    const url = new URL(request.url);
    const path = url.pathname;
    if (SCANNER.test(path)) return new Response('Not found', { status: 404, headers: { ...NO_STORE, 'Content-Type': 'text/plain' } });

    const ua = request.headers.get('User-Agent') || '';
    const open = path === '/robots.txt';
    if (!open && (ua.trim() === '' || BLOCKED_UA.test(ua))) return new Response(null, { status: 403, headers: NO_STORE });

    const key = visitorKey(request.headers.get('CF-Connecting-IP'));
    if (!key) return null; // not behind Cloudflare (local dev): nothing to count by
    const asn = (request as Request & { cf?: { asn?: unknown } }).cf?.asn;
    const bucket = bucketFor(request.method, path, verifiedCrawler(ua, asn));
    const limiter = (env as Env | undefined)?.[bucket];
    if (!limiter) return null;
    const { success } = await limiter.limit({ key });
    if (success) return null;
    return new Response(null, { status: 429, headers: { ...NO_STORE, 'Retry-After': '60' } });
  } catch {
    return null;
  }
}
