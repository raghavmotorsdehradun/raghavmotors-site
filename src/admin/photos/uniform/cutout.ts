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

/** 4-connected flood fill of `seed` inside `mask` (scipy binary_propagation). Seeds must lie inside the mask. Returns a new 0/1 array. */
export function propagate(seed: Uint8Array, mask: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(seed.length);
  const stack = new Int32Array(seed.length);
  let sp = 0;
  for (let i = 0; i < seed.length; i++) {
    if (seed[i] && mask[i]) {
      out[i] = 1;
      stack[sp++] = i;
    }
  }
  while (sp) {
    const i = stack[--sp] as number;
    const x = i % w;
    if (x > 0 && mask[i - 1] && !out[i - 1]) (out[i - 1] = 1), (stack[sp++] = i - 1);
    if (x < w - 1 && mask[i + 1] && !out[i + 1]) (out[i + 1] = 1), (stack[sp++] = i + 1);
    if (i >= w && mask[i - w] && !out[i - w]) (out[i - w] = 1), (stack[sp++] = i - w);
    if (i < seed.length - w && mask[i + w] && !out[i + w]) (out[i + w] = 1), (stack[sp++] = i + w);
  }
  return out;
}

/** Per-pixel mean of R, G, B. */
function lumPlane(rgba: Uint8ClampedArray, n: number): Plane {
  const l = new Float32Array(n);
  for (let i = 0; i < n; i++) l[i] = ((rgba[i * 4] as number) + (rgba[i * 4 + 1] as number) + (rgba[i * 4 + 2] as number)) / 3;
  return l;
}

/** scipy.ndimage.sobel magnitude / 8 of a plane (edges replicated). */
function sobelMag8(p: Plane, w: number, h: number): Plane {
  const out = new Float32Array(p.length);
  for (let y = 0; y < h; y++) {
    const yu = (y > 0 ? y - 1 : 0) * w;
    const yc = y * w;
    const yd = (y < h - 1 ? y + 1 : y) * w;
    for (let x = 0; x < w; x++) {
      const xl = x > 0 ? x - 1 : 0;
      const xr = x < w - 1 ? x + 1 : x;
      const gy =
        (p[yd + xl] as number) + 2 * (p[yd + x] as number) + (p[yd + xr] as number) -
        ((p[yu + xl] as number) + 2 * (p[yu + x] as number) + (p[yu + xr] as number));
      const gx =
        (p[yu + xr] as number) + 2 * (p[yc + xr] as number) + (p[yd + xr] as number) -
        ((p[yu + xl] as number) + 2 * (p[yc + xl] as number) + (p[yd + xl] as number));
      out[yc + x] = Math.hypot(gx, gy) / 8;
    }
  }
  return out;
}

