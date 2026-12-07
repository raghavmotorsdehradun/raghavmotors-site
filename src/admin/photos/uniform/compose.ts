/**
 * Trim, defringe, frame on the square studio backdrop and add the soft 3D shadow.
 * Ported step by step from catalogue/imagepipe/compose.py; every number comes from src/lib/photo-style.json.
 * Pure typed-array code (no DOM).
 */
import { STYLE, type Style } from './config';
import type { Cutout } from './cutout';
import { gaussian, gaussian1d, resizePlane, type Plane } from './filters';

function hex(h: string): [number, number, number] {
  const s = h.replace('#', '');
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

// ------------------------------------------------------------------ defringe

/** Edge pixels take the colour of the nearest solid product pixels, so no halo from the old background is left. */
export function defringe(rgb: Plane[], alpha: Plane, w: number, h: number, st: Style = STYLE): Uint8ClampedArray {
  const e = st.edges;
  const lo = e.alpha_low;
  const hi = e.alpha_high;
  const n = w * h;
  const out = new Uint8ClampedArray(n * 3);
  const writePlain = () => {
    for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) out[i * 3 + c] = rgb[c]![i] as number;
    return out;
  };
  const solid = new Float32Array(n);
  let nSolid = 0;
  const need = new Uint8Array(n);
  let nNeed = 0;
  for (let i = 0; i < n; i++) {
    const a = alpha[i] as number;
    if (a >= hi) {
      solid[i] = 1;
      nSolid++;
    } else if (a > 0.002) {
      need[i] = 1;
      nNeed++;
    }
  }
  if (nSolid === 0 || nNeed === 0) return writePlain();

  const filled = new Uint8Array(n);
  const col = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  let remaining = nNeed;
  // grow outward in a few rings so wide soft edges still find a solid neighbour
  for (const s of [e.defringe_px * 0.5, e.defringe_px, e.defringe_px * 2.5, e.defringe_px * 6]) {
    if (remaining === 0) break;
    const wt = gaussian(solid, w, h, s);
    const ok = new Uint8Array(n);
    let nOk = 0;
    for (let i = 0; i < n; i++) {
      if (need[i] && !filled[i] && (wt[i] as number) > 0.01) {
        ok[i] = 1;
        nOk++;
      }
    }
    if (!nOk) continue;
    for (let c = 0; c < 3; c++) {
      const prem = new Float32Array(n);
      const p = rgb[c]!;
      for (let i = 0; i < n; i++) prem[i] = (p[i] as number) * (solid[i] as number);
      const g = gaussian(prem, w, h, s);
      const cc = col[c]!;
      for (let i = 0; i < n; i++) if (ok[i]) cc[i] = (g[i] as number) / (wt[i] as number);
    }
    for (let i = 0; i < n; i++) if (ok[i]) filled[i] = 1;
    remaining -= nOk;
  }
  for (let i = 0; i < n; i++) {
    if (filled[i]) {
      let t = ((alpha[i] as number) - lo) / (hi - lo);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      for (let c = 0; c < 3; c++) out[i * 3 + c] = (rgb[c]![i] as number) * t + (col[c]![i] as number) * (1 - t) + 0.5;
    } else {
      for (let c = 0; c < 3; c++) out[i * 3 + c] = rgb[c]![i] as number;
    }
  }
  return out;
}

// ------------------------------------------------------------------ frame

export interface Placed {
  size: number;
  /** product alpha on the full canvas, 0..1 */
  alpha: Plane;
  /** product colour inside `box`, 3 bytes per pixel */
  rgb: Uint8ClampedArray;
  box: { x0: number; y0: number; x1: number; y1: number };
  lowRes: boolean;
}

