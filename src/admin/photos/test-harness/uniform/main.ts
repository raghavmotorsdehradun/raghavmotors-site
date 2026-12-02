import { processProductPhoto, readWork, segmenter, type UniformOptions } from '../../uniform';
import { decodeFile } from '../../process';
import { cutOut } from '../../uniform/cutout';
import { setModelBase } from '../../uniform/model';

/** Test page API for run-uniform.cjs (Playwright). Not part of the site build. */
type W = Window & { __u?: unknown };

function b64(buf: ArrayBuffer | Uint8Array): string {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

async function blobOf(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`fetch ${url} ${r.status}`);
  return r.blob();
}

(window as W).__u = {
  setModelBase,
  /** Full pipeline on one source. Returns the encoded files (base64) and what happened. */
  async run(url: string, opts: Pick<UniformOptions, 'removeBackground'> = {}) {
    const blob = await blobOf(url);
    const stages: Record<string, number> = {};
    const t = performance.now();
    const r = await processProductPhoto(blob, {
      ...opts,
      onProgress: (s, p) => {
        stages[s] = p;
      },
    });
    return {
      ms: Math.round(performance.now() - t),
      cleaned: r.cleaned,
      method: r.method,
      note: r.note,
      ext: r.ext,
      width: r.width,
      height: r.height,
      timings: r.timings,
      stages,
      fullBytes: r.full.size,
      thumbBytes: r.thumb.size,
      full: b64(await r.full.arrayBuffer()),
      thumb: b64(await r.thumb.arrayBuffer()),
    };
  },
  /** Only the cut-out: method and the alpha plane (bytes, 0..255) at work size. */
  async cut(url: string) {
    const blob = await blobOf(url);
    const dec = await decodeFile(blob);
    const work = readWork(dec.source, dec.width, dec.height);
    dec.close();
    const co = await cutOut(work, segmenter(() => {}));
    const a = new Uint8Array(co.alpha.length);
    for (let i = 0; i < a.length; i++) a[i] = Math.round((co.alpha[i] as number) * 255);
    return { method: co.method, flags: co.flags, w: co.w, h: co.h, alpha: b64(a) };
  },
  /** A flat grey (or white) square PNG, to force the cut-out fallback. */
  async flat(gray: number, side = 600) {
    const c = document.createElement('canvas');
    c.width = c.height = side;
    const x = c.getContext('2d')!;
    x.fillStyle = `rgb(${gray},${gray},${gray})`;
    x.fillRect(0, 0, side, side);
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/png'));
    const stages: [string, number][] = [];
    const r = await processProductPhoto(blob, { onProgress: (s, p) => stages.push([s, p]) });
    return { cleaned: r.cleaned, note: r.note, ext: r.ext, fullBytes: r.full.size };
  },
  /** Run and record the 'model' progress values, to prove the first download reports bytes. */
  async runProgress(url: string) {
    const blob = await blobOf(url);
    const seen: number[] = [];
    const r = await processProductPhoto(blob, { onProgress: (s, p) => (s === 'model' ? seen.push(p) : null) });
    return { cleaned: r.cleaned, note: r.note, method: r.method, model: seen };
  },
  async runBytes(b64in: string, type: string, opts: Pick<UniformOptions, 'removeBackground'> = {}) {
    const bin = Uint8Array.from(atob(b64in), (c) => c.charCodeAt(0));
    try {
      const r = await processProductPhoto(new Blob([bin], { type }), opts);
      return { ok: true, cleaned: r.cleaned, note: r.note, ext: r.ext };
    } catch (e) {
      return { ok: false, name: (e as Error).name, code: (e as { code?: string }).code, message: (e as Error).message };
    }
  },
};
document.getElementById('log')!.textContent = 'ready';
