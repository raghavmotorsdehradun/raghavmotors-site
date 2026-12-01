/** WhatsApp messages for the product page (pure, server side). */
import { absoluteUrl } from '../../lib/config';
import { fitmentCar } from '../../lib/format';
import { routes } from '../../lib/routes';
import { buildMessage, waHref } from '../../lib/whatsapp';
import type { ProductDetail, ShopSettings } from '../../lib/data/types';

/** Stand-in for the car in the "with a car" variant; the browser swaps it for the visitor's car. */
export const CAR_TOKEN = '@@CAR@@';
export const CAR_TOKEN_ENCODED = encodeURIComponent(CAR_TOKEN);

export function productLinks(settings: ShopSettings, p: ProductDetail) {
  const link = absoluteUrl(routes.product(p.slug));
  // Exactly one fitment row: say that car. Otherwise no car until the visitor picks one.
  const only = p.fitments.length === 1 ? p.fitments[0] : undefined;
  const car = only ? fitmentCar(only) : null;
  // The RM shop code stays out of the message: the customer sees it, and the link already names the part.
  const vars = { name: p.name, code: null, part_number: p.partNumber, link };
  const text = buildMessage(settings.whatsapp_template, { ...vars, car });
  return {
    text,
    href: waHref(settings.whatsapp, text),
    /** Same message with the car token in it (only when the server did not already name a car). */
    hrefWithCar: car ? null : waHref(settings.whatsapp, buildMessage(settings.whatsapp_template, { ...vars, car: CAR_TOKEN })),
  };
}

/** "Not sure it fits? Ask us with your car number": names the part and asks for the registration number. */
export function fitQuestion(settings: ShopSettings, p: ProductDetail): string {
  const ids = p.partNumber ? ` (Part no. ${p.partNumber})` : '';
  const link = absoluteUrl(routes.product(p.slug));
  return waHref(
    settings.whatsapp,
    `Hi Raghav Motors, will ${p.name}${ids} fit my car? ${link}\nMy car number:`,
  );
}
