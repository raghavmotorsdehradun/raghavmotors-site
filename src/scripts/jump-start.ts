/**
 * Jump-start form. The server already renders a working WhatsApp link (and a GET form for
 * no-JS); this script only makes it nicer: live message, models follow the make, and
 * "Use my location". WhatsApp is NEVER blocked: the send link works at every moment, with
 * whatever location or area is known when it is tapped (denied, timed out, or still waiting).
 */
import { jumpMessage, mapsLink, type JumpFields } from '../components/jump/message';
import { waHref } from '../lib/whatsapp';

export function buildJumpMessage(form: HTMLFormElement): string {
  const v = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | null)?.value ?? '';
  const f: JumpFields = { make: v('make'), model: v('model'), area: v('area'), loc: v('loc'), batteryBrand: v('bb'), batteryAge: v('ba') };
  return jumpMessage(f);
}

/** Open WhatsApp from a tap. Used by the E1 save step; the plain link does the same without JS. */
export function openWhatsApp(href: string): void {
  const w = window.open(href, '_blank', 'noopener');
  if (!w) location.href = href;
}

const form = document.querySelector<HTMLFormElement>('[data-jump-form]');
if (form) {
  const $ = <T extends HTMLElement>(s: string) => form.querySelector<T>(s)!;
  const make = $<HTMLSelectElement>('#make');
  const list = $<HTMLDataListElement>('#models');
  const area = $<HTMLInputElement>('#area');
  const loc = $<HTMLInputElement>('input[name="loc"]');
  const locate = $<HTMLButtonElement>('[data-locate]');
  const locBox = $<HTMLElement>('[data-loc-added]');
  const locLine = $<HTMLElement>('[data-loc-line]');
  const remove = $<HTMLButtonElement>('[data-loc-remove]');
  const status = $<HTMLElement>('[data-loc-status]');
  const preview = $<HTMLElement>('[data-preview]');
  const send = $<HTMLAnchorElement>('[data-send]');
  const models: Record<string, string[]> = JSON.parse(form.dataset.models || '{}');
  const wa = form.dataset.wa || '';

  const update = () => {
    const msg = buildJumpMessage(form);
    preview.textContent = msg;
    send.setAttribute('href', waHref(wa, msg));
  };
  const showLoc = (link: string) => {
    loc.value = link;
    locLine.textContent = link;
    locBox.hidden = !link;
    locate.hidden = !!link;
    update();
  };
  const say = (text: string, focusArea = false) => {
    status.textContent = text;
    if (focusArea) area.focus();
  };
  const idle = () => { locate.disabled = false; locate.removeAttribute('aria-busy'); locate.querySelector('span')!.textContent = 'Use my location'; };

  make.addEventListener('change', () => {
    list.replaceChildren(...(models[make.value] ?? []).map((n) => Object.assign(document.createElement('option'), { value: n })));
    update();
  });
  form.addEventListener('input', update);
  form.addEventListener('submit', (e) => e.preventDefault()); // Enter must not reload; the green link does the work

  remove.addEventListener('click', () => { showLoc(''); say(''); locate.focus(); });

  locate.addEventListener('click', () => {
    if (!window.isSecureContext || !navigator.geolocation) {
      say('Location is not available on this phone or browser. Type your area or a landmark below.', true);
      return;
    }
    locate.disabled = true;
    locate.setAttribute('aria-busy', 'true');
    locate.querySelector('span')!.textContent = 'Finding you';
    say('Finding your location. You can send on WhatsApp now if you prefer.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        idle();
        showLoc(mapsLink(pos.coords.latitude, pos.coords.longitude));
        say('Location added.');
      },
      (err) => {
        idle();
        say(
          err.code === err.PERMISSION_DENIED
            ? 'Location is blocked, so we could not read it. Type your area or a landmark below.'
            : err.code === err.TIMEOUT
              ? 'Could not find you in time. Type your area or a landmark below.'
              : 'Could not read your location. Type your area or a landmark below.',
          true,
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });

  update();
}
