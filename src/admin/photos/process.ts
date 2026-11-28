/**
 * Photo pipeline, pure functions (no Preact). Spec: database/storage.md, steps 2 to 5.
 *
 *   decodeFile()      file -> upright bitmap (createImageBitmap, then <img>, then lazy HEIC decoder)
 *   makeWorking()     bitmap -> canvas of at most 2400 px, downscaled in halving steps (iOS canvas limit)
 *   cropRect()        zoom + centre -> square source rectangle
 *   encodePhoto()     working canvas + crop -> 1200 and 400 square blobs, WebP, else WASM WebP, else JPEG
 *
 * Everything that touches the browser can be replaced through `deps`, so each fallback branch can be forced in tests.
 * The heavy decoders (heic2any, @jsquash/webp) are only ever loaded through dynamic import().
 */

export const FULL_SIZE = 1200;
export const THUMB_SIZE = 400;
/** The working copy used for cropping never exceeds this on its long side. */
export const WORKING_MAX = 2400;
/** iOS Safari refuses canvases above about 16.7 million pixels; stay under it. */
export const MAX_CANVAS_PIXELS = 16_000_000;
/** The product-images bucket rejects files over 400,000 bytes. Keep a margin. */
export const BUCKET_LIMIT = 400_000;
export const BYTE_CEILING = 390_000;
/** Storage.md: if the big file is over 200 KB, retry at lower quality. */
export const SOFT_LIMIT = 200_000;
export const MAX_ZOOM = 4;

export type PhotoErrorCode = 'unreadable' | 'heic' | 'too-detailed' | 'canvas';
export class PhotoError extends Error {
  code: PhotoErrorCode;
  constructor(code: PhotoErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'PhotoError';
  }
}

export interface ProcessedPhoto {
  full: Blob;
  thumb: Blob;
  ext: 'webp' | 'jpg';
  width: number;
  height: number;
  bytes: number;
}

/** Which decoder or encoder actually ran. Reported to the UI log and used by the tests. */
export interface PhotoTrace {
  decode: 'bitmap' | 'img' | 'heic' | '';
  encode: 'native-webp' | 'wasm-webp' | 'jpeg' | '';
  fullQuality: number;
  thumbQuality: number;
  steps: string[];
}

export interface PipelineDeps {
  /** createImageBitmap(file, { imageOrientation: 'from-image' }) */
  createBitmap?: (blob: Blob) => Promise<ImageBitmap>;
  /** Decode through an <img> element (browsers apply EXIF rotation there). */
  decodeWithImg?: (blob: Blob) => Promise<ImageBitmap | HTMLImageElement>;
  /** Convert HEIC/HEIF to a JPEG blob. Default: lazy import of heic2any. */
  heicToJpeg?: (blob: Blob) => Promise<Blob>;
  /** canvas.toBlob as a promise. */
  toBlob?: (canvas: HTMLCanvasElement, type: string, quality: number) => Promise<Blob | null>;
  /** Encode ImageData to WebP bytes with WASM. Default: lazy import of @jsquash/webp. */
  wasmWebp?: (data: ImageData, quality: number) => Promise<ArrayBuffer>;
}

// ------------------------------------------------------------------ decode

const HEIC_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1']);

/** True when the first bytes say HEIC/HEIF (ISO base media with a heif brand), or the name/type says so. */
export async function looksLikeHeic(file: Blob & { name?: string }): Promise<boolean> {
  if (/hei[cf]/i.test(file.type)) return true;
  if (/\.hei[cf]$/i.test(file.name ?? '')) return true;
  try {
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (head.length < 12) return false;
    const tag = String.fromCharCode(...head.slice(4, 8));
    const brand = String.fromCharCode(...head.slice(8, 12));
    return tag === 'ftyp' && HEIC_BRANDS.has(brand);
  } catch {
    return false;
  }
}

export interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  via: 'bitmap' | 'img' | 'heic';
  close(): void;
}

const defaultCreateBitmap = (blob: Blob) => createImageBitmap(blob, { imageOrientation: 'from-image' });