/** Matte for a photo on a clean white background: flood the white that touches the border, the rest is product. */
export function whiteMatte(rgba: Uint8ClampedArray, w: number, h: number, thr: number): Plane {
  const n = w * h;
  const white = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    white[i] = (rgba[i * 4] as number) >= thr && (rgba[i * 4 + 1] as number) >= thr && (rgba[i * 4 + 2] as number) >= thr ? 1 : 0;
  }
  const L = label(white, w, h);
  const bm = borderMask(w, h);
  const isBg = new Uint8Array(L.n + 1);
  for (let i = 0; i < bm.length; i++) if (bm[i] && L.lab[i]) isBg[L.lab[i] as number] = 1;
  let bg: Uint8Array = new Uint8Array(n);
  for (let i = 0; i < n; i++) bg[i] = isBg[L.lab[i] as number] as number;

  // 1. soft shadows, reflections and light plates under the product: grow the background into neighbouring
  //    pixels that are light, colourless and smooth (no edge). A real edge (the product outline) stops it.
  const lum = lumPlane(rgba, n);
  const grad = sobelMag8(gaussian(lum, w, h, 1.2), w, h);
  const room = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = rgba[i * 4] as number;
    const g = rgba[i * 4 + 1] as number;
    const b = rgba[i * 4 + 2] as number;
    const neutral = Math.max(r, g, b) - Math.min(r, g, b) <= 12;
    room[i] = bg[i] || (neutral && (lum[i] as number) >= 205 && (grad[i] as number) < 5 && !white[i]) ? 1 : 0;
  }
  bg = propagate(bg, room, w, h);

  // 2. background seen through the product (hole of a seal ring or filter): enclosed, flat, pure white
  //    areas whose rim is mostly dark
  const holes = new Uint8Array(n);
  for (let i = 0; i < n; i++) holes[i] = white[i] && !bg[i] ? 1 : 0;
  const H = label(holes, w, h);
  if (H.n) {
    const sum = new Float64Array(H.n + 1);
    const sum2 = new Float64Array(H.n + 1);
    for (let i = 0; i < n; i++) {
      const l = H.lab[i] as number;
      if (!l) continue;
      const v = lum[i] as number;
      sum[l] = (sum[l] as number) + v;
      sum2[l] = (sum2[l] as number) + v * v;
    }
    const minArea = 0.0008 * n;
    for (let c = 1; c <= H.n; c++) {
      const size = H.size[c] as number;
      if (size < minArea) continue;
      const mean = (sum[c] as number) / size;
      const sd = Math.sqrt(Math.max(0, (sum2[c] as number) / size - mean * mean));
      if (mean < 248 || sd > 2.5) continue;
      const px0 = Math.max(0, (H.x0[c] as number) - 3);
      const py0 = Math.max(0, (H.y0[c] as number) - 3);
      const px1 = Math.min(w, (H.x1[c] as number) + 3);
      const py1 = Math.min(h, (H.y1[c] as number) + 3);
      const pw = px1 - px0;
      const ph = py1 - py0;
      const mm = new Uint8Array(pw * ph);
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) mm[y * pw + x] = H.lab[(y + py0) * w + px0 + x] === c ? 1 : 0;
      const dd = dilate(mm, pw, ph, 3);
      let rimN = 0;
      let rimDark = 0;
      for (let y = 0; y < ph; y++) {
        for (let x = 0; x < pw; x++) {
          const k = y * pw + x;
          if (dd[k] && !mm[k]) {
            rimN++;
            if ((lum[(y + py0) * w + px0 + x] as number) < 90) rimDark++;
          }
        }
      }
      if (rimN && rimDark / rimN >= 0.6) {
        for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) if (mm[y * pw + x]) bg[(y + py0) * w + px0 + x] = 1;
      }
    }
  }

  let fg: Uint8Array = new Uint8Array(n);
  for (let i = 0; i < n; i++) fg[i] = bg[i] ? 0 : 1;
  fg = dilate(erode(fg, w, h, 1), w, h, 1); // binary_opening
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = fg[i] as number;
  // 1 px inward shift removes the white halo, then soften
  const g = gaussian(minFilter3(a, w, h), w, h, 0.8);
  for (let i = 0; i < g.length; i++) g[i] = Math.min(1, Math.max(0, ((g[i] as number) - 0.1) / 0.8));
  return g;
}

function median(v: Float32Array): number {
  const s = Float32Array.from(v).sort();
  const m = s.length >> 1;
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
}

/**
 * A white-background photo often keeps a baked-in floor shadow, white floor between shadow and product, or white
 * showing through a seal ring; the white matte cannot tell those from a white product, the model can.
 * Adds back large model-foreground areas the matte lost (not flat white), and drops light, colourless matte
 * regions the model calls background. Returns the new alpha and how many regions changed.
 */
