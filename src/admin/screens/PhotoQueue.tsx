/**
 * Photo queue: products without a photo of their own, one at a time, most asked first. Take or choose a photo,
 * it is prepared with the same pipeline as the product editor, then saved as the product's cover photo.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useAdmin } from '../ctx';
import { leadsApi, seedDemo } from '../data/enquiries-api';
import { processProductPhoto, type ProcessResult } from '../photos/pipeline';
import type { AdminCatalogue, AdminProduct } from '../store/types';
import { store as session } from '../lib';
import { Icon, Notice, Spinner } from '../ui';
import { PageHead, errText, useTitle } from './common';
import { sinceOfSpan } from './Asked';
import './extra.css';

const skippedStore = session<string[]>('rm-admin-photoq-skipped', []);

/** Products that need their own photo (none, or only the shared brand photo), unless hidden. */
const needsPhoto = (p: AdminProduct) => p.status !== 'hidden' && (!p.thumb || p.familyPhoto);

/** Queue order: most asked first, then the shop's category order, then name. */
export function buildQueue(cat: AdminCatalogue, asks: Map<string, number>, categoryId: string): AdminProduct[] {
  const catById = new Map(cat.categories.map((c) => [c.id, c]));
  const rank = (id: string) => {
    const c = catById.get(id);
    const top = c?.parentId ? catById.get(c.parentId) : c;
    return (top?.sortOrder ?? 9999) * 10_000 + (c?.sortOrder ?? 0);
  };
  const inCat = (p: AdminProduct) => {
    if (!categoryId) return true;
    const c = catById.get(p.categoryId);
    return p.categoryId === categoryId || c?.parentId === categoryId;
  };
  return cat.products.filter((p) => needsPhoto(p) && inCat(p)).sort((a, b) =>
    (asks.get(b.slug) ?? 0) - (asks.get(a.slug) ?? 0) || rank(a.categoryId) - rank(b.categoryId) || a.name.localeCompare(b.name));
}

export function photoQueueCount(cat: AdminCatalogue): number {
  return cat.products.filter(needsPhoto).length;
}

type Stage = 'decode' | 'model' | 'cutout' | 'compose' | 'encode';
const STAGE_TEXT: Record<Stage, string> = {
  decode: 'Preparing', model: 'Downloading cleaner (first time only)', cutout: 'Removing background', compose: 'Framing', encode: 'Saving',
};

interface Job {
  file: File;
  srcUrl: string;
  keepOriginal: boolean;
  status: 'working' | 'ready' | 'error';
  stage: Stage;
  pct: number;
  result?: ProcessResult;
  resultUrl?: string;
  error?: string;
}