async function defaultDecodeWithImg(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // The decoded image stays usable after the URL is released.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

async function defaultHeicToJpeg(blob: Blob): Promise<Blob> {
  const { default: heic2any } = await import('heic2any');
  const out = await heic2any({ blob, toType: 'image/jpeg', quality: 0.92 });
  const first = Array.isArray(out) ? out[0] : out;
  if (!first) throw new Error('heic2any returned nothing');
  return first;
}

function wrap(src: ImageBitmap | HTMLImageElement, via: Decoded['via']): Decoded {
  const isBitmap = typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap;
  const width = isBitmap ? (src as ImageBitmap).width : (src as HTMLImageElement).naturalWidth || (src as HTMLImageElement).width;
  const height = isBitmap ? (src as ImageBitmap).height : (src as HTMLImageElement).naturalHeight || (src as HTMLImageElement).height;
  return { source: src, width, height, via, close: () => (isBitmap ? (src as ImageBitmap).close() : undefined) };
}

/**
 * 1. createImageBitmap with EXIF rotation (Safari 17+ decodes HEIC here, Chrome and Android decode JPEG, PNG, WebP).
 * 2. An <img> element (older browsers where the options bag throws).
 * 3. Only when the file really is HEIC: load the HEIC decoder (about 1.4 MB) at that moment and retry.
 */
export async function decodeFile(file: File | Blob, deps: PipelineDeps = {}, trace?: PhotoTrace): Promise<Decoded> {
  const createBitmap = deps.createBitmap ?? defaultCreateBitmap;
  const decodeWithImg = deps.decodeWithImg ?? defaultDecodeWithImg;
  const heicToJpeg = deps.heicToJpeg ?? defaultHeicToJpeg;
  const log = (s: string) => trace?.steps.push(s);

  try {
    const d = wrap(await createBitmap(file), 'bitmap');
    if (!(d.width > 0 && d.height > 0)) throw new Error('empty bitmap');
    if (trace) trace.decode = 'bitmap';
    return d;
  } catch (e) {
    log(`createImageBitmap failed: ${(e as Error)?.name ?? e}`);
  }

  const heic = await looksLikeHeic(file);
  if (!heic) {
    try {
      const d = wrap(await decodeWithImg(file), 'img');
      if (!(d.width > 0 && d.height > 0)) throw new Error('empty image');
      if (trace) trace.decode = 'img';
      return d;
    } catch (e) {
      log(`img decode failed: ${(e as Error)?.name ?? e}`);
    }
    throw new PhotoError('unreadable', "This file isn't a photo we can open. Pick a JPEG, PNG or HEIC photo.");
  }

  let jpeg: Blob;
  try {
    log('loading HEIC decoder');
    jpeg = await heicToJpeg(file);
  } catch (e) {
    log(`HEIC decoder failed: ${(e as Error)?.message ?? e}`);
    throw new PhotoError('heic', "Couldn't open this HEIC photo. Pick it from Photos instead of Files, or take it again.");
  }
  try {
    const d = wrap(await createBitmap(jpeg), 'heic');
    if (trace) trace.decode = 'heic';
    return d;
  } catch {
    try {
      const d = wrap(await decodeWithImg(jpeg), 'heic');
      if (trace) trace.decode = 'heic';
      return d;
    } catch {
      throw new PhotoError('heic', "Couldn't open this HEIC photo. Pick it from Photos instead of Files, or take it again.");
    }
  }
}

// ------------------------------------------------------------------ resize

/** Sizes of each intermediate canvas, from just under the source to the working size. Pure, unit-testable. */
export function stepSizes(w: number, h: number, workingMax = WORKING_MAX, maxPixels = MAX_CANVAS_PIXELS): { w: number; h: number }[] {
  const out: { w: number; h: number }[] = [];
  let cw = w;
  let ch = h;
  if (Math.max(cw, ch) <= workingMax && cw * ch <= maxPixels) return [{ w: cw, h: ch }];
  while (Math.max(cw, ch) > workingMax || cw * ch > maxPixels) {
    let f = 0.5;
    // Never overshoot below the working size in one step.
    if (Math.max(cw, ch) * f < workingMax) f = workingMax / Math.max(cw, ch);
    // Keep every canvas under the pixel limit.
    f = Math.min(f, Math.sqrt(maxPixels / (cw * ch)));
    cw = Math.max(1, Math.round(cw * f));
    ch = Math.max(1, Math.round(ch * f));
    out.push({ w: cw, h: ch });
    if (out.length > 12) break;
  }
  return out;
}

export function newCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function releaseCanvas(c: HTMLCanvasElement | null | undefined) {
  if (c) {
    c.width = 0;
    c.height = 0;
  }
}

function ctxOf(c: HTMLCanvasElement) {
  const ctx = c.getContext('2d');
  if (!ctx) throw new PhotoError('canvas', 'This phone ran out of memory for the photo. Close other tabs and try again.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

/** Draw the decoded image to a canvas of at most 2400 px on the long side, halving step by step. White behind transparency. */
export function makeWorking(dec: Decoded, trace?: PhotoTrace): HTMLCanvasElement {
  const sizes = stepSizes(dec.width, dec.height);
  let prev: CanvasImageSource = dec.source;
  let pw = dec.width;
  let ph = dec.height;
  let prevCanvas: HTMLCanvasElement | null = null;
  for (const [i, s] of sizes.entries()) {
    const c = newCanvas(s.w, s.h);
    const ctx = ctxOf(c);
    if (i === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, s.w, s.h);
    }
    ctx.drawImage(prev, 0, 0, pw, ph, 0, 0, s.w, s.h);
    releaseCanvas(prevCanvas);
    trace?.steps.push(`canvas ${s.w}x${s.h}`);
    prev = c;
    prevCanvas = c;
    pw = s.w;
    ph = s.h;
  }
  return prevCanvas as HTMLCanvasElement;
}

// ------------------------------------------------------------------ crop

export interface CropState {
  /** 1 = the square just covers the short side of the photo. Up to MAX_ZOOM. */
  zoom: number;
  /** Centre of the square, as a fraction of the photo (0..1). */
  cx: number;
  cy: number;
}

export interface CropRect {
  sx: number;
  sy: number;
  side: number;
}

/** Square source rectangle in photo pixels, always fully inside the photo. */
export function cropRect(imgW: number, imgH: number, crop: CropState): CropRect {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, crop.zoom));
  const side = Math.min(imgW, imgH) / zoom;
  const sx = Math.min(imgW - side, Math.max(0, crop.cx * imgW - side / 2));
  const sy = Math.min(imgH - side, Math.max(0, crop.cy * imgH - side / 2));
  return { sx, sy, side };
}

