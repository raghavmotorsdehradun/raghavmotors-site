/**
 * Photo picker for Request a part: pick or take up to 5 photos, shrink each one on the phone,
 * show thumbnails with remove buttons. The upload itself is saveEnquiry (src/lib/data/enquiries.ts).
 *
 * Shrinking (contract 13.3/13.4): the whole photo (no crop) at most 1200 px on the long side and
 * under 400,000 bytes, WebP, or JPEG where the browser cannot encode WebP. Decoding goes through
 * the shared admin pipeline (src/admin/photos/process.ts: EXIF rotation, HEIC from iPhones via a
 * lazily loaded decoder, 2400 px working canvas for iOS). Drawing to a canvas also drops GPS data.
 * That module is loaded only when a photo is picked.
 */
import type { EnquiryPhoto } from '../lib/data/enquiries';

export const MAX_PHOTOS = 5;
export const MAX_SIDE = 1200;
/** The bucket refuses 400,000; keep a margin. */
export const BYTE_CEILING = 390_000;

const WEBP_QUALITY = [0.8, 0.7, 0.6, 0.5, 0.4, 0.3];
const JPEG_QUALITY = [0.82, 0.7, 0.6, 0.5, 0.4, 0.3];

const toBlob = (c: HTMLCanvasElement, type: string, q: number) =>
  new Promise<Blob | null>((res) => {
    try { c.toBlob((b) => res(b), type, q); } catch { res(null); }
  });

export interface Shrunk extends EnquiryPhoto { width: number; height: number; fromBytes: number }

/** Decode, scale to the long side, encode under the ceiling. Throws an Error with a customer-facing message. */
export async function shrinkPhoto(file: File | Blob): Promise<Shrunk> {
  const p = await import('../admin/photos/process');
  let dec: Awaited<ReturnType<typeof p.decodeFile>>;
  try {
    dec = await p.decodeFile(file);
  } catch (e) {
    throw new Error(e instanceof p.PhotoError && e.code === 'heic'
      ? 'We could not open that photo. Pick it from Photos or take it again.'
      : 'We could not open that file as a photo. Try a JPEG, PNG or HEIC photo.');
  }
  let working: HTMLCanvasElement | null = null;
  try {
    working = p.makeWorking(dec);
    let side = Math.min(1, MAX_SIDE / Math.max(working.width, working.height));
    let useWebp = true;
    for (let attempt = 0; attempt < 4; attempt++) {
      const w = Math.max(1, Math.round(working.width * side));
      const h = Math.max(1, Math.round(working.height * side));
      const c = p.newCanvas(w, h);
      try {
        const ctx = c.getContext('2d');
        if (!ctx) throw new Error('This phone ran out of memory for the photo. Close other tabs and try again.');
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(working, 0, 0, working.width, working.height, 0, 0, w, h);
        for (const q of useWebp ? WEBP_QUALITY : JPEG_QUALITY) {
          let blob = await toBlob(c, useWebp ? 'image/webp' : 'image/jpeg', q);
          if (useWebp && !(await p.isWebp(blob))) {
            // This browser cannot encode WebP (it hands back PNG): use JPEG from here on.
            useWebp = false;
            blob = await toBlob(c, 'image/jpeg', q);
            if (!blob || blob.type !== 'image/jpeg') throw new Error('This phone could not shrink the photo. Try another photo.');
          }
          if (blob && blob.size <= BYTE_CEILING) {
            return { blob, ext: useWebp ? 'webp' : 'jpg', width: w, height: h, fromBytes: file.size };
          }
        }
      } finally {
        p.releaseCanvas(c);
      }
      side *= 0.8; // still too heavy at the lowest quality: fewer pixels
    }
    throw new Error('This photo is too detailed to shrink. Try another photo of the part.');
  } finally {
    p.releaseCanvas(working);
    dec.close();
  }
}

interface Item { key: number; photo: Shrunk | null; url: string; li: HTMLLIElement; failed: boolean }

