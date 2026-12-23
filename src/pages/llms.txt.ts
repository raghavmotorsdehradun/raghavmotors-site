import type { APIRoute } from 'astro';
import { getData } from '../lib/data';
import { absoluteUrl } from '../lib/config';
import { routes } from '../lib/routes';
import { altPhones, displayPhone, mapsHref } from '../lib/format';
import { waHref, GENERAL_MESSAGE } from '../lib/whatsapp';
import { story, delivery, rangeLine, jumpStart, services } from '../content/shop';
import { getArticles, guidesAbsolute, ARTICLE_TOPICS, TOPIC_ORDER, byTopic } from '../lib/articles';
import { towns as deliveryTowns } from '../content/towns';
import { reviewsFrom } from '../lib/review-counts';

export const prerender = false;

/**
 * /llms.txt (llmstxt.org): a plain Markdown summary of the shop for AI assistants and AI search.
 * Real facts only, all read from shop settings, src/content and the catalogue; nothing retyped.
 * Ratings carry their as-of month. No prices except the jump start "starts at" line.
 */
export const GET: APIRoute = async () => {
  const data = getData();
  const [s, tree, makes, counts, brands] = await Promise.all([
    data.getSettings(),
    data.getCategoryTree(),
    data.getMakes(),
    data.getCarPartCounts(),
    data.getBrands(),
  ]);
  const link = (label: string, path: string, note?: string) => `- [${label}](${absoluteUrl(path)})${note ? `: ${note}` : ''}`;
  const alts = altPhones(s);
  const { googleRating, justdial } = reviewsFrom(s);
  const guides = await getArticles();
  const towns = delivery.sentTo.join(', ');

  const topModels = makes
    .flatMap((m) => m.models.map((md) => ({ m, md, n: counts.models.get(md.id) ?? 0 })))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 20);

  const live = (
    await Promise.all(brands.map(async (b) => ((await data.listProducts({ brandIds: [b.id], limit: 1 })).items.length ? b : null)))
  ).filter((b) => b !== null);

  const lines = [
    `# ${s.shop_name}`,
    '',
    `> ${s.shop_name} is a car parts, accessories and batteries shop at ${s.address}. ${story.short} ${rangeLine} ${s.hours_text}. Help is available 24x7 on call or WhatsApp.`,
    '',
    '## Shop facts',
    '',
    `- Name: ${s.shop_name}`,
    `- Address: ${s.address}`,
    `- Map: ${mapsHref(s)}`,
    `- Phone and WhatsApp: ${displayPhone(s.phone)}${alts.length ? ` (more numbers for calls: ${alts.map(displayPhone).join(', ')})` : ''}`,
    `- WhatsApp chat: ${waHref(s.whatsapp, GENERAL_MESSAGE)}`,
    `- Hours: ${s.hours_text}. Help 24x7 on call or WhatsApp.`,
    `- Sells: car spare parts, car accessories, car care products and car batteries. Mainly for cars (four-wheelers).`,
    `- Services: ${services.map((x) => `${x.name} (${x.text.replace(/\.$/, '')})`).join('; ')}.`,
    `- Jump start: ${jumpStart.pointer} ${jumpStart.price}.`,
    `- Delivery: ${delivery.localText} Parts sent to ${towns}. ${delivery.otherText}`,
    `- Story: ${story.long}`,
    `- Prices are not listed online. Customers ask for a price on WhatsApp or by phone, quoting the part name, part number or car.`,
    `- Google rating: ${googleRating.rating} from ${googleRating.count} reviews (as of ${googleRating.asOf}): ${s.google_profile_url ?? googleRating.url}`,
    `- Justdial rating: ${justdial.rating} from ${justdial.count} ratings (as of ${justdial.asOf}): ${justdial.url}`,
    ...(s.instagram_url ? [`- Instagram: ${s.instagram_url}`] : []),
    ...(s.facebook_url ? [`- Facebook: ${s.facebook_url}`] : []),
    '',
    '## Common questions',
    '',
    `- Where is ${s.shop_name}? ${s.address}. Map: ${mapsHref(s)}`,
    `- When is it open? ${s.hours_text}. Help is available 24x7 on call or WhatsApp.`,
    `- Does it deliver? ${delivery.localText} Parts are also sent to ${towns}. ${delivery.otherText}`,
    `- Does it have genuine parts? ${rangeLine}`,
    `- How do I get a price? Prices are not listed online. Send the part name, part number or your car on WhatsApp (${displayPhone(s.whatsapp)}) or call ${displayPhone(s.phone)}.`,
    `- My car will not start. Can they help? Yes: ${jumpStart.pointer} ${jumpStart.price}. Call or WhatsApp with your location.`,
    `- Can't find the part on the site? Ask the shop on WhatsApp or use ${absoluteUrl(routes.request)}.`,
    '',
    '## Main pages',
    '',
    link('Home', routes.home),
    link('All categories', routes.categories, 'every kind of part, with part numbers and the cars each fits'),
    link('Shop by car', routes.cars, 'pick the make and model to see parts that fit'),
    link('Brands', routes.brands),
    link('Services', routes.services),
    ...services.filter((x) => x.slug !== 'accessories').map((x) => `  ${link(x.name, routes.service(x.slug), x.text)}`),
    link('Jump start', routes.jumpStart, jumpStart.pointer),
    link('Car battery', routes.carBattery, 'pick your car to see the batteries listed for it; the shop changes the battery for you'),
    link('Delivery areas', routes.delivery),
    link('Workshops and garages', routes.workshops, 'parts lists for mechanics and garages'),
    link('Request a part or send a list', routes.request, "can't find a part, or need several? send the car and the part, a parts list or the chassis number (luxury and imported cars too); the shop replies on WhatsApp, and parts can be collected the next day or delivered"),
    link('About and contact', routes.contact),
    '',
    '## Delivery places',
    '',
    `Parts are sent from the Dehradun shop to these places. ${delivery.otherText}`,
    '',
    ...deliveryTowns.map((t) => link(`Car parts sent to ${t.name}`, routes.deliveryTown(t.slug))),
    '',
    '## Categories',
    '',
    ...tree.flatMap((c) => [
      link(c.name, routes.category(c.slug)),
      ...c.children.map((k) => `  ${link(k.name, routes.category(k.slug))}`),
    ]),
    '',
    '## Brands',
    '',
    ...live.map((b) => link(b!.name, routes.brand(b!.slug))),
    '',
    '## Cars with the most listed parts',
    '',
    ...topModels.map((x) => link(`${x.m.name} ${x.md.name}`, routes.model(x.m.slug, x.md.slug), `${x.n} parts`)),
    '',
    ...(guides.length
      ? [
          '## Car guides',
          '',
          `Simple, practical car guides for Indian conditions: ${guidesAbsolute('')}`,
          '',
          ...TOPIC_ORDER.filter((t) => byTopic(guides, t).length > 0).flatMap((t) => [
            `- [${ARTICLE_TOPICS[t].name}](${guidesAbsolute(`/topic/${t}`)})`,
            ...byTopic(guides, t).map((a) => `  - [${a.data.title}](${guidesAbsolute(`/${a.id}`)}): ${a.data.description}`),
          ]),
          '',
        ]
      : []),
    '## Optional',
    '',
    link('Sitemap', '/sitemap.xml'),
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600' },
  });
};