/** Clamp the centre so the square stays inside the photo. */
export function clampCrop(imgW: number, imgH: number, crop: CropState): CropState {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, crop.zoom));
  const r = cropRect(imgW, imgH, { ...crop, zoom });
  return { zoom, cx: (r.sx + r.side / 2) / imgW, cy: (r.sy + r.side / 2) / imgH };
}

// ------------------------------------------------------------------ encode

const defaultToBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), type, quality);
    } catch {
      resolve(null);
    }
  });

/** WebP bytes start with "RIFF", 4 length bytes, "WEBP". */
export async function isWebp(blob: Blob | null): Promise<boolean> {
  if (!blob || blob.type !== 'image/webp') return false;
  const h = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  return String.fromCharCode(...h.slice(0, 4)) === 'RIFF' && String.fromCharCode(...h.slice(8, 12)) === 'WEBP';
}

// wasm-feature-detect's SIMD probe: a module that uses a v128 instruction.
const SIMD_PROBE = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);

let wasmEncoder: Promise<(data: ImageData, quality: number) => Promise<ArrayBuffer>> | null = null;

/** Lazy @jsquash/webp. The .wasm file is fetched as its own asset, so no bundler path magic is needed at runtime. */
function loadWasmEncoder() {
  if (!wasmEncoder) {
    wasmEncoder = (async () => {
      const simd = WebAssembly.validate(SIMD_PROBE);
      const [{ init, default: encode }, urlMod] = await Promise.all([
        import('@jsquash/webp/encode'),
        simd
          ? import('@jsquash/webp/codec/enc/webp_enc_simd.wasm?url')
          : import('@jsquash/webp/codec/enc/webp_enc.wasm?url'),
      ]);
      const res = await fetch(urlMod.default);
      if (!res.ok) throw new Error(`wasm fetch ${res.status}`);
      const module = await WebAssembly.compile(await res.arrayBuffer());
      await init(module);
      return (data: ImageData, quality: number) => encode(data, { quality: Math.round(quality * 100) });
    })();
    wasmEncoder.catch(() => {
      wasmEncoder = null;
    });
  }
  return wasmEncoder;
}

const defaultWasmWebp = async (data: ImageData, quality: number) => (await loadWasmEncoder())(data, quality);

type Mode = 'native-webp' | 'wasm-webp' | 'jpeg';

interface Ladder {
  /** Tried in order; stop at the first at or under `soft`. */
  steps: number[];
  /** Extra, lower qualities only used while the file is still over the hard ceiling. */
  rescue: number[];
  soft: number;
}

const LADDERS: Record<'full' | 'thumb', Record<'webp' | 'jpeg', Ladder>> = {
  // storage.md: 0.78, then 0.70, then 0.62 if over 200 KB.
  full: {
    webp: { steps: [0.78, 0.7, 0.62], rescue: [0.5, 0.4, 0.3], soft: SOFT_LIMIT },
    jpeg: { steps: [0.8, 0.7, 0.62], rescue: [0.5, 0.4, 0.3], soft: SOFT_LIMIT },
  },
  thumb: {
    webp: { steps: [0.72], rescue: [0.6, 0.5, 0.4], soft: 60_000 },
    jpeg: { steps: [0.8], rescue: [0.6, 0.5, 0.4], soft: 60_000 },
  },
};

class Encoder {
  mode: Mode = 'native-webp';
  trace?: PhotoTrace;
  private toBlob;
  private wasmWebp;
  constructor(deps: PipelineDeps, trace?: PhotoTrace) {
    this.toBlob = deps.toBlob ?? defaultToBlob;
    this.wasmWebp = deps.wasmWebp ?? defaultWasmWebp;
    this.trace = trace;
  }

