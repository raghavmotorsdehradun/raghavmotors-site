/**
 * The segmentation model (IS-Net "isnet-general-use", Apache-2.0, uint8-quantised) run with onnxruntime-web (MIT).
 * Loaded lazily: this file is only ever reached through dynamic import() from uniform.ts.
 *
 * The model and the ORT wasm files are self-hosted under /models/. The model is split into parts because
 * Cloudflare static assets cap each file at 25 MiB; the parts are fetched with progress, checked against the
 * sha256 in the manifest, cached with the Cache API (so later uploads do not download again) and joined.
 * Pre- and post-processing match rembg's DisSession (catalogue/imagepipe uses rembg), see segment().
 */
import { MODEL_SIDE } from './config';
import { resizePlane, type Plane } from './filters';

export interface ModelManifest {
  name: string;
  total: number;
  sha256: string;
  parts: { file: string; size: number; sha256: string }[];
}

let base = '/models/';
/** Where /models/ lives (default: the site root). Tests use this. */
export function setModelBase(url: string) {
  base = url.endsWith('/') ? url : url + '/';
}

const CACHE_NAME = 'rm-isnet-v1';
const MANIFEST = 'isnet-u8.json';

async function sha256Hex(buf: ArrayBuffer): Promise<string | null> {
  try {
    if (!globalThis.crypto?.subtle) return null;
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
    return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return null;
  }
}

async function openCache(): Promise<Cache | null> {
  try {
    return typeof caches !== 'undefined' ? await caches.open(CACHE_NAME) : null;
  } catch {
    return null;
  }
}

async function fetchWithProgress(url: string, size: number, onBytes: (n: number) => void): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`model fetch ${res.status}`);
  if (!res.body) {
    const b = await res.arrayBuffer();
    onBytes(b.byteLength);
    return b;
  }
  const reader = res.body.getReader();
  const out = new Uint8Array(size);
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (got + value.length > size) throw new Error('model part larger than the manifest says');
    out.set(value, got);
    got += value.length;
    onBytes(value.length);
  }
  if (got !== size) throw new Error('model part shorter than the manifest says');
  return out.buffer;
}

/** Download (or read from the Cache API) and join the model parts. `onProgress` gets 0..1 of the bytes. */
export async function loadModelBytes(onProgress?: (p: number) => void): Promise<Uint8Array> {
  const mres = await fetch(base + MANIFEST, { cache: 'no-cache' });
  if (!mres.ok) throw new Error(`model manifest ${mres.status}`);
  const man = (await mres.json()) as ModelManifest;
  const cache = await openCache();
  const all = new Uint8Array(man.total);
  let done = 0;
  const report = () => onProgress?.(Math.min(1, done / man.total));
  report();
  let offset = 0;
  for (const part of man.parts) {
    const url = new URL(base + part.file + '?v=' + part.sha256.slice(0, 12), location.href).toString();
    let buf: ArrayBuffer | null = null;
    try {
      const hit = cache ? await cache.match(url) : undefined;
      if (hit) {
        const b = await hit.arrayBuffer();
        const h = await sha256Hex(b);
        if (b.byteLength === part.size && (h === null || h === part.sha256)) buf = b;
        else await cache!.delete(url);
      }
    } catch {
      buf = null;
    }
    if (buf) {
      done += part.size;
    } else {
      let counted = 0;
      buf = await fetchWithProgress(url, part.size, (n) => {
        counted += n;
        done += n;
        report();
      });
      const h = await sha256Hex(buf);
      if (h !== null && h !== part.sha256) throw new Error('model part failed its checksum');
      try {
        await cache?.put(url, new Response(buf.slice(0), { headers: { 'content-type': 'application/octet-stream' } }));
      } catch {
        /* cache full or blocked: carry on without it */
      }
      done += part.size - counted;
    }
    all.set(new Uint8Array(buf), offset);
    offset += part.size;
    report();
  }
  onProgress?.(1);
  return all;
}

type Ort = typeof import('onnxruntime-web');
let ortP: Promise<Ort> | null = null;
let sessionP: Promise<{ ort: Ort; session: import('onnxruntime-web').InferenceSession }> | null = null;