export function placeProduct(co: Cutout, size: number, st: Style = STYLE): Placed | null {
  const fr = st.frame;
  const { w, h, alpha } = co;
  let x0 = w;
  let y0 = h;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if ((alpha[y * w + x] as number) > 0.04) {
        if (x < x0) x0 = x;
        if (x + 1 > x1) x1 = x + 1;
        if (y < y0) y0 = y;
        if (y + 1 > y1) y1 = y + 1;
      }
    }
  }
  if (x1 <= x0 || y1 <= y0) return null;
  const cw = x1 - x0;
  const ch = y1 - y0;
  const n = cw * ch;
  const a = new Float32Array(n);
  const rgb: Plane[] = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const si = (y + y0) * w + x + x0;
      const di = y * cw + x;
      a[di] = alpha[si] as number;
      for (let c = 0; c < 3; c++) rgb[c]![di] = co.rgba[si * 4 + c] as number;
    }
  }
  const clean = defringe(rgb, a, cw, ch, st);

  let scale = Math.min((fr.max_w * size) / cw, (fr.max_h * size) / ch, Math.sqrt((fr.max_area * size * size) / (cw * ch)));
  let lowRes = false;
  const cap = fr.max_upscale * (size / st.canvas.full);
  if (scale > cap) {
    scale = cap;
    lowRes = true;
  }
  const nw = Math.max(1, Math.round(cw * scale));
  const nh = Math.max(1, Math.round(ch * scale));

  // resize premultiplied so transparent pixels do not bleed dark into the edge
  const planes: Plane[] = [new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) {
    const a255 = Math.round((a[i] as number) * 255);
    planes[3]![i] = a255;
    for (let c = 0; c < 3; c++) planes[c]![i] = ((clean[i * 3 + c] as number) * a255) / 255;
  }
  const rs = planes.map((p) => resizePlane(p, cw, ch, nw, nh, 'lanczos'));
  const px = Math.floor((size - nw) / 2);
  const py = Math.round(fr.centre_y * size - nh / 2);
  const outRgb = new Uint8ClampedArray(nw * nh * 3);
  const full = new Float32Array(size * size);
  for (let y = 0; y < nh; y++) {
    const cy = y + py;
    for (let x = 0; x < nw; x++) {
      const i = y * nw + x;
      const al = clamp255(rs[3]![i] as number);
      const alR = Math.round(al);
      const k = 255 / Math.max(al, 1e-3);
      for (let c = 0; c < 3; c++) outRgb[i * 3 + c] = Math.round(clamp255((rs[c]![i] as number) * k));
      const cx = x + px;
      if (cy >= 0 && cy < size && cx >= 0 && cx < size) full[cy * size + cx] = alR / 255;
    }
  }
  return { size, alpha: full, rgb: outRgb, box: { x0: px, y0: py, x1: px + nw, y1: py + nh }, lowRes };
}

// ------------------------------------------------------------------ shadow

/**
 * Where the product's lowest edge jumps by more than this share of the canvas between neighbouring columns
 * (a second part above the first, a bracket, two pads side by side), the contact line is smoothed on each side
 * separately. Smoothing across the jump swept the contact shadow up the whole step and drew a thin vertical
 * streak between the parts.
 */
const JUMP = 0.012;

/** Gaussian smoothing of a 1-D profile that never mixes values across a jump larger than `jump`. */
export function smoothBySegment(v: Float32Array, sigma: number, jump: number): Float32Array {
  const out = new Float32Array(v.length);
  let a = 0;
  for (let x = 1; x <= v.length; x++) {
    if (x === v.length || Math.abs((v[x] as number) - (v[x - 1] as number)) > jump) {
      const seg = v.subarray(a, x);
      out.set(seg.length > 1 ? gaussian1d(seg, sigma) : seg, a);
      a = x;
    }
  }
  return out;
}

