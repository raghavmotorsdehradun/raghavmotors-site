/**
 * One look for every product photo. Takes a phone photo and returns the same studio picture the catalogue
 * pipeline (catalogue/imagepipe) makes: background removed, trimmed, edge-cleaned, framed on a square studio
 * backdrop with a soft 3D shadow. Everything runs in the browser; the numbers come from src/lib/photo-style.json.
 *
 * Stages: decode -> cut-out (own alpha, clean white background, or the ML model) -> compose -> encode.
 * The model (onnxruntime-web + a 46 MB quantised IS-Net) is only fetched, through dynamic import(), when a photo needs it.
 */
import { decodeFile, encodePhoto, MAX_CANVAS_PIXELS, newCanvas, PhotoError, releaseCanvas, stepSizes } from './process';
import { CUTOUT, STYLE } from './uniform/config';
import { fgShare, cutOut, type CutMethod, type Segmenter, type WorkImage } from './uniform/cutout';
import { compose, containOnBackdrop, placeProduct } from './uniform/compose';

export type UniformStage = 'decode' | 'model' | 'cutout' | 'compose' | 'encode';

export interface UniformOptions {
  /** Default true. false keeps the photo's own background: same square, same encoding, no cut-out. */
  removeBackground?: boolean;
  onProgress?(stage: UniformStage, pct: number): void;
}

export interface UniformResult {
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
  /** true when the background was removed and the photo was composed on the studio backdrop */
  cleaned: boolean;
  ext: 'webp' | 'jpg';
  /** How the cut-out was made, or '' when the background was kept. */
  method?: CutMethod | '';
  /** Why the background was kept when removal was asked for (empty, too small, too large, model unavailable). */
  note?: string;
  /** Wall-clock ms per stage (diagnostics). */
  timings?: Record<string, number>;
}

/** Draw the decoded photo at work size (<= 1600 px long side, <16 MP) keeping any transparency. */
export function readWork(source: CanvasImageSource, w: number, h: number): WorkImage {
  const sizes = stepSizes(w, h, CUTOUT.workMaxSide, MAX_CANVAS_PIXELS);
  let prev: CanvasImageSource = source;
  let pw = w;
  let ph = h;
  let prevCanvas: HTMLCanvasElement | null = null;
  for (const s of sizes) {
    const c = newCanvas(s.w, s.h);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new PhotoError('canvas', 'This phone ran out of memory for the photo. Close other tabs and try again.');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(prev, 0, 0, pw, ph, 0, 0, s.w, s.h);
    releaseCanvas(prevCanvas);
    prev = c;
    prevCanvas = c;
    pw = s.w;
    ph = s.h;
  }
  const canvas = prevCanvas as HTMLCanvasElement;
  const data = canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, canvas.width, canvas.height);
  const out = { w: canvas.width, h: canvas.height, rgba: data.data, hasAlpha: false };
  releaseCanvas(canvas);
  for (let i = 3; i < out.rgba.length; i += 4) {
    if ((out.rgba[i] as number) < 255) {
      out.hasAlpha = true;
      break;
    }
  }
  return out;
}

/** Composite on white, for the path that keeps the photo's own background. */
function flatten(img: WorkImage): { w: number; h: number; rgba: Uint8ClampedArray } {
  if (!img.hasAlpha) return img;
  const o = new Uint8ClampedArray(img.rgba.length);
  for (let i = 0; i < img.rgba.length; i += 4) {
    const a = (img.rgba[i + 3] as number) / 255;
    for (let c = 0; c < 3; c++) o[i + c] = (img.rgba[i + c] as number) * a + 255 * (1 - a);
    o[i + 3] = 255;
  }
  return { w: img.w, h: img.h, rgba: o };
}

/** The model segmenter, loaded on first use. Exported for the test page. */
export function segmenter(progress: (s: UniformStage, p: number) => void, done?: () => void): Segmenter {
  return async (img) => {
    const { segment } = await import('./uniform/model');
    const r = await segment(img, { model: (p) => progress('model', p), step: (p) => progress('cutout', p) });
    done?.();
    return r;
  };
}

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

export async function processProductPhoto(file: File | Blob, opts: UniformOptions = {}): Promise<UniformResult> {
  const last: Partial<Record<UniformStage, number>> = {};
  const progress = (s: UniformStage, p: number) => {
    try {
      const pct = Math.round(Math.min(1, Math.max(0, p)) * 100);
      if (last[s] === pct) return;
      last[s] = pct;
      opts.onProgress?.(s, pct);
    } catch {
      /* a UI callback must not break the pipeline */
    }
  };
  const timings: Record<string, number> = {};
  let t0 = performance.now();
  const lap = (k: string) => {
    const t = performance.now();
    timings[k] = Math.round(t - t0);
    t0 = t;
  };
  const size = STYLE.canvas.full;

  progress('decode', 0);
  const dec = await decodeFile(file); // throws PhotoError for files that are not photos
  let work: WorkImage;
  try {
    work = readWork(dec.source, dec.width, dec.height);
  } finally {
    dec.close();
  }
  progress('decode', 1);
  lap('decode');

  let rgba: Uint8ClampedArray | null = null;
  let method: CutMethod | '' = '';
  let note = '';
  if (opts.removeBackground !== false) {
    try {
      progress('cutout', 0);
      const co = await cutOut(work, segmenter(progress, () => lap('model+inference')));
      progress('cutout', 1);
      lap('cutout');
      const share = fgShare(co.alpha);
      if (co.flags.some((f) => f.startsWith('cut-out is a flat'))) note = 'cut-out is a flat blank area';
      else if (share < CUTOUT.minFgShare) note = 'cut-out too small';
      else if (share > CUTOUT.maxFgShare) note = 'cut-out covers nearly the whole photo';
      else {
        await tick();
        progress('compose', 0);
        const placed = placeProduct(co, size);
        if (!placed) note = 'empty cut-out';
        else {
          progress('compose', 0.5);
          await tick();
          rgba = compose(placed);
          method = co.method;
        }
      }
    } catch (e) {
      note = `cut-out failed: ${(e as Error)?.message ?? e}`;
    }
  }
  if (!rgba) {
    progress('compose', 0);
    rgba = containOnBackdrop(flatten(work), size);
    method = '';
  }
  progress('compose', 1);
  lap('compose');

  progress('encode', 0);
  const canvas = newCanvas(size, size);
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new PhotoError('canvas', 'This phone ran out of memory for the photo. Close other tabs and try again.');
    ctx.putImageData(new ImageData(rgba as Uint8ClampedArray<ArrayBuffer>, size, size), 0, 0);
    rgba = null;
    const out = await encodePhoto(canvas, { zoom: 1, cx: 0.5, cy: 0.5 });
    progress('encode', 1);
    lap('encode');
    return {
      full: out.full,
      thumb: out.thumb,
      width: out.width,
      height: out.height,
      ext: out.ext,
      cleaned: method !== '',
      method,
      note,
      timings,
    };
  } finally {
    releaseCanvas(canvas);
  }
}
