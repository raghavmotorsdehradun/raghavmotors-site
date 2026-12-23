/** The two website settings the shop changes itself: review counts (often) and the look (rarely). */
import { useEffect, useState } from 'preact/hooks';
import { googleRating, justdial } from '../../content/reviews';
import { MAX_REVIEW_COUNT, isReviewCount, reviewsFrom } from '../../lib/review-counts';
import { useAdmin } from '../ctx';
import { AppError } from '../data/errors';
import { useLeaveGuard } from '../leave-guard';
import type { ReviewCountFields, ReviewCountPatch, SiteTheme } from '../store/types';
import { applyAdminTheme, rememberedTheme } from '../theme';
import { Field, Icon, Notice, Segmented } from '../ui';
import { PageHead, siteHref, useTitle } from './common';

const SCORES = [
  { key: 'google', label: 'Google reviews' },
  { key: 'justdial', label: 'Justdial ratings' },
] as const;
type ScoreKey = (typeof SCORES)[number]['key'];
type Texts = Record<ScoreKey, string>;

/** What the website shows now for both: the saved number and month, else the built-in ones. */
function onSite(saved: ReviewCountFields | null) {
  const r = reviewsFrom(saved ?? {});
  return { google: r.googleRating, justdial: r.justdial };
}

/** Review counts: the Google and Justdial numbers the website shows. Saves only what was changed. */
export function ReviewsScreen() {
  useTitle('Review counts');
  const { store, toast } = useAdmin();
  // undefined: loading; null: the database has no columns for the counts yet
  const [saved, setSaved] = useState<ReviewCountFields | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<Texts>({ google: '', justdial: '' });
  const [errors, setErrors] = useState<Partial<Texts>>({});
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setFailed(false);
    try {
      const c = await store.settings.getReviewCounts();
      const now = onSite(c);
      setSaved(c);
      setDraft({ google: String(now.google.count), justdial: String(now.justdial.count) });
    } catch {
      setSaved(undefined);
      setFailed(true);
    }
  };
  useEffect(() => { load(); }, []);

  const ready = !!saved;
  const now = saved === undefined ? null : onSite(saved);
  useLeaveGuard(() => ready && !!now && SCORES.some((s) => draft[s.key] !== String(now[s.key].count)));

  const save = async (e: Event) => {
    e.preventDefault();
    if (busy || !now || !ready) return;
    const bad: Partial<Texts> = {};
    const patch: ReviewCountPatch = {};
    for (const { key } of SCORES) {
      const text = draft[key].replace(/[,\s]/g, '');
      const n = /^\d+$/.test(text) ? Number(text) : NaN;
      if (!text) bad[key] = 'Type the number.';
      else if (Number.isNaN(n)) bad[key] = 'Use digits only.';
      else if (!isReviewCount(n)) bad[key] = `Type 1 to ${MAX_REVIEW_COUNT}.`;
      else if (n !== now[key].count) patch[key] = n;
    }
    setErrors(bad);
    const first = SCORES.find((s) => bad[s.key]);
    if (first) { document.getElementById(`count-${first.key}`)?.focus(); return; }
    if (!Object.keys(patch).length) { toast('No change to save.'); return; }
    setBusy(true);
    try {
      await store.settings.setReviewCounts(patch);
      toast('Review counts saved. Customers see them within a minute.');
      await load();
    } catch (e2) {
      toast(e2 instanceof AppError ? e2.message : 'Not saved. Check your internet and try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHead title="Review counts" sub="The number of reviews the website shows." />
      <form class="a-look-body" onSubmit={save} noValidate>
        <p class="a-look-text">Check the numbers on Google and Justdial, type them here and tap Save.</p>
        <p class="a-look-preview">
          <a class="a-link" href={googleRating.url} target="_blank" rel="noopener">Open Google<Icon name="site" size={15} /></a>
          <a class="a-link" href={justdial.url} target="_blank" rel="noopener">Open Justdial<Icon name="site" size={15} /></a>
        </p>
        {saved === null && <Notice tone="warn">Review counts cannot be changed yet: the database needs a small update first. Ask the person who set up the site.</Notice>}
        {failed && <Notice tone="error" action={{ label: 'Retry', run: load }}>Could not load the counts. Check your internet.</Notice>}
        <div class="a-look-seg a-grid2">
          {SCORES.map((s) => (
            <Field label={s.label} id={`count-${s.key}`} error={errors[s.key]} hint={now ? `Now ${now[s.key].count}, ${now[s.key].asOf}` : 'Loading…'}>
              <input
                id={`count-${s.key}`} class="mono-input" type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" enterKeyHint="done"
                value={draft[s.key]} disabled={!ready || busy}
                aria-invalid={!!errors[s.key]} aria-describedby={errors[s.key] ? `count-${s.key}-err` : `count-${s.key}-hint`}
                onInput={(e) => { const v = e.currentTarget.value; setDraft((d) => ({ ...d, [s.key]: v })); setErrors((x) => ({ ...x, [s.key]: undefined })); }}
              />
            </Field>
          ))}
        </div>
        <button type="submit" class="a-btn is-primary a-look-seg" disabled={!ready || busy}>{busy ? 'Saving…' : 'Save'}</button>
      </form>
    </>
  );
}

const LOOKS: { value: SiteTheme; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
];

/** Website look: Dark or Light for the public site (and this admin). Saves on tap. */
export function LookScreen() {
  useTitle('Website look');
  const { store, toast } = useAdmin();
  const [look, setLook] = useState<SiteTheme>(rememberedTheme);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    store.settings.getTheme().then((t) => { if (live) { setLook(t); applyAdminTheme(t); } }, () => {});
    return () => { live = false; };
  }, []);

  const pick = async (t: SiteTheme) => {
    if (busy || t === look) return;
    const before = look;
    setLook(t);
    setBusy(true);
    try {
      await store.settings.setTheme(t);
      applyAdminTheme(t);
      toast(`Website look set to ${t === 'light' ? 'Light' : 'Dark'}. Customers see it within a minute.`);
    } catch (e) {
      setLook(before);
      toast(e instanceof AppError ? e.message : 'Not saved. Check your internet and try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHead title="Website look" sub="Colours of the website for every customer. This admin follows it too." />
      <div class="a-look-body">
        <div class={busy ? 'a-look-seg is-busy' : 'a-look-seg'} aria-busy={busy}>
          <Segmented label="Website look" value={look} options={LOOKS} onChange={pick} />
        </div>
        <p class="a-look-preview">
          <span>Preview first:</span>
          {LOOKS.map((o) => (
            <a class="a-link" href={siteHref(`/?theme=${o.value}`)} target="_blank" rel="noopener">
              {o.label}<Icon name="site" size={15} />
            </a>
          ))}
        </p>
      </div>
    </>
  );
}