async function loadOrt(): Promise<Ort> {
  if (!ortP) {
    ortP = (async () => {
      const ort = (await import('onnxruntime-web/wasm')) as unknown as Ort;
      ort.env.wasm.wasmPaths = new URL(base + 'ort/', location.href).toString();
      // The site is not cross-origin isolated, so there are no threads and no SharedArrayBuffer.
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      return ort;
    })();
    ortP.catch(() => (ortP = null));
  }
  return ortP;
}

/** One InferenceSession for the life of the page. */
export function getSession(onProgress?: (p: number) => void) {
  if (!sessionP) {
    sessionP = (async () => {
      const [ort, bytes] = await Promise.all([loadOrt(), loadModelBytes(onProgress)]);
      const session = await ort.InferenceSession.create(bytes, {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
        enableCpuMemArena: false,
        enableMemPattern: false,
      });
      return { ort, session };
    })();
    sessionP.catch(() => (sessionP = null));
  }
  return sessionP;
}

/** Free the model's memory (about 46 MB of weights plus the wasm heap). The next photo loads it again from the cache. */
export async function releaseModel() {
  const p = sessionP;
  sessionP = null;
  try {
    const s = await p;
    await s?.session.release();
  } catch {
    /* nothing to release */
  }
}

/**
 * rembg DisSession.predict: RGB -> 1024x1024 (Lanczos) -> divide by the largest value -> minus 0.5 (std 1)
 * -> model -> first output, min-max normalised -> uint8 -> back to the photo size (Lanczos).
 * Returns the 0..1 mask quantised to 1/255 like rembg's 8-bit mask.
 */
export async function segment(
  img: { w: number; h: number; rgba: Uint8ClampedArray },
  onProgress?: { model?: (p: number) => void; step?: (p: number) => void },
): Promise<Plane> {
  const { ort, session } = await getSession(onProgress?.model);
  onProgress?.step?.(0.05);
  const { w, h, rgba } = img;
  const S = MODEL_SIDE;
  const npx = w * h;
  const data = new Float32Array(3 * S * S);
  let mx = 0;
  const q: Plane[] = [];
  for (let c = 0; c < 3; c++) {
    const p = new Float32Array(npx);
    for (let i = 0; i < npx; i++) p[i] = rgba[i * 4 + c] as number;
    const r = resizePlane(p, w, h, S, S, 'lanczos');
    for (let i = 0; i < r.length; i++) {
      const v = Math.round(Math.min(255, Math.max(0, r[i] as number)));
      r[i] = v;
      if (v > mx) mx = v;
    }
    q.push(r);
  }
  const inv = 1 / Math.max(mx, 1e-6);
  for (let c = 0; c < 3; c++) {
    const r = q[c]!;
    const o = c * S * S;
    for (let i = 0; i < S * S; i++) data[o + i] = (r[i] as number) * inv - 0.5;
  }
  q.length = 0;
  onProgress?.step?.(0.15);
  // let the progress UI paint before the long synchronous-looking inference
  await new Promise((r) => setTimeout(r, 0));
  const input = new ort.Tensor('float32', data, [1, 3, S, S]);
  const outs = await session.run({ [session.inputNames[0] as string]: input });
  const outT = outs[session.outputNames[0] as string] as import('onnxruntime-web').Tensor;
  const pred = outT.data as Float32Array;
  onProgress?.step?.(0.8);
  let lo = Infinity;
  let hi = -Infinity;
  const n = S * S;
  for (let i = 0; i < n; i++) {
    const v = pred[i] as number;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const span = hi - lo || 1;
  const m8 = new Float32Array(n);
  for (let i = 0; i < n; i++) m8[i] = Math.floor((((pred[i] as number) - lo) / span) * 255);
  try {
    input.dispose();
    outT.dispose();
  } catch {
    /* already released */
  }
  const back = resizePlane(m8, S, S, w, h, 'lanczos');
  for (let i = 0; i < back.length; i++) back[i] = Math.round(Math.min(255, Math.max(0, back[i] as number))) / 255;
  onProgress?.step?.(1);
  return back;
}