export function PhotoQueueScreen() {
  useTitle('Photo queue');
  const { catalogue: cat, store, reload, toast } = useAdmin();
  const [asks, setAsks] = useState<Map<string, number> | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [skipped, setSkipped] = useState<string[]>(() => skippedStore.get());
  const [snapshot, setSnapshot] = useState<string[] | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const jobRef = useRef<Job | null>(null);
  jobRef.current = job;
  const seq = useRef(0);

  // Most asked over 90 days decides the order (failing to load it just means plain category order).
  useEffect(() => {
    seedDemo(cat.products);
    leadsApi().mostAsked(sinceOfSpan('90')).then(
      (rows) => setAsks(new Map(rows.map((r) => [r.product_ref, r.asks]))),
      () => setAsks(new Map()),
    );
  }, []);
  // The order is fixed when the screen opens or the category changes, so a saved photo does not shuffle the line.
  useEffect(() => {
    if (!asks) return;
    setSnapshot(buildQueue(cat, asks, categoryId).map((p) => p.id));
  }, [asks, categoryId]);
  useEffect(() => () => dropJob(jobRef.current), []);

  const byId = useMemo(() => new Map(cat.products.map((p) => [p.id, p])), [cat.products]);
  const remaining = useMemo(
    () => (snapshot ?? []).filter((id) => !skipped.includes(id) && byId.get(id) && needsPhoto(byId.get(id)!)),
    [snapshot, skipped, byId],
  );
  const current = remaining[0] ? byId.get(remaining[0]) ?? null : null;
  const total = snapshot?.length ?? 0;
  const position = Math.min(total, total - remaining.length + 1);
  const tops = cat.categories.filter((c) => !c.parentId && !c.hidden);
  const catName = (id: string) => cat.categories.find((c) => c.id === id)?.name ?? '';

  function dropJob(j: Job | null) {
    if (!j) return;
    URL.revokeObjectURL(j.srcUrl);
    if (j.resultUrl) URL.revokeObjectURL(j.resultUrl);
  }

  function run(file: File, keepOriginal: boolean, srcUrl?: string) {
    const my = ++seq.current;
    const base: Job = { file, srcUrl: srcUrl ?? URL.createObjectURL(file), keepOriginal, status: 'working', stage: 'decode', pct: 0 };
    setJob(base); setErr('');
    processProductPhoto(file, {
      removeBackground: !keepOriginal,
      onProgress: (stage, pct) => { if (my === seq.current) setJob((j) => (j ? { ...j, stage, pct } : j)); },
    }).then(
      (result) => { if (my === seq.current) setJob((j) => (j ? { ...j, status: 'ready', result, resultUrl: URL.createObjectURL(result.full) } : j)); },
      (e) => { if (my === seq.current) setJob((j) => (j ? { ...j, status: 'error', error: (e as Error)?.message || 'This photo could not be prepared.' } : j)); },
    );
  }

  function picked(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    dropJob(job);
    run(f, false);
  }

  function discard() { seq.current++; dropJob(job); setJob(null); }

  function keepOriginal() {
    if (!job) return;
    if (job.resultUrl) URL.revokeObjectURL(job.resultUrl);
    run(job.file, true, job.srcUrl);
  }

  function skip() {
    if (!current) return;
    const next = [...skipped, current.id];
    setSkipped(next); skippedStore.set(next);
    discard();
  }

  function showSkipped() { setSkipped([]); skippedStore.clear(); }

  async function usePhoto() {
    if (!job?.result || !current) return;
    setSaving(true); setErr('');
    try {
      const r = job.result;
      const uploaded = await store.photos.upload(current.id, r.full, r.thumb, r.ext);
      const photo = job.keepOriginal ? { ...uploaded, original: true } : uploaded;
      const pe = await store.products.get(current.id);
      await store.products.save(current.id, { ...pe.doc, photos: [photo, ...pe.doc.photos] }, pe.status);
      await reload();
      toast('Photo saved');
      seq.current++; dropJob(job); setJob(null);
    } catch (x) { setErr(errText(x)); }
    finally { setSaving(false); }
  }

  const waiting = !snapshot;
  const meta = current ? [current.brand, current.partNumber ? `Part no. ${current.partNumber}` : null, current.code].filter(Boolean) : [];

  return (
    <div class="pq-screen">
      <PageHead title="Photo queue" sub="Products that still need their own photo, most asked first." />
      <div class="pq-top">
        <div class="a-select-wrap">
          <label class="sr-only" for="pq-cat">Category</label>
          <select id="pq-cat" value={categoryId} disabled={!!job} onChange={(e) => setCategoryId((e.target as HTMLSelectElement).value)}>
            <option value="">All categories</option>
            {tops.map((c) => <option value={c.id}>{c.name}</option>)}
          </select>
          <Icon name="chevron" size={16} />
        </div>
        {current && <div class="pq-pos" aria-live="polite">{position} of {total}{skipped.length > 0 && <> · <button type="button" class="a-textbtn" onClick={showSkipped}>Bring back {skipped.length} skipped</button></>}</div>}
      </div>

      {waiting && <Spinner />}

      {snapshot && !current && (
        <div class="pq-done">
          <h2>{total === 0 ? 'No photos to take' : 'All done'}</h2>
          <p class="a-hint">{total === 0 ? 'Every product here already has its own photo.' : skipped.length ? `You skipped ${skipped.length}. They are still waiting.` : 'Every product in this list now has a photo.'}</p>
          {skipped.length > 0 && <button type="button" class="a-btn" onClick={showSkipped}>Bring back skipped products</button>}
          <a class="a-btn" href="#/products?photo=none">See products without a photo</a>
        </div>
      )}

      {current && (
        <div class="pq-card">
          {!job && (
            <div class="pq-hero">
              {current.thumb ? <img src={current.thumb} alt={`Shared photo for ${current.name}`} /> : <span>No photo yet</span>}
            </div>
          )}
          <h2 class="pq-name">{current.name}</h2>
          <div class="pq-meta">
            {meta.length > 0 && <span>{meta.join(' · ')}</span>}
            <span>{catName(current.categoryId)}{current.familyPhoto ? ' · Shared brand photo for now' : ''}</span>
          </div>

          {err && <Notice tone="error">{err}</Notice>}

          {!job && (
            <div class="pq-btns">
              <label class="a-btn is-primary is-big pq-pick is-wide"><Icon name="camera" size={20} />Take photo<input type="file" accept="image/*" capture="environment" onChange={picked} /></label>
              <label class="a-btn is-big pq-pick">Choose from library<input type="file" accept="image/*" onChange={picked} /></label>
              <button type="button" class="a-btn is-big" onClick={skip}>Skip</button>
              <a class="a-btn is-wide" href={`#/products/${current.id}`}>Open product</a>
            </div>
          )}

          {job && (
            <div class="pq-work" role="group" aria-label="Photo being prepared">
              <div class="pq-pair">
                <figure><img src={job.srcUrl} alt="Original photo" /><figcaption>Original</figcaption></figure>
                {job.status === 'ready' && job.resultUrl && <figure><img src={job.resultUrl} alt="Prepared photo" /><figcaption>{job.keepOriginal ? 'Original background' : job.result?.cleaned ? 'Cleaned' : 'Ready'}</figcaption></figure>}
              </div>
              {job.status === 'working' && (
                <div class="pq-state" role="status"><span>{STAGE_TEXT[job.stage]}…</span><span class="pq-bar"><i style={{ width: `${Math.max(6, job.pct)}%` }} /></span></div>
              )}
              {job.status === 'error' && <div class="pq-state pq-err" role="alert">{job.error}</div>}
              <div class="pq-btns">
                {job.status === 'ready' && <button type="button" class="a-btn is-primary is-big is-wide" disabled={saving} onClick={usePhoto}>{saving ? 'Saving…' : 'Use photo'}</button>}
                {job.status === 'ready' && job.result?.cleaned && !job.keepOriginal && <button type="button" class="a-btn is-big" disabled={saving} onClick={keepOriginal}>Keep original background</button>}
                <button type="button" class="a-btn is-big" disabled={saving} onClick={discard}>{job.status === 'ready' ? 'Retake' : job.status === 'error' ? 'Try another photo' : 'Cancel'}</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
