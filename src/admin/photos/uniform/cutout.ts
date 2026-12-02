/**
 * Background removal, ported from catalogue/imagepipe/cutout.py:
 * the photo's own alpha, else a clean white background, else the ML model (supplied by the caller).
 * Pure typed-array code (no DOM), so it runs in Node tests too.
 */
import { CUTOUT } from './config';
import { dilate, erode, gaussian, label, minFilter3, type Plane } from './filters';

export type CutMethod = 'alpha' | 'white' | 'model';

export interface Cutout {
  w: number;
  h: number;
  /** RGBA bytes (alpha channel is ignored; use `alpha`). */
  rgba: Uint8ClampedArray;
  alpha: Plane;
  method: CutMethod;
  flags: string[];
}

/** Source pixels at work size. `hasAlpha` says the RGBA data holds real (non-premultiplied) transparency. */
export interface WorkImage {
  w: number;
  h: number;
  rgba: Uint8ClampedArray;
  hasAlpha: boolean;
}

/** Returns a 0..1 mask (uint8-quantised) the size of the image, from the segmentation model. */
export type Segmenter = (img: { w: number; h: number; rgba: Uint8ClampedArray }) => Promise<Plane>;

const BORDER = 3;

function borderMask(w: number, h: number): Uint8Array {
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const edgeRow = y < BORDER || y >= h - BORDER;
    for (let x = 0; x < w; x++) if (edgeRow || x < BORDER || x >= w - BORDER) m[y * w + x] = 1;
  }
  return m;
}

export function fgShare(a: Plane): number {
  let n = 0;
  for (let i = 0; i < a.length; i++) if ((a[i] as number) > 0.5) n++;
  return n / a.length;
}

/** Drop small islands (dust, stray bits) and baked-in ground shadows below the product. */
export function largestParts(a: Plane, w: number, h: number, keepRatio = 0.04): Plane {
  const bin = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) bin[i] = (a[i] as number) > 0.5 ? 1 : 0;
  const L = label(bin, w, h);
  if (L.n <= 1) return a;
  let main = 1;
  for (let i = 2; i <= L.n; i++) if ((L.size[i] as number) > (L.size[main] as number)) main = i;
  const keep = new Uint8Array(L.n + 1);
  const mainH = (L.y1[main] as number) - (L.y0[main] as number);
  for (let i = 1; i <= L.n; i++) {
    const size = L.size[i] as number;
    if (size < (L.size[main] as number) * keepRatio) continue;
    if (i !== main) {
      const bh = (L.y1[i] as number) - (L.y0[i] as number);
      const bw = (L.x1[i] as number) - (L.x0[i] as number);
      const below = (L.y0[i] as number) >= (L.y1[main] as number) - 0.04 * mainH;
      if (below && bw > 2.2 * bh && size < 0.5 * (L.size[main] as number)) continue; // flat blob under the product = baked-in shadow
    }
    keep[i] = 1;
  }
  const km = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) km[i] = keep[L.lab[i] as number] as number;
  const kd = dilate(km, w, h, 3); // keep soft edge pixels near kept parts
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = kd[i] ? (a[i] as number) : 0;
  return out;
}

/** Zero soft pixels that are not within 3 px of a solid (> 0.5) pixel. */
export function nearSolid(a: Plane, w: number, h: number): Plane {
  const bin = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) bin[i] = (a[i] as number) > 0.5 ? 1 : 0;
  const d = dilate(bin, w, h, 3);
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = d[i] ? (a[i] as number) : 0;
  return out;
}

/**
 * Catalogue shots of black floor mats often carry a small colour render of the car in a lower corner.
 * When most of the product is dark and neutral and a separate colourful or bright piece sits in the lower
 * part of the picture, that piece is an inset, not the product.
 */
