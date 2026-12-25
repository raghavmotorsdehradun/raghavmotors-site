/**
 * Product page: put the visitor's saved car into the product WhatsApp links.
 * The server renders the plain link and twins with a car token (see components/product/wa.ts):
 *  - price message: "for my <car>" when the part is listed for the car, "Please check if it fits my <car>"
 *    when it is not (general-fit parts never get a car);
 *  - "Not sure it fits?": "My car: <car>" whenever a car is saved.
 * The row under the buttons then says whether the part is listed for that car, where the visitor is looking.
 */
import { carLabel, fitsCar, getCar, type FitRow } from './car-context';

const TOKEN = '%40%40CAR%40%40';
const box = document.querySelector<HTMLElement>('[data-wa-car]');
if (box) {
  const d = box.dataset;
  const fits: FitRow[] = JSON.parse(d.fits || '[]');
  const universal = d.universal === '1';
  // Remember which link is which, so a changed car swaps the text again.
  const kinds: [string | undefined, string][] = [[d.plain, 'price'], [d.askPlain, 'ask']];
  document.querySelectorAll<HTMLAnchorElement>('a[data-tap="whatsapp"]').forEach((a) => {
    const k = kinds.find(([h]) => h && h === a.getAttribute('href'));
    if (k) a.dataset.waKind = k[1];
  });
  const apply = () => {
    const car = getCar();
    const label = car ? encodeURIComponent(carLabel(car)) : '';
    let price = d.plain!;
    let ask = d.askPlain!;
    if (car) {
      if (d.askCar) ask = d.askCar.replace(TOKEN, label);
      if (!universal) {
        const tpl = fitsCar(car, fits) ? d.withCar : d.notListed;
        if (tpl) price = tpl.replace(TOKEN, label);
      }
    }
    document.querySelectorAll<HTMLAnchorElement>('a[data-wa-kind]').forEach((a) => {
      a.setAttribute('href', a.dataset.waKind === 'ask' ? ask : price);
    });
    const row = document.querySelector<HTMLElement>('.row-link.ask > span');
    if (row) {
      row.dataset.base ??= row.textContent!;
      const mine = car ? carLabel(car, true) : '';
      row.textContent = !car || universal ? row.dataset.base
        : fitsCar(car, fits) ? `Fits your ${mine}. Ask us anything else.`
        : `Not listed for your ${mine}. Ask us to check.`;
    }
  };
  apply();
  document.addEventListener('rm:car', apply);
}
