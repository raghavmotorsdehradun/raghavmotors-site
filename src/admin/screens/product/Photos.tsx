import { useEffect, useRef, useState } from 'preact/hooks';
import type { MutableRef } from 'preact/hooks';
import { processProductPhoto, type ProcessResult } from '../../photos/pipeline';
import { Ic, MoveButtons, moveItem } from './controls';
import { uid, type Draft, type PhotoItem } from './model';

interface Props {
  d: Draft;
  set: (p: Partial<Draft>) => void;
  /** Thumb of the shared brand photo the product shows now when it has none of its own. */
  sharedThumb: string | null;
  confirm: (o: { title: string; body?: string; ok: string; danger?: boolean }) => Promise<boolean>;
  isNew: boolean;
  /** Lets the editor's Save see photos still in the queue and add the prepared ones. */
  apiRef?: MutableRef<PhotosApi | null>;
  /** Number of photos picked but not added yet (being prepared or ready). */
  onJobs?: (n: number) => void;
}

export interface PhotosApi {
  state(): { busy: number; ready: number };
  /** Adds every prepared photo to the product (as "Use this" would) and returns the new items. */
  adopt(): PhotoItem[];
}

type Stage = 'decode' | 'model' | 'cutout' | 'compose' | 'encode';
const STAGE_TEXT: Record<Stage, string> = {
  decode: 'Preparing',
  model: 'Downloading cleaner (first time only)',
  cutout: 'Removing background',
  compose: 'Framing',
  encode: 'Saving',
};

interface Job {
  id: string;
  file: File;
  srcUrl: string;
  status: 'queued' | 'working' | 'ready' | 'error';
  stage: Stage;
  pct: number;
  keepOriginal: boolean;
  result?: ProcessResult;
  resultUrl?: string;
  error?: string;
}