export function dropInsets(rgba: Uint8ClampedArray, a: Plane, w: number, h: number): { alpha: Plane; dropped: boolean } {
  const bin = new Uint8Array(a.length);
  let total = 0;
  let top = h;
  let bot = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if ((a[i] as number) > 0.5) {
        bin[i] = 1;
        total++;
        if (y < top) top = y;
        if (y > bot) bot = y;
      }
    }
  }
  const L = label(bin, w, h);
  if (L.n < 2) return { alpha: a, dropped: false };
  // per-component mean saturation and share of bright pixels (HSV, as PIL)
  const sumS = new Float64Array(L.n + 1);
  const bright = new Float64Array(L.n + 1);
  for (let i = 0; i < a.length; i++) {
    const l = L.lab[i] as number;
    if (!l) continue;
    const r = rgba[i * 4] as number;
    const g = rgba[i * 4 + 1] as number;
    const b = rgba[i * 4 + 2] as number;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    sumS[l] = (sumS[l] as number) + (mx === 0 ? 0 : (mx - mn) / mx);
    if (mx / 255 > 0.6) bright[l] = (bright[l] as number) + 1;
  }
  const neutral: { i: number; size: number }[] = [];
  const colour: { i: number; size: number; s: number; b: number; y0: number }[] = [];
  for (let i = 1; i <= L.n; i++) {
    const size = L.size[i] as number;
    if (size < 0.01 * total) continue;
    const s = (sumS[i] as number) / size;
    const bs = (bright[i] as number) / size;
    if (s < 0.08 && bs < 0.06) neutral.push({ i, size });
    else colour.push({ i, size, s, b: bs, y0: L.y0[i] as number });
  }
  if (!neutral.length || !colour.length) return { alpha: a, dropped: false };
  const nSum = neutral.reduce((t, c) => t + c.size, 0);
  const cSum = colour.reduce((t, c) => t + c.size, 0);
  if (nSum < (neutral.length >= 2 ? 0.6 : 2.0) * cSum) return { alpha: a, dropped: false };
  const lower = colour.filter((c) => c.y0 >= top + 0.45 * (bot - top));
  if (lower.length !== colour.length) return { alpha: a, dropped: false };
  if (neutral.length === 1) {
    // one dark product and one bright picture: only when the picture is clearly a render
    for (const c of lower) if (c.s < 0.25 && c.b < 0.25) return { alpha: a, dropped: false };
  }
  const ids = new Set(neutral.map((c) => c.i));
  const km = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) km[i] = ids.has(L.lab[i] as number) ? 1 : 0;
  const kd = dilate(km, w, h, 4);
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = kd[i] ? (a[i] as number) : 0;
  return { alpha: out, dropped: true };
}

/** Matte for a photo on a clean white background: flood the white that touches the border, the rest is product. */
export function whiteMatte(rgba: Uint8ClampedArray, w: number, h: number, thr: number): Plane {
  const white = new Uint8Array(w * h);
  for (let i = 0; i < white.length; i++) {
    white[i] = (rgba[i * 4] as number) >= thr && (rgba[i * 4 + 1] as number) >= thr && (rgba[i * 4 + 2] as number) >= thr ? 1 : 0;
  }
  const L = label(white, w, h);
  const bm = borderMask(w, h);
  const isBg = new Uint8Array(L.n + 1);
  for (let i = 0; i < bm.length; i++) if (bm[i] && L.lab[i]) isBg[L.lab[i] as number] = 1;
  let fg: Uint8Array = new Uint8Array(w * h);
  for (let i = 0; i < fg.length; i++) fg[i] = isBg[L.lab[i] as number] ? 0 : 1;
  fg = dilate(erode(fg, w, h, 1), w, h, 1); // binary_opening
  const a = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = fg[i] as number;
  // 1 px inward shift removes the white halo, then soften
  const g = gaussian(minFilter3(a, w, h), w, h, 0.8);
  for (let i = 0; i < g.length; i++) g[i] = Math.min(1, Math.max(0, ((g[i] as number) - 0.1) / 0.8));
  return g;
}

