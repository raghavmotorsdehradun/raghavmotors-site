import { useEffect, useRef, useState } from 'preact/hooks';
import type { Settings } from '../data/types';
import { AppError } from '../data/errors';
import { buildMessage } from '../../lib/whatsapp';
import { Field, Notice, Spinner, useApp } from '../ui';

type Errs = Partial<Record<keyof Settings, string>>;
const PLACEHOLDERS = ['{name}', '{code}', '{part_number}', '{car}', '{link}'];
const isUrl = (v: string) => /^https?:\/\/\S+\.\S+/i.test(v);

export function validateSettings(s: Settings): Errs {
  const e: Errs = {};
  if (!s.shop_name.trim()) e.shop_name = 'Type the shop name.';
  const wa = s.whatsapp.replace(/\D/g, '');
  if (!/^91[0-9]{10}$/.test(wa)) e.whatsapp = 'WhatsApp number must be 91 then 10 digits, like 919719191710. No spaces or plus sign.';
  const ph = s.phone.replace(/\D/g, '');
  if (!/^[0-9]{10,13}$/.test(ph)) e.phone = 'Phone number must be 10 to 13 digits, like 09719191710.';
  const alt = (s.phone_alt ?? '').replace(/[\s-]/g, '');
  if (alt && !/^[0-9]{10,13}$/.test(alt)) e.phone_alt = 'Second phone must be 10 to 13 digits, like 07536013474, or leave it empty.';
  if (!s.address.trim()) e.address = 'Type the shop address.';
  if (!s.hours_text.trim()) e.hours_text = 'Type the opening hours.';
  if (!s.supply_note.trim()) e.supply_note = 'Type the supply note.';
  for (const k of ['map_url', 'instagram_url', 'facebook_url', 'google_profile_url', 'banner_link'] as const) {
    const v = (s[k] || '').trim();
    if (v && !(isUrl(v) || (k === 'banner_link' && v.startsWith('/')))) e[k] = 'Start the link with https://';
  }
  if ((s.banner_title || '').length > 80) e.banner_title = `Banner title is ${(s.banner_title || '').length - 80} too long (80 characters at most).`;
  if ((s.banner_text || '').length > 200) e.banner_text = `Banner text is ${(s.banner_text || '').length - 200} too long (200 characters at most).`;
  if (!s.stock_label_in.trim()) e.stock_label_in = 'Type the wording for "in stock".';
  if (!s.stock_label_order.trim()) e.stock_label_order = 'Type the wording for "on order".';
  const t = s.whatsapp_template.trim();
  if (!t) e.whatsapp_template = 'Type the message customers will send.';
  else {
    const bad = (t.match(/\{[^}]*\}/g) || []).find((p) => !PLACEHOLDERS.includes(p));
    if (bad) e.whatsapp_template = `${bad} is not a known placeholder. Use ${PLACEHOLDERS.join(' ')}.`;
  }
  return e;
}

const clean = (s: Settings): Settings => {
  const n = (v: string | null) => ((v ?? '').trim() === '' ? null : (v as string).trim());
  return {
    ...s,
    shop_name: s.shop_name.trim(), address: s.address.trim(), hours_text: s.hours_text.trim(), supply_note: s.supply_note.trim(),
    whatsapp: s.whatsapp.replace(/\D/g, ''), phone: s.phone.replace(/\D/g, ''),
    phone_alt: (s.phone_alt ?? '').replace(/\D/g, '') || null,
    map_url: n(s.map_url), instagram_url: n(s.instagram_url), facebook_url: n(s.facebook_url), google_profile_url: n(s.google_profile_url),
    banner_title: n(s.banner_title), banner_text: n(s.banner_text), banner_link: n(s.banner_link),
    stock_label_in: s.stock_label_in.trim(), stock_label_order: s.stock_label_order.trim(), whatsapp_template: s.whatsapp_template.trim(),
  };
};