export function Photos({ d, set, sharedThumb, confirm, isNew, apiRef, onJobs }: Props) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const jobsRef = useRef<Job[]>([]);
  jobsRef.current = jobs;
  const running = useRef(false);
  const pick = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{ id: string } | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const dRef = useRef(d);
  dRef.current = d;

  const patch = (id: string, p: Partial<Job>) => setJobs((js) => js.map((j) => (j.id === id ? { ...j, ...p } : j)));

  // One photo at a time: take the next queued job whenever nothing is running.
  useEffect(() => {
    if (running.current) return;
    const next = jobs.find((j) => j.status === 'queued');
    if (!next) return;
    running.current = true;
    patch(next.id, { status: 'working', stage: 'decode', pct: 0 });
    processProductPhoto(next.file, {
      removeBackground: !next.keepOriginal,
      onProgress: (stage, pct) => patch(next.id, { stage, pct }),
    })
      .then((res) => {
        const resultUrl = URL.createObjectURL(res.full);
        patch(next.id, { status: 'ready', result: res, resultUrl });
      })
      .catch((e) => patch(next.id, { status: 'error', error: (e as Error)?.message || 'This photo could not be prepared.' }))
      .finally(() => { running.current = false; setJobs((js) => [...js]); });
  }, [jobs]);

  useEffect(() => () => { jobsRef.current.forEach((j) => { URL.revokeObjectURL(j.srcUrl); if (j.resultUrl) URL.revokeObjectURL(j.resultUrl); }); }, []);

  const open = jobs.filter((j) => j.status !== 'error').length;
  useEffect(() => { onJobs?.(open); }, [open]);
  useEffect(() => () => onJobs?.(0), []);
  if (apiRef) {
    apiRef.current = {
      state: () => ({
        busy: jobsRef.current.filter((j) => j.status === 'queued' || j.status === 'working').length,
        ready: jobsRef.current.filter((j) => j.status === 'ready' && j.result).length,
      }),
      adopt: () => {
        const ready = jobsRef.current.filter((j) => j.status === 'ready' && j.result);
        const items = ready.map((j) => toItem(j));
        if (items.length) set({ photos: [...dRef.current.photos, ...items] });
        ready.forEach((j) => dropJob(j.id));
        return items;
      },
    };
  }

  function toItem(j: Job): PhotoItem {
    const r = j.result!;
    return { id: uid('p'), pending: { full: r.full, thumb: r.thumb, ext: r.ext, original: j.keepOriginal, url: URL.createObjectURL(r.thumb) } };
  }

  function addFiles(files: FileList | null) {
    if (!files || !files.length) return;
    const add: Job[] = [...files].map((file) => ({ id: uid('j'), file, srcUrl: URL.createObjectURL(file), status: 'queued', stage: 'decode', pct: 0, keepOriginal: false }));
    setJobs((js) => [...js, ...add]);
  }
  function dropJob(id: string) {
    const j = jobsRef.current.find((x) => x.id === id);
    if (j) { URL.revokeObjectURL(j.srcUrl); if (j.resultUrl) URL.revokeObjectURL(j.resultUrl); }
    setJobs((js) => js.filter((x) => x.id !== id));
  }
  function useResult(j: Job) {
    if (!j.result) return;
    set({ photos: [...dRef.current.photos, toItem(j)] });
    dropJob(j.id);
  }
  function rerunOriginal(j: Job) {
    if (j.resultUrl) URL.revokeObjectURL(j.resultUrl);
    patch(j.id, { status: 'queued', keepOriginal: true, result: undefined, resultUrl: undefined, pct: 0 });
  }

  async function removePhoto(p: PhotoItem, i: number) {
    const ok = await confirm({ title: 'Remove this photo?', body: i === 0 && d.photos.length > 1 ? 'The next photo becomes the cover.' : 'You can add it again later.', ok: 'Remove', danger: true });
    if (!ok) return;
    if (p.pending) URL.revokeObjectURL(p.pending.url);
    set({ photos: d.photos.filter((x) => x.id !== p.id) });
  }

  // Drag by the handle (touch and mouse): the list reorders live under the finger.
  function onDragMove(e: PointerEvent) {
    const drag = dragRef.current;
    const ul = listRef.current;
    if (!drag || !ul) return;
    const items = [...ul.children] as HTMLElement[];
    let target = items.length - 1;
    for (let k = 0; k < items.length; k++) {
      const r = items[k]!.getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) { target = k; break; }
    }
    const cur = dRef.current.photos.findIndex((p) => p.id === drag.id);
    if (cur !== -1 && target !== cur) set({ photos: moveItem(dRef.current.photos, cur, target) });
  }
  function startDrag(e: PointerEvent, id: string) {
    e.preventDefault();
    dragRef.current = { id };
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    document.body.classList.add('pe-dragging');
  }
  function endDrag() { dragRef.current = null; document.body.classList.remove('pe-dragging'); }

  const waiting = jobs.filter((j) => j.status === 'queued').length;

  return (
    <div class="pe-stack">
      <p class="pe-hint">The first photo is the cover. Photos are made square and light for the site.{isNew ? ' Photos are saved when you save the product.' : ''}</p>
      <div class="pe-photobtns">
        <button type="button" class="pe-btn is-primary" onClick={() => pick.current?.click()}><Ic n="image" size={18} />Add photos</button>
        <button type="button" class="pe-btn" onClick={() => cam.current?.click()}><Ic n="camera" size={18} />Take photo</button>
        <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles((e.target as HTMLInputElement).files); (e.target as HTMLInputElement).value = ''; }} />
        <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { addFiles((e.target as HTMLInputElement).files); (e.target as HTMLInputElement).value = ''; }} />
      </div>

      {jobs.map((j) => (
        <div class={'pe-job is-' + j.status} role="group" aria-label="Photo being prepared">
          <figure><img src={j.srcUrl} alt="Original photo" /><figcaption>Original</figcaption></figure>
          {j.status === 'ready' && j.resultUrl ? (
            <figure><img src={j.resultUrl} alt="Prepared photo" /><figcaption>{j.keepOriginal ? 'Original background' : j.result?.cleaned ? 'Cleaned' : 'Ready'}</figcaption></figure>
          ) : (
            <div class="pe-job-state" role="status">
              {j.status === 'error' ? <span class="pe-error">{j.error}</span>
                : j.status === 'queued' ? <span>Waiting{waiting > 1 ? ` (${waiting} in line)` : ''}</span>
                : <><span>{STAGE_TEXT[j.stage]}…</span><span class="pe-bar"><i style={{ width: `${Math.max(6, j.pct)}%` }} /></span></>}
            </div>
          )}
          <div class="pe-job-actions">
            {j.status === 'ready' && <button type="button" class="pe-btn is-primary" onClick={() => useResult(j)}>Use this</button>}
            {j.status === 'ready' && j.result?.cleaned && !j.keepOriginal && <button type="button" class="pe-btn" onClick={() => rerunOriginal(j)}>Keep original background</button>}
            <button type="button" class="pe-btn" onClick={() => dropJob(j.id)}>{j.status === 'ready' ? 'Discard' : j.status === 'error' ? 'Dismiss' : 'Cancel'}</button>
          </div>
        </div>
      ))}

      {d.photos.length === 0 && sharedThumb && jobs.length === 0 && (
        <div class="pe-photo is-shared">
          <img src={sharedThumb} alt="" width="72" height="72" />
          <div class="pe-photo-text"><strong>Shared brand photo</strong><span>Shown on the site until you add your own photos.</span></div>
        </div>
      )}
      {d.photos.length === 0 && !sharedThumb && jobs.length === 0 && <p class="pe-empty is-left">No photos yet.</p>}

      <ul class="pe-photos" ref={listRef}>
        {d.photos.map((p, i) => (
          <li class="pe-photo" data-id={p.id}>
            <button type="button" class="pe-grip" aria-label="Drag to reorder" onPointerDown={(e) => startDrag(e as unknown as PointerEvent, p.id)} onPointerMove={(e) => onDragMove(e as unknown as PointerEvent)} onPointerUp={endDrag} onPointerCancel={endDrag}><Ic n="grip" size={20} /></button>
            <img src={p.pending ? p.pending.url : p.saved!.thumb} alt={`Photo ${i + 1}`} width="72" height="72" />
            <div class="pe-photo-text">
              <strong>{i === 0 ? 'Cover photo' : `Photo ${i + 1}`}</strong>
              {p.pending && <span>Saves with the product</span>}
              {p.saved?.original && <span>Original background</span>}
            </div>
            <MoveButtons index={i} count={d.photos.length} what={`photo ${i + 1}`} onMove={(to) => set({ photos: moveItem(d.photos, i, to) })} />
            <button type="button" class="pe-iconbtn is-danger" aria-label={`Remove photo ${i + 1}`} onClick={() => removePhoto(p, i)}><Ic n="trash" size={18} /></button>
          </li>
        ))}
      </ul>
    </div>
  );
}