export function shadowLayer(p: Placed, st: Style = STYLE): Plane {
  const sh = st.shadow;
  const S = p.size;
  const alpha = p.alpha;
  const { x0, y0, x1, y1 } = p.box;
  const out = new Float32Array(S * S);

  // 1. contact: follows the product's lowest edge column by column
  const has = new Float32Array(S);
  const ybRaw = new Float32Array(S);
  for (let x = 0; x < S; x++) {
    for (let y = S - 1; y >= 0; y--) {
      if ((alpha[y * S + x] as number) > 0.3) {
        has[x] = 1;
        ybRaw[x] = y;
        break;
      }
    }
  }
  const hasIdx: number[] = [];
  for (let x = 0; x < S; x++) if (has[x]) hasIdx.push(x);
  if (!hasIdx.length) return out;
  const present = gaussian1d(has, Math.max(1.5, 0.003 * S));
  const yb = new Float32Array(S);
  let j = 0;
  for (let x = 0; x < S; x++) {
    // np.interp over the columns that have product, flat beyond the ends
    while (j < hasIdx.length - 1 && (hasIdx[j + 1] as number) <= x) j++;
    const xa = hasIdx[j] as number;
    const xb = hasIdx[Math.min(j + 1, hasIdx.length - 1)] as number;
    if (x <= (hasIdx[0] as number)) yb[x] = ybRaw[hasIdx[0] as number] as number;
    else if (x >= (hasIdx[hasIdx.length - 1] as number)) yb[x] = ybRaw[hasIdx[hasIdx.length - 1] as number] as number;
    else if (xb === xa) yb[x] = ybRaw[xa] as number;
    else {
      const t = (x - xa) / (xb - xa);
      yb[x] = (ybRaw[xa] as number) * (1 - t) + (ybRaw[xb] as number) * t;
    }
  }
  const ybs = smoothBySegment(yb, 0.006 * S, JUMP * S);
  const cwid = sh.contact_width * S;
  let contact: Plane = new Float32Array(S * S);
  const reach = Math.ceil(cwid * 4);
  for (let x = 0; x < S; x++) {
    const pr = present[x] as number;
    if (pr < 1e-4) continue;
    const c0 = (ybs[x] as number) + 0.15 * cwid;
    const ya = Math.max(0, Math.floor(c0 - reach));
    const yz = Math.min(S - 1, Math.ceil(c0 + reach));
    for (let y = ya; y <= yz; y++) {
      const d = (y - c0) / cwid;
      contact[y * S + x] = Math.exp(-d * d) * pr;
    }
  }
  contact = gaussian(contact, S, S, 0.25 * cwid);

  // 2. floor: the silhouette squashed flat under the product's lowest point
  const ph = Math.max(1, y1 - y0);
  const fh = Math.max(2, Math.round(ph * sh.floor_squash));
  const bw = x1 - x0;
  const crop = new Float32Array(bw * ph);
  for (let y = 0; y < ph; y++) {
    const cy = y + y0;
    if (cy < 0 || cy >= S) continue;
    for (let x = 0; x < bw; x++) {
      const cx = x + x0;
      if (cx >= 0 && cx < S) crop[y * bw + x] = Math.floor((alpha[cy * S + cx] as number) * 255) / 255;
    }
  }
  const flat = resizePlane(crop, bw, ph, bw, fh, 'bilinear');
  let floor: Plane = new Float32Array(S * S);
  let maxYb = 0;
  for (const x of hasIdx) maxYb = Math.max(maxYb, ybs[x] as number);
  const base = Math.round(maxYb) + Math.round(sh.floor_drop * S);
  const top = base - Math.floor(fh / 2);
  const t0 = Math.max(0, top);
  const t1 = Math.min(S, top + fh);
  for (let y = t0; y < t1; y++) {
    for (let x = 0; x < bw; x++) {
      const cx = x + x0;
      if (cx >= 0 && cx < S) floor[y * S + cx] = flat[(y - top) * bw + x] as number;
    }
  }
  floor = gaussian(floor, S, S, sh.floor_blur * S);
  let fmax = 0;
  for (let i = 0; i < floor.length; i++) if ((floor[i] as number) > fmax) fmax = floor[i] as number;
  if (fmax > 0) for (let i = 0; i < floor.length; i++) floor[i] = (floor[i] as number) / fmax;

  // 3. drop: wide soft shadow behind the product, nudged down
  let drop: Plane = new Float32Array(S * S);
  const off = Math.round(sh.drop_offset * S);
  drop.set(alpha.subarray(0, (S - off) * S), off * S);
  drop = gaussian(drop, S, S, sh.drop_blur * S);

  for (let i = 0; i < out.length; i++) {
    const t =
      1 -
      (1 - sh.contact_opacity * (contact[i] as number)) *
        (1 - sh.floor_opacity * (floor[i] as number)) *
        (1 - sh.drop_opacity * (drop[i] as number));
    out[i] = t < 0 ? 0 : t > sh.max_darkness ? sh.max_darkness : t;
  }
  return out;
}

// ------------------------------------------------------------------ backdrop + compose