export function SettingsScreen() {
  const { data, toast, expired } = useApp();
  const [base, setBase] = useState<Settings | null>(null);
  const [s, setS] = useState<Settings | null>(null);
  const [errs, setErrs] = useState<Errs>({});
  const [loadErr, setLoadErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState('');
  const tpl = useRef<HTMLTextAreaElement>(null);

  const load = async () => { try { setLoadErr(''); const v = await data.settings.get(); setBase(v); setS(v); } catch (e) { setLoadErr((e as AppError).message); } };
  useEffect(() => { load(); }, []);
  const dirty = !!s && !!base && JSON.stringify(s) !== JSON.stringify(base);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  if (loadErr) return <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: load }}>{loadErr}</Notice></div>;
  if (!s || !base) return <Spinner />;

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => { setS({ ...s, [k]: v }); if (errs[k]) setErrs({ ...errs, [k]: undefined }); };
  const text = (k: keyof Settings, label: string, o: { hint?: string; mono?: boolean; type?: string; inputMode?: 'tel' | 'numeric' | 'url' | 'text'; counter?: number } = {}) => {
    const v = (s[k] as string | null) ?? '';
    return (
      <Field label={label} id={'s-' + k} error={errs[k]} hint={o.hint} right={o.counter ? <span class={'a-count-s' + (v.length > o.counter ? ' is-over' : '')}>{v.length} / {o.counter}</span> : undefined}>
        <input id={'s-' + k} class={o.mono ? 'mono-input' : ''} type={o.type || 'text'} inputMode={o.inputMode} autoComplete="off" autoCapitalize="none" spellcheck={false} value={v} aria-invalid={!!errs[k]} aria-describedby={errs[k] ? `s-${k}-err` : undefined} onInput={(e) => set(k, (e.target as HTMLInputElement).value as never)} />
      </Field>
    );
  };

  function insert(p: string) {
    const el = tpl.current;
    const cur = s!.whatsapp_template;
    if (!el) return set('whatsapp_template', cur + p);
    const a = el.selectionStart ?? cur.length, b = el.selectionEnd ?? cur.length;
    set('whatsapp_template', cur.slice(0, a) + p + cur.slice(b));
    setTimeout(() => { el.focus(); el.setSelectionRange(a + p.length, a + p.length); }, 0);
  }

  async function save(e: Event) {
    e.preventDefault();
    const er = validateSettings(s!);
    setErrs(er);
    setSaveErr('');
    const first = Object.keys(er)[0];
    if (first) { document.getElementById('s-' + first)?.focus(); return; }
    setSaving(true);
    try {
      const v = clean(s!);
      await data.settings.save(v);
      setBase(v); setS(v);
      toast({ text: 'Saved. The website shows the new details within a minute.' });
    } catch (x) {
      const err = x as AppError;
      if (err.kind === 'expired') return expired();
      setSaveErr(err.message);
    } finally { setSaving(false); }
  }

  const preview = buildMessage(s.whatsapp_template, { name: 'Front brake pad set', code: 'RM1001', part_number: 'BP-1042-F', car: 'Maruti Swift', link: 'https://your-site/part/front-brake-pad-set' });
  const previewNoPart = buildMessage(s.whatsapp_template, { name: 'Floor mat set', code: 'RM1026', part_number: '', car: '', link: 'https://your-site/part/floor-mat-set' });

  return (
    <form class="a-form" onSubmit={save} noValidate>
      <h2 class="a-h">Contact</h2>
      {text('phone', 'Phone number (for calls)', { mono: true, inputMode: 'tel', hint: 'Digits only, like 09719191710.' })}
      {text('phone_alt', 'Second phone (calls only)', { mono: true, inputMode: 'tel', hint: 'Optional. Shown as a second number to call. WhatsApp and the Call button use the main number.' })}
      {text('whatsapp', 'WhatsApp number', { mono: true, inputMode: 'numeric', hint: 'Country code 91 then 10 digits, like 919719191710.' })}

      <h2 class="a-h">Shop</h2>
      {text('shop_name', 'Shop name')}
      <Field label="Address" id="s-address" error={errs.address}>
        <textarea id="s-address" rows={2} value={s.address} aria-invalid={!!errs.address} onInput={(e) => set('address', (e.target as HTMLTextAreaElement).value)} />
      </Field>
      {text('hours_text', 'Opening hours', { hint: 'Like "Open 10 AM to 8 PM, all 7 days".' })}
      {text('supply_note', 'Supply note', { hint: 'Shown with the hours, like "Parts supplied 24x7 on call or WhatsApp".' })}
      {text('map_url', 'Google Maps link', { type: 'url', inputMode: 'url', hint: 'Optional. Leave empty to search the address.' })}

      <h2 class="a-h">Social links (optional)</h2>
      {text('instagram_url', 'Instagram', { type: 'url', inputMode: 'url' })}
      {text('facebook_url', 'Facebook', { type: 'url', inputMode: 'url' })}
      {text('google_profile_url', 'Google business profile', { type: 'url', inputMode: 'url' })}

      <h2 class="a-h">Home page banner (optional)</h2>
      {text('banner_title', 'Banner title', { counter: 80 })}
      <Field label="Banner text" id="s-banner_text" error={errs.banner_text} right={<span class={'a-count-s' + ((s.banner_text || '').length > 200 ? ' is-over' : '')}>{(s.banner_text || '').length} / 200</span>}>
        <textarea id="s-banner_text" rows={3} value={s.banner_text ?? ''} aria-invalid={!!errs.banner_text} onInput={(e) => set('banner_text', (e.target as HTMLTextAreaElement).value)} />
      </Field>
      {text('banner_link', 'Banner link', { type: 'url', inputMode: 'url', hint: 'Optional. Starts with https://' })}

      <h2 class="a-h">Stock wording</h2>
      {text('stock_label_in', 'When a part is in stock')}
      {text('stock_label_order', 'When a part is on order')}

      <h2 class="a-h">WhatsApp message</h2>
      <Field label="What customers send when they tap the WhatsApp button on a part" id="s-whatsapp_template" error={errs.whatsapp_template} hint="Tap a word below to put it in. The site fills it in for each part.">
        <textarea id="s-whatsapp_template" ref={tpl} rows={4} value={s.whatsapp_template} aria-invalid={!!errs.whatsapp_template} aria-describedby={errs.whatsapp_template ? 's-whatsapp_template-err' : undefined} onInput={(e) => set('whatsapp_template', (e.target as HTMLTextAreaElement).value)} />
      </Field>
      <div class="a-ph" role="group" aria-label="Placeholders">
        {PLACEHOLDERS.map((p) => <button type="button" class="a-btn is-sm mono" onClick={() => insert(p)}>{p}</button>)}
      </div>
      <div class="a-preview" aria-live="polite">
        <div class="a-label">Preview, a part with a number and a car</div>
        <p>{preview}</p>
        <div class="a-label">Preview, a part with no part number and no car</div>
        <p>{previewNoPart}</p>
      </div>

      <div class="a-savebar is-inline">
        {saveErr && <div class="a-savebar-err" role="alert"><span>{saveErr}</span></div>}
        {Object.keys(errs).some((k) => errs[k as keyof Settings]) && <div class="a-savebar-err" role="alert"><span>Fix the fields marked above, then save.</span></div>}
        <div class="a-savebar-btns no-delete"><button type="submit" class="a-btn is-primary is-big" disabled={saving}>{saving ? 'Saving…' : dirty ? 'Save settings' : 'Saved'}</button></div>
      </div>
    </form>
  );
}
