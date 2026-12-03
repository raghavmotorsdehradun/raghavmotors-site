/** WhatsApp messages for the product page (pure, server side). */
import { absoluteUrl } from '../../lib/config';
import { fitmentCar } from '../../lib/format';
import { routes } from '../../lib/routes';
import { buildMessage, waHref } from '../../lib/whatsapp';
import type { ProductDetail, ShopSettings } from '../../lib/data/types';

/** Product page WhatsApp button (page and sticky bar): the site shows no prices, so the button says what the tap gets. */
export const PRICE_LABEL = 'Get price on WhatsApp';

/** Stand-in for the car in the "with a car" variant; the browser swaps it for the visitor's car. */
export const CAR_TOKEN = '@@CAR@@';
export const CAR_TOKEN_ENCODED = encodeURIComponent(CAR_TOKEN);

/** Last line of a message sent without a car. */
export const CAR_PROMPT = 'My car (make, model, year):';

/** Last line when the part lists one car: the year tells the shop which generation it is. */
export const YEAR_PROMPT = 'Year of my car:';

/** "Ask for a photo" on a part that has only a drawing. */
export function photoRequest(settings: ShopSettings, p: ProductDetail): string {
  const ids = p.partNumber ? ` (Part no. ${p.partNumber})` : '';
  return waHref(settings.whatsapp, `Hi Raghav Motors, please send a photo of ${p.name}${ids}. ${absoluteUrl(routes.product(p.slug))}`);
}

/**
 * Products with pack-size options (4 L / 5 L ...) have no single part number. The page does not let
 * the visitor pick one, so the message lists the options, each with its part number when it has
 * one, and the shop confirms the size. No options: nothing is added. Never the RM code.
 */
export function optionsLine(p: ProductDetail): string {
  const o = p.options;
  if (!o || o.values.length === 0) return '';
  const list = o.values
    .map((v) => (v.partNumber ? `${v.label} (Part no. ${v.partNumber})` : v.label))
    .join(', ');
  return `${o.name}: ${list}`;
}

const withOptions = (text: string, p: ProductDetail) => {
  const line = optionsLine(p);
  return line ? `${text}\n${line}` : text;
};

export function productLinks(settings: ShopSettings, p: ProductDetail) {
  const link = absoluteUrl(routes.product(p.slug));
  // Exactly one fitment row: say that car. Otherwise no car until the visitor picks one.
  const only = p.fitments.length === 1 ? p.fitments[0] : undefined;
  const car = only ? fitmentCar(only) : null;
  // The RM shop code stays out of the message: the customer sees it, and the link already names the part.
  const vars = { name: p.name, code: null, part_number: p.partNumber, link };
  // No car yet: end with an open line so the customer fills it in and the shop gets the car.
  // General-fit parts never ask for (or get) a car.
  const open = !car && !p.isUniversal;
  // One listed car named by the server: the shop still needs the year (generations differ), so the
  // message ends with an open year line for the customer to fill in.
  const tail = open ? `\n${CAR_PROMPT}` : car && !p.isUniversal ? `\n${YEAR_PROMPT}` : '';
  const text = withOptions(buildMessage(settings.whatsapp_template, { ...vars, car }), p) + tail;
  const noCar = withOptions(buildMessage(settings.whatsapp_template, { ...vars, car: null }), p);
  // A saved car (it carries its year) replaces the server's guess, and a saved car the part is not
  // listed for is never sent as "for my <listed car>" (the browser swaps these in: product-car.ts).
  const carSwap = !p.isUniversal;
  return {
    text,
    href: waHref(settings.whatsapp, text),
    /** Same message with the car token in it (the browser puts the visitor's saved car there). */
    hrefWithCar: carSwap ? waHref(settings.whatsapp, withOptions(buildMessage(settings.whatsapp_template, { ...vars, car: CAR_TOKEN }), p)) : null,
    /** A car is saved but the part is not listed for it: the shop still hears the car. */
    hrefNotListed: carSwap ? waHref(settings.whatsapp, `${noCar}\nPlease check if it fits my ${CAR_TOKEN}.`) : null,
  };
}

function fitText(p: ProductDetail, carLine: string): string {
  const ids = p.partNumber ? ` (Part no. ${p.partNumber})` : '';
  const link = absoluteUrl(routes.product(p.slug));
  return withOptions(`Hi Raghav Motors, will ${p.name}${ids} fit my car? ${link}`, p) + `\n${carLine}`;
}

/** "Not sure it fits?": names the part (and its pack-size options) and asks for the car's make, model and year. */
export function fitQuestion(settings: ShopSettings, p: ProductDetail): string {
  return waHref(settings.whatsapp, fitText(p, CAR_PROMPT));
}

/** Same question with the car token, which the browser fills in when a car is saved. */
export function fitQuestionWithCar(settings: ShopSettings, p: ProductDetail): string {
  return waHref(settings.whatsapp, fitText(p, `My car: ${CAR_TOKEN}`));
}

/**
 * Header and bottom-bar message on a listing page (category, search, car), so the shop hears what
 * the visitor was looking at and only has to ask what is missing. The last line is always open:
 *   Hi Raghav Motors, I'm looking for brakes.
 *   My car (make, model, year):
 *   Hi Raghav Motors, I'm looking for: swift brake pad.
 *   My car: Maruti Suzuki Swift
 *   Year of my car:
 * `typed`: `what` is the visitor's own search words (kept as typed, after a colon).
 */
export function contextMessage(o: { what: string; car?: string | null; typed?: boolean }): string {
  const what = o.what.replace(/\s+/g, ' ').trim().slice(0, 80);
  const first = o.typed ? `Hi Raghav Motors, I'm looking for: ${what}.` : `Hi Raghav Motors, I'm looking for ${what.toLowerCase()}.`;
  return o.car ? `${first}\nMy car: ${o.car}\n${YEAR_PROMPT}` : `${first}\n${CAR_PROMPT}`;
}