  /** One encode at one quality, falling down the chain native WebP -> WASM WebP -> JPEG when a step fails. */
  async once(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
    for (;;) {
      if (this.mode === 'native-webp') {
        const b = await this.toBlob(canvas, 'image/webp', quality);
        if (await isWebp(b)) return b as Blob;
        this.trace?.steps.push(`toBlob(webp) returned ${b ? b.type || 'no type' : 'null'}: switching to WASM encoder`);
        this.mode = 'wasm-webp';
      } else if (this.mode === 'wasm-webp') {
        try {
          const data = ctxOf(canvas).getImageData(0, 0, canvas.width, canvas.height);
          const buf = await this.wasmWebp(data, quality);
          const b = new Blob([buf], { type: 'image/webp' });
          if (!(await isWebp(b))) throw new Error('WASM output is not WebP');
          return b;
        } catch (e) {
          this.trace?.steps.push(`WASM WebP failed (${(e as Error)?.message ?? e}): switching to JPEG`);
          this.mode = 'jpeg';
        }
      } else {
        const b = await this.toBlob(canvas, 'image/jpeg', quality);
        if (!b || b.type !== 'image/jpeg') throw new PhotoError('canvas', "This phone couldn't save the photo. Try a smaller photo.");
        return b;
      }
    }
  }

  /** Walk the quality ladder for this mode. If the mode changes midway (native WebP -> WASM -> JPEG), start over with that mode's ladder. */
  async withLadder(canvas: HTMLCanvasElement, which: 'full' | 'thumb'): Promise<{ blob: Blob; quality: number }> {
    for (let pass = 0; pass < 3; pass++) {
      const startMode = this.mode;
      const ladder = LADDERS[which][startMode === 'jpeg' ? 'jpeg' : 'webp'];
      const qs = [...ladder.steps, ...ladder.rescue];
      let changed = false;
      for (const [i, q] of qs.entries()) {
        const blob = await this.once(canvas, q);
        if (this.mode !== startMode) {
          changed = true;
          break;
        }
        if (blob.size <= ladder.soft) return { blob, quality: q };
        // Past the storage.md ladder, only keep going while the file is over the hard ceiling.
        if (i >= ladder.steps.length - 1 && blob.size <= BYTE_CEILING) return { blob, quality: q };
      }
      if (!changed) break;
    }
    throw new PhotoError('too-detailed', 'This photo is too detailed to shrink. Try another photo of the part.');
  }
}

function cropToCanvas(working: HTMLCanvasElement, r: CropRect, size: number): HTMLCanvasElement {
  const c = newCanvas(size, size);
  const ctx = ctxOf(c);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(working, r.sx, r.sy, r.side, r.side, 0, 0, size, size);
  return c;
}

/** Crop the square, resize to 1200 and 400, encode both. The same file type is used for both. */
export async function encodePhoto(
  working: HTMLCanvasElement,
  crop: CropState,
  deps: PipelineDeps = {},
  trace?: PhotoTrace,
): Promise<ProcessedPhoto> {
  const rect = cropRect(working.width, working.height, crop);
  const big = cropToCanvas(working, rect, FULL_SIZE);
  // 400 is made from the 1200 canvas: a 3x step keeps edges clean.
  const small = newCanvas(THUMB_SIZE, THUMB_SIZE);
  {
    const ctx = ctxOf(small);
    ctx.drawImage(big, 0, 0, FULL_SIZE, FULL_SIZE, 0, 0, THUMB_SIZE, THUMB_SIZE);
  }
  try {
    const enc = new Encoder(deps, trace);
    let full!: { blob: Blob; quality: number };
    let thumb!: { blob: Blob; quality: number };
    for (let i = 0; i < 3; i++) {
      full = await enc.withLadder(big, 'full');
      thumb = await enc.withLadder(small, 'thumb');
      // If the encoder had to change format while doing the thumb, redo both so they match.
      if (full.blob.type === thumb.blob.type) break;
    }
    if (full.blob.type !== thumb.blob.type) throw new PhotoError('canvas', "This phone couldn't save the photo. Try a smaller photo.");
    if (trace) {
      trace.encode = enc.mode;
      trace.fullQuality = full.quality;
      trace.thumbQuality = thumb.quality;
    }
    return {
      full: full.blob,
      thumb: thumb.blob,
      ext: full.blob.type === 'image/webp' ? 'webp' : 'jpg',
      width: FULL_SIZE,
      height: FULL_SIZE,
      bytes: full.blob.size + thumb.blob.size,
    };
  } finally {
    releaseCanvas(big);
    releaseCanvas(small);
  }
}

export function emptyTrace(): PhotoTrace {
  return { decode: '', encode: '', fullQuality: 0, thumbQuality: 0, steps: [] };
}
