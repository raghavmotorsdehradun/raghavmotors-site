/**
 * Product page: when the visitor's car (session) fits this part, put it in every product WhatsApp link.
 * The server renders the plain link and a twin with a car token (see components/product/wa.ts).
 */
import { carLabel, fitsCar, getCar, type FitRow } from './car-context';

const box = document.querySelector<HTMLElement>('[data-wa-car]');
if (box) {
  const plain = box.dataset.plain!;
  const withCar = box.dataset.withCar!;
  const universal = box.dataset.universal === '1';
  const fits: FitRow[] = JSON.parse(box.dataset.fits || '[]');
  const car = getCar();
  if (car) {
    const ok = universal || fitsCar(car, fits);
    if (ok) {
      const next = withCar.replace('%40%40CAR%40%40', encodeURIComponent(carLabel(car)));
      document.querySelectorAll<HTMLAnchorElement>('a[data-tap="whatsapp"]').forEach((a) => {
        if (a.getAttribute('href') === plain) a.setAttribute('href', next);
      });
    }
  }
}
