/**
 * Jump-start form. The server already renders a working WhatsApp link (and a GET form for
 * no-JS); this script only makes it nicer: live message, models follow the make, and
 * "Use my location". WhatsApp is NEVER blocked: the send link works at every moment, with
 * whatever location or area is known when it is tapped (denied, timed out, or still waiting).
 */
import { track } from './analytics';
import { jumpMessage, mapsLink, type JumpFields } from '../components/jump/message';
import { withEnquiry } from '../components/enquiry/message';
import { waHref } from '../lib/whatsapp';
import { bindDetails, openWhatsApp, sendEnquiry, takeOverTap } from './enquiry';
import { bindModelField } from './model-field';

export { openWhatsApp };

const val = (form: HTMLFormElement, n: string) => (form.elements.namedItem(n) as HTMLInputElement | null)?.value ?? '';
/** Two controls share the name "model" (list and text box); the enabled one counts. */
const modelOf = (form: HTMLFormElement) =>
  form.querySelector<HTMLInputElement | HTMLSelectElement>('[name="model"]:not(:disabled)')?.value.trim() ?? '';
const fieldsOf = (form: HTMLFormElement): JumpFields => ({
  make: val(form, 'make'), model: modelOf(form),
  fuel: form.querySelector<HTMLInputElement>('input[name="fuel"]:checked')?.value ?? '', area: val(form, 'area'), loc: val(form, 'loc'),
  batteryBrand: val(form, 'bb'), batteryAge: val(form, 'ba'),
});

/** The jump-start message as WhatsApp would receive it now, with the name line if one is typed. */
export function buildJumpMessage(form: HTMLFormElement): string {
  return withEnquiry(jumpMessage(fieldsOf(form)), { name: val(form, 'name') });
}

const form = document.querySelector<HTMLFormElement>('[data-jump-form]');
if (form) {
  const $ = <T extends HTMLElement>(s: string) => form.querySelector<T>(s)!;
  const area = $<HTMLInputElement>('#area');
  const loc = $<HTMLInputElement>('input[name="loc"]');
  const locate = $<HTMLButtonElement>('[data-locate]');
  const locBox = $<HTMLElement>('[data-loc-added]');
  const locLine = $<HTMLElement>('[data-loc-line]');
  const remove = $<HTMLButtonElement>('[data-loc-remove]');
  const status = $<HTMLElement>('[data-loc-status]');
  const sendStatus = $<HTMLElement>('[data-send-status]');
  const preview = $<HTMLElement>('[data-preview]');
  const send = $<HTMLAnchorElement>('[data-send]');
  const wa = form.dataset.wa || '';
  const details = bindDetails($<HTMLElement>('[data-enq-fields]'));
  const tap = takeOverTap(send); // counted when WhatsApp really opens, not when a typing mistake stops it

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

  bindModelField(form, () => update());
  form.addEventListener('input', update);
  form.addEventListener('submit', (e) => { e.preventDefault(); send.click(); }); // Enter sends, like the green button

  /*
   * Nothing blocks the green button. With a usable name and number the enquiry is saved first
   * (short timeout, WhatsApp opens whatever the result); otherwise the plain link just works and
   * nothing is saved.
   */
  let sending = false;
  send.addEventListener('click', (e) => {
    if (sending) { e.preventDefault(); return; }
    // Nothing is required, but a number or email that was typed must be right: same inline error
    // as the other forms, focus on it. Empty fields never block the green button.
    if (!details.validate(false).ok) { e.preventDefault(); return; }
    if (!details.usable()) { tap.fire(); return; } // the link opens WhatsApp itself, nothing is saved
    e.preventDefault();
    sending = true;
    const v = details.read();
    const f = fieldsOf(form);
    const lbl = send.querySelector('span')!;
    const idleText = lbl.textContent || 'Send on WhatsApp';
    const give = (t: string) => { lbl.textContent = t; };
    const reset = () => { sending = false; send.removeAttribute('aria-busy'); lbl.textContent = idleText; sendStatus.textContent = ''; };
    send.setAttribute('aria-busy', 'true');
    void sendEnquiry({
      wa,
      baseMessage: jumpMessage(f),
      tap,
      timeoutMs: 1500, // the person is stranded: WhatsApp opens within 1.5 s whatever the save does
      onStatus: (t) => { give('Please wait'); sendStatus.textContent = t; },
      enquiry: {
        type: 'jump_start',
        source: 'jump_start_form',
        name: v.name,
        phone: v.phone,
        email: v.email,
        car_make: /^other$/i.test(f.make) ? '' : f.make,
        car_model: f.model,
        location_url: f.loc,
        // The database wants a place for every jump-start enquiry; an unshared one is still worth keeping.
        location_text: f.area || (f.loc ? '' : 'Not shared'),
        battery_details: [f.batteryBrand, f.batteryAge].filter(Boolean).join(', '),
      },
    }).finally(() => setTimeout(reset, 1500));
  });
  window.addEventListener('pageshow', (e) => { if (e.persisted) { sending = false; send.removeAttribute('aria-busy'); } });

  remove.addEventListener('click', () => { showLoc(''); say(''); locate.focus(); });

  locate.addEventListener('click', () => {
    if (!window.isSecureContext || !navigator.geolocation) {
      track('jump_start_location_failed', { reason: 'unsupported' });
      say("Location isn't available on this phone or browser. Type your area or a landmark below.", true);
      return;
    }
    locate.disabled = true;
    locate.setAttribute('aria-busy', 'true');
    locate.querySelector('span')!.textContent = 'Finding your location';
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        idle();
        showLoc(mapsLink(pos.coords.latitude, pos.coords.longitude));
        track('jump_start_location_shared'); // never the coordinates
        // The box already says "Location added": clear the status line and move focus into the box,
        // since the button that had focus is now hidden (a screen reader reads the box).
        say('');
        locBox.focus();
      },
      (err) => {
        idle();
        track('jump_start_location_failed', {
          reason: err.code === err.PERMISSION_DENIED ? 'denied' : err.code === err.TIMEOUT ? 'timeout' : 'unavailable',
        });
        say(
          err.code === err.PERMISSION_DENIED
            ? "Location is blocked, so we couldn't read it. Type your area or a landmark below."
            : err.code === err.TIMEOUT
              ? 'Could not get your location in time. Type your area or a landmark below.'
              : 'Could not read your location. Type your area or a landmark below.',
          true,
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });

  update();
}