function whiteBorderShare(rgba: Uint8ClampedArray, w: number, h: number, thr: number): number {
  let n = 0;
  let ok = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!(y < BORDER || y >= h - BORDER || x < BORDER || x >= w - BORDER)) continue;
      n++;
      const i = (y * w + x) * 4;
      if ((rgba[i] as number) >= thr && (rgba[i + 1] as number) >= thr && (rgba[i + 2] as number) >= thr) ok++;
    }
  }
  return ok / Math.max(1, n);
}

/** Same decision order as cutout.py `_cut_out` + `cut_out`. */
export async function cutOut(img: WorkImage, segment: Segmenter | null): Promise<Cutout> {
  const { w, h } = img;
  let rgba = img.rgba;
  const npx = w * h;

  // 1. real transparency
  if (img.hasAlpha) {
    const a = new Float32Array(npx);
    let see = 0;
    for (let i = 0; i < npx; i++) {
      const v = (rgba[i * 4 + 3] as number) / 255;
      a[i] = v;
      if (v < 0.98) see++;
    }
    if (see / npx > 0.05) {
      return finish({ w, h, rgba, alpha: largestParts(a, w, h), method: 'alpha', flags: [] });
    }
    // almost opaque: composite on white and carry on
    const flat = new Uint8ClampedArray(rgba.length);
    for (let i = 0; i < npx; i++) {
      const al = (rgba[i * 4 + 3] as number) / 255;
      for (let c = 0; c < 3; c++) flat[i * 4 + c] = Math.round((rgba[i * 4 + c] as number) * al + 255 * (1 - al));
      flat[i * 4 + 3] = 255;
    }
    rgba = flat;
  }

  // 2. clean white studio background
  if (whiteBorderShare(rgba, w, h, CUTOUT.whiteThreshold) >= CUTOUT.whiteBorderShare) {
    const a = whiteMatte(rgba, w, h, CUTOUT.whiteThreshold);
    const share = fgShare(a);
    if (share >= CUTOUT.minFgShare && share <= CUTOUT.maxFgShare) {
      return finish({ w, h, rgba, alpha: largestParts(a, w, h), method: 'white', flags: [] });
    }
  }

  // 3. model
  if (!segment) throw new Error('no segmenter');
  const m = await segment({ w, h, rgba });
  const a = new Float32Array(npx);
  for (let i = 0; i < npx; i++) a[i] = Math.min(1, Math.max(0, ((m[i] as number) - 0.12) / 0.76));
  // The quantised model leaves faint stray values (0.04..0.5) far from the product that would stretch the trim box.
  // Python's single-component case returns the mask untouched; here faint pixels must sit within 3 px of solid ones.
  const co = finish({ w, h, rgba, alpha: nearSolid(largestParts(a, w, h), w, h), method: 'model', flags: [] });
  if (isFlatForeground(co)) co.flags.push('cut-out is a flat blank area, no product found');
  return co;
}

/** Python flags a model cut-out whose pixels hardly vary (std < 4 over all colour values) as "no product found". */
function isFlatForeground(co: Cutout): boolean {
  let n = 0;
  let s = 0;
  let s2 = 0;
  for (let i = 0; i < co.alpha.length; i++) {
    if ((co.alpha[i] as number) <= 0.5) continue;
    for (let c = 0; c < 3; c++) {
      const v = co.rgba[i * 4 + c] as number;
      s += v;
      s2 += v * v;
      n++;
    }
  }
  if (!n) return false;
  const mean = s / n;
  return Math.sqrt(Math.max(0, s2 / n - mean * mean)) < 4;
}

function finish(co: Cutout): Cutout {
  const r = dropInsets(co.rgba, co.alpha, co.w, co.h);
  if (r.dropped) {
    co.alpha = r.alpha;
    co.flags.push('inset picture (car render) removed');
  }
  return co;
}
