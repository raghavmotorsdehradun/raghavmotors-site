/**
 * WhatsApp message builder.
 * Template placeholders (shop_settings.whatsapp_template): {name} {code} {part_number} {car} {link}
 * Default template:
 *   Hi Raghav Motors, please share the price of {name} (Part no. {part_number}) for my {car}. {link}
 * Rules:
 *  - no part number: the "Part no. {part_number}" part (with its label and separator) is removed
 *  - no car: "for my {car}" (or just "{car}") is removed
 *  - any other empty placeholder is removed and the punctuation tidied
 * Pure function, safe on server and client.
 */

export interface MessageVars {
  name?: string | null;
  code?: string | null;
  part_number?: string | null;
  car?: string | null;
  link?: string | null;
}

export const DEFAULT_TEMPLATE =
  "Hi Raghav Motors, please share the price of {name} (Part no. {part_number}) for my {car}. {link}";

export function buildMessage(template: string, vars: MessageVars): string {
  let t = template || DEFAULT_TEMPLATE;
  const has = (k: keyof MessageVars) => Boolean(vars[k] && String(vars[k]).trim());

  if (!has('part_number')) {
    // "Part no. {part_number}, " | "Part number: {part_number}; " | "{part_number}, "
    t = t.replace(/(?:part\s*(?:no\.?|number|#)\s*:?\s*)?\{part_number\}\s*[,;/]?\s*/i, '');
  }
  if (!has('car')) {
    t = t.replace(/\s*(?:for\s+(?:my|the|a)\s+|for\s+)?\{car\}/i, '');
  }
  if (!has('code')) {
    t = t.replace(/(?:,\s*)?(?:shop\s+)?code\s*:?\s*\{code\}/i, '');
  }

  let out = t.replace(/\{(name|code|part_number|car|link)\}/g, (_, k: keyof MessageVars) =>
    has(k) ? String(vars[k]).trim() : '',
  );

  out = out
    // a label left with no value: "Car:." / "Part number: ," -> removed
    .replace(/(?:^|\s)[A-Za-z][A-Za-z .]{0,24}:\s*(?=[.,;]|$)[.,;]?/g, '')
    .replace(/\(\s*[,;]\s*/g, '(')
    .replace(/\s*[,;]\s*\)/g, ')')
    .replace(/\(\s*\)/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([.,;)])/g, '$1')
    .replace(/\.{2,}/g, '.')
    .trim();
  return out;
}

export function waHref(whatsapp: string, text?: string): string {
  const num = whatsapp.replace(/\D+/g, '');
  return text ? `https://wa.me/${num}?text=${encodeURIComponent(text)}` : `https://wa.me/${num}`;
}

/** Generic message for the sticky bar and header when no product is in view. */
export const GENERAL_MESSAGE = "Hi Raghav Motors, I'm looking for a car part.\nMy car (make, model, year):";

/** Search found nothing: the query, then the open car line. */
export function searchMessage(q: string): string {
  return `Hi Raghav Motors, I'm looking for: ${q}.\nMy car (make, model, year):`;
}

/** Category page: names the category, asks for the car. */
export function categoryMessage(name: string): string {
  return `Hi Raghav Motors, I'm looking for ${name.toLowerCase()}.\nMy car (make, model, year):`;
}

/** "Can't find your part?" message (WirePublic.dc.html, page 5). */
export function requestPartMessage(v: { make?: string; model?: string; year?: string; part?: string; partNumber?: string }): string {
  const car = [v.make, v.model, v.year].map((s) => (s || '').trim()).filter(Boolean).join(' ');
  const part = (v.part || '').trim();
  const pn = (v.partNumber || '').trim();
  let msg = `Hi Raghav Motors, I need ${part ? lowerFirst(part) : 'a part'}`;
  if (pn) msg += ` (part no. ${pn})`;
  if (car) msg += ` for my ${car}`;
  return msg + '.';
}

function lowerFirst(s: string) {
  // "Rear wiper motor" -> "a rear wiper motor"; acronyms stay ("ABS sensor" -> "an ABS sensor").
  const acronym = /^[A-Z0-9]{2,}\b/.test(s);
  let article = 'a ';
  // no article before a plural ("front brake pads"), a number or a word that already has one
  if (/^(a|an|the|my|some|\d)\b/i.test(s) || /^\d/.test(s) || /[^s]s$/i.test(s.trim())) article = '';
  else if (acronym ? /^[AEFHILMNORSX]/.test(s) : /^[aeiou]/i.test(s)) article = 'an ';
  const body = acronym ? s : s.charAt(0).toLowerCase() + s.slice(1);
  return article + body;
}