export function modelClean(rgba: Uint8ClampedArray, a0: Plane, m: Plane, w: number, h: number): { alpha: Plane; changed: number } {
  const n = w * h;
  let a = a0;
  const lum0 = lumPlane(rgba, n);
  let added = 0;
  // 1. white parts of a white product vanish in the white matte; the model sees them
  const lostM = new Uint8Array(n);
  for (let i = 0; i < n; i++) lostM[i] = (m[i] as number) > 0.8 && (a[i] as number) < 0.5 ? 1 : 0;
  const LL = label(lostM, w, h);
  if (LL.n) {
    const solid = new Uint8Array(n);
    for (let i = 0; i < n; i++) solid[i] = (a[i] as number) > 0.5 ? 1 : 0;
    const near = dilate(solid, w, h, 4);
    const sum = new Float64Array(LL.n + 1);
    const sum2 = new Float64Array(LL.n + 1);
    const touch = new Uint8Array(LL.n + 1);
    for (let i = 0; i < n; i++) {
      const l = LL.lab[i] as number;
      if (!l) continue;
      const v = lum0[i] as number;
      sum[l] = (sum[l] as number) + v;
      sum2[l] = (sum2[l] as number) + v * v;
      if (near[i]) touch[l] = 1;
    }
    const ok = new Uint8Array(LL.n + 1);
    let any = false;
    for (let c = 1; c <= LL.n; c++) {
      const size = LL.size[c] as number;
      const mean = (sum[c] as number) / size;
      const sd = Math.sqrt(Math.max(0, (sum2[c] as number) / size - mean * mean));
      const flatWhite = mean >= 248 && sd <= 2.5; // background seen through a ring, not product
      if (size >= 0.01 * n && touch[c] && !flatWhite) {
        ok[c] = 1;
        added++;
        any = true;
      }
    }
    if (any) {
      a = Float32Array.from(a);
      for (let i = 0; i < n; i++) {
        if (ok[LL.lab[i] as number]) a[i] = Math.max(a[i] as number, Math.min(1, Math.max(0, ((m[i] as number) - 0.12) / 0.76)));
      }
    }
  }
  // 2. light, colourless matte regions the model calls background
  const mFg = new Uint8Array(n);
  for (let i = 0; i < n; i++) mFg[i] = (m[i] as number) > 0.3 ? 1 : 0;
  const mD = dilate(mFg, w, h, 3);
  const cand = new Uint8Array(n);
  let solidN = 0;
  for (let i = 0; i < n; i++) {
    if ((a[i] as number) > 0.5) solidN++;
    cand[i] = (a[i] as number) > 0.5 && !mD[i] ? 1 : 0;
  }
  const C = label(cand, w, h);
  if (!C.n) return { alpha: a, changed: added };
  const minArea = 0.0005 * n;
  const maxArea = 0.2 * solidN; // a white product itself (cabin filter) is never dropped
  const vals: (Float32Array | null)[] = new Array(C.n + 1).fill(null);
  const chr: (Float32Array | null)[] = new Array(C.n + 1).fill(null);
  const fill = new Int32Array(C.n + 1);
  for (let c = 1; c <= C.n; c++) {
    const s = C.size[c] as number;
    if (s >= minArea && s <= maxArea) {
      vals[c] = new Float32Array(s);
      chr[c] = new Float32Array(s);
    }
  }
  for (let i = 0; i < n; i++) {
    const c = C.lab[i] as number;
    if (!c || !vals[c]) continue;
    const r = rgba[i * 4] as number;
    const g = rgba[i * 4 + 1] as number;
    const b = rgba[i * 4 + 2] as number;
    const k = fill[c] as number;
    (vals[c] as Float32Array)[k] = lum0[i] as number;
    (chr[c] as Float32Array)[k] = Math.max(r, g, b) - Math.min(r, g, b);
    fill[c] = k + 1;
  }
  const drop = new Uint8Array(C.n + 1);
  let dropped = 0;
  for (let c = 1; c <= C.n; c++) {
    if (!vals[c]) continue;
    if (median(vals[c] as Float32Array) >= 150 && median(chr[c] as Float32Array) <= 14) {
      drop[c] = 1;
      dropped++;
    }
  }
  if (!dropped) return { alpha: a, changed: added };
  const dm = new Uint8Array(n);
  for (let i = 0; i < n; i++) dm[i] = drop[C.lab[i] as number] as number;
  const gone = dilate(dm, w, h, 2);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = gone[i] && !mD[i] ? 0 : (a[i] as number);
  return { alpha: out, changed: dropped + added };
}

/** Remove thin straight leftovers (a catalogue page's cell border or rule line beside the product). */
export function dropLines(a: Plane, w: number, h: number): Plane {
  const bin = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) bin[i] = (a[i] as number) > 0.3 ? 1 : 0;
  const L = label(bin, w, h);
  if (L.n < 2) return a;
  const big = Math.max(w, h);
  const drop = new Uint8Array(L.n + 1);
  let any = false;
  for (let c = 1; c <= L.n; c++) {
    const hh = (L.y1[c] as number) - (L.y0[c] as number);
    const ww = (L.x1[c] as number) - (L.x0[c] as number);
    if (Math.min(hh, ww) <= Math.max(4, 0.006 * big) && Math.max(hh, ww) >= 0.08 * big) {
      drop[c] = 1;
      any = true;
    }
  }
  if (!any) return a;
  const dm = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) dm[i] = drop[L.lab[i] as number] as number;
  const gone = dilate(dm, w, h, 2);
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = gone[i] ? 0 : (a[i] as number);
  return out;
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
      let alpha = a;
      const flags: string[] = [];
      if (segment) {
        // white products and floor shadows fool the white matte; the model checks it. If the model cannot
        // load, keep the plain white matte.
        try {
          const m = await segment({ w, h, rgba });
          const r = modelClean(rgba, a, m, w, h);
          alpha = r.alpha;
          if (r.changed) flags.push("white matte corrected with the model's help");
        } catch {
          /* model unavailable: plain white matte */
        }
      }
      return finish({ w, h, rgba, alpha: largestParts(alpha, w, h), method: 'white', flags });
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
  co.alpha = dropLines(co.alpha, co.w, co.h);
  const r = dropInsets(co.rgba, co.alpha, co.w, co.h);
  if (r.dropped) {
    co.alpha = r.alpha;
    co.flags.push('inset picture (car render) removed');
  }
  return co;
}