export interface PhotoPickerApi {
  /** Photos that are ready, in order. */
  photos(): EnquiryPhoto[];
  /** Resolves when nothing is being shrunk. */
  whenIdle(): Promise<void>;
  count(): number;
}

export function initPhotoPicker(root: HTMLElement): PhotoPickerApi {
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const input = $<HTMLInputElement>('[data-photo-input]');
  const camera = $<HTMLInputElement>('[data-photo-camera]');
  const add = $<HTMLButtonElement>('[data-photo-add]');
  const take = $<HTMLButtonElement>('[data-photo-take]');
  const list = $<HTMLUListElement>('[data-photo-list]');
  const status = $<HTMLElement>('[data-photo-status]');
  const items: Item[] = [];
  let pending = 0;
  let idle: (() => void)[] = [];
  let seq = 0;

  const say = (t: string) => { status.textContent = t; };
  const ready = () => items.filter((i) => i.photo);
  const refresh = () => {
    const full = items.length >= MAX_PHOTOS;
    add.disabled = take.disabled = full;
    list.hidden = items.length === 0;
    items.forEach((it, i) => it.li.querySelector('img')?.setAttribute('alt', `Photo ${i + 1} to send`));
  };
  const remove = (it: Item) => {
    const at = items.indexOf(it);
    if (at < 0) return;
    items.splice(at, 1);
    if (it.url) URL.revokeObjectURL(it.url);
    it.li.remove();
    say(items.length ? `Photo removed. ${items.length} ${items.length === 1 ? 'photo' : 'photos'} left.` : 'Photo removed.');
    refresh();
    (items[Math.min(at, items.length - 1)]?.li.querySelector('button') ?? add).focus();
  };

  async function take_(files: File[]) {
    const room = MAX_PHOTOS - items.length;
    if (files.length > room) say(room > 0 ? `Only ${MAX_PHOTOS} photos fit. We added ${room}.` : `You have ${MAX_PHOTOS} photos already. Remove one to add another.`);
    else say('');
    for (const file of files.slice(0, Math.max(0, room))) {
      const li = document.createElement('li');
      li.className = 'enq-thumb';
      li.innerHTML = '<span class="enq-thumb-wait">Preparing</span>';
      const it: Item = { key: ++seq, photo: null, url: '', li, failed: false };
      items.push(it);
      list.append(li);
      refresh();
      pending++;
      try {
        const s = await shrinkPhoto(file);
        if (!items.includes(it)) continue; // removed while it was being prepared
        it.photo = s;
        it.url = URL.createObjectURL(s.blob);
        li.replaceChildren();
        const img = new Image();
        img.src = it.url;
        img.width = img.height = 96;
        img.decoding = 'async';
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'enq-thumb-x';
        b.setAttribute('aria-label', 'Remove this photo');
        b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
        b.addEventListener('click', () => remove(it));
        li.append(img, b);
        refresh();
      } catch (e) {
        it.failed = true;
        items.splice(items.indexOf(it), 1);
        li.remove();
        say((e as Error).message);
        refresh();
      } finally {
        pending--;
        if (pending === 0) { idle.forEach((f) => f()); idle = []; }
      }
    }
  }

  const onPick = (el: HTMLInputElement) => () => {
    const files = [...(el.files ?? [])];
    el.value = ''; // the same photo can be picked again after removing it
    if (files.length) void take_(files);
  };
  input.addEventListener('change', onPick(input));
  camera.addEventListener('change', onPick(camera));
  add.addEventListener('click', () => input.click());
  take.addEventListener('click', () => camera.click());
  refresh();

  return {
    photos: () => ready().map((i) => ({ blob: i.photo!.blob, ext: i.photo!.ext })),
    count: () => ready().length,
    whenIdle: () => (pending === 0 ? Promise.resolve() : new Promise<void>((r) => idle.push(r))),
  };
}