/** Light studio sweep: gradient, faint light spot behind the product, vignette. RGB floats, 3 per pixel. */
export function backdrop(size: number, st: Style = STYLE): Float32Array {
  const b = st.backdrop;
  const top = hex(b.top);
  const bottom = hex(b.bottom);
  const out = new Float32Array(size * size * 3);
  for (let y = 0; y < size; y++) {
    const yy = y / size;
    let t = Math.min(1, Math.max(0, (yy - 0.15) / 0.8));
    t = t * t * (3 - 2 * t);
    for (let x = 0; x < size; x++) {
      const xx = x / size;
      const r = Math.sqrt((xx - 0.5) ** 2 + (yy - b.spot_y) ** 2) / b.spot_radius;
      const spot = 1 + b.spot * Math.min(1, Math.max(0, 1 - r * r));
      const rc = Math.sqrt((xx - 0.5) ** 2 + (yy - 0.5) ** 2) / 0.7071;
      const vig = 1 - b.vignette * Math.pow(rc, 2.2);
      const k = spot * vig;
      const i = (y * size + x) * 3;
      for (let c = 0; c < 3; c++) out[i + c] = ((top[c] as number) * (1 - t) + (bottom[c] as number) * t) * k;
    }
  }
  return out;
}

/** Small deterministic noise so the smooth gradient does not band (about N(0, amp)). */
function noiseSource(seed = 7) {
  let s = seed >>> 0 || 1;
  const u = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  return () => (u() + u() + u() - 1.5) * 2; // sum of 3 uniforms: sd = 1
}

export const DITHER = 0.5;

function toRgba(rgb: Float32Array, size: number, dither: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  const nz = noiseSource();
  for (let i = 0; i < size * size; i++) {
    const n = dither ? nz() * dither : 0;
    out[i * 4] = (rgb[i * 3] as number) + n + 0.5;
    out[i * 4 + 1] = (rgb[i * 3 + 1] as number) + n + 0.5;
    out[i * 4 + 2] = (rgb[i * 3 + 2] as number) + n + 0.5;
    out[i * 4 + 3] = 255;
  }
  return out;
}

/** The finished studio picture as RGBA bytes (size x size). */
export function compose(p: Placed, st: Style = STYLE, dither = DITHER): Uint8ClampedArray {
  const S = p.size;
  const bg = backdrop(S, st);
  const sh = shadowLayer(p, st);
  const { x0, y0, x1, y1 } = p.box;
  const bw = x1 - x0;
  for (let i = 0; i < S * S; i++) {
    const k = 1 - (sh[i] as number);
    bg[i * 3] = (bg[i * 3] as number) * k;
    bg[i * 3 + 1] = (bg[i * 3 + 1] as number) * k;
    bg[i * 3 + 2] = (bg[i * 3 + 2] as number) * k;
  }
  for (let y = Math.max(0, y0); y < Math.min(S, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(S, x1); x++) {
      const i = y * S + x;
      const a = p.alpha[i] as number;
      if (a === 0) continue;
      const fi = ((y - y0) * bw + (x - x0)) * 3;
      for (let c = 0; c < 3; c++) bg[i * 3 + c] = (p.rgb[fi + c] as number) * a + (bg[i * 3 + c] as number) * (1 - a);
    }
  }
  return toRgba(bg, S, dither);
}

/** The photo kept as it is: fitted (contain) and centred on the studio backdrop, no cut-out and no shadow. */
export function containOnBackdrop(
  photo: { w: number; h: number; rgba: Uint8ClampedArray },
  size: number,
  st: Style = STYLE,
  dither = DITHER,
): Uint8ClampedArray {
  const bg = backdrop(size, st);
  const sc = Math.min(size / photo.w, size / photo.h);
  const nw = Math.max(1, Math.round(photo.w * sc));
  const nh = Math.max(1, Math.round(photo.h * sc));
  const planes = [0, 1, 2].map((c) => {
    const p = new Float32Array(photo.w * photo.h);
    for (let i = 0; i < p.length; i++) p[i] = photo.rgba[i * 4 + c] as number;
    return resizePlane(p, photo.w, photo.h, nw, nh, 'lanczos');
  });
  const ox = Math.floor((size - nw) / 2);
  const oy = Math.floor((size - nh) / 2);
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      const i = ((y + oy) * size + x + ox) * 3;
      for (let c = 0; c < 3; c++) bg[i + c] = clamp255(planes[c]![y * nw + x] as number);
    }
  }
  return toRgba(bg, size, dither);
}
