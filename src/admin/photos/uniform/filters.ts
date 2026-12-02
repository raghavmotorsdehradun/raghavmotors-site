/**
 * Pixel-array helpers that stand in for the scipy / PIL calls of the Python pipeline (catalogue/imagepipe).
 * Everything works on flat typed arrays (row-major, one plane per channel) and has no browser dependency,
 * so it also runs in Node for tests.
 */

export type Plane = Float32Array;

// ------------------------------------------------------------------ gaussian blur

/** Box widths (as radii) whose three passes approximate a gaussian of this sigma. */
function boxRadii(sigma: number, n = 3): number[] {
  const wIdeal = Math.sqrt((12 * sigma * sigma) / n + 1);
  let wl = Math.floor(wIdeal);
  if (wl % 2 === 0) wl--;
  const wu = wl + 2;
  const mIdeal = (12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4);
  const m = Math.round(mIdeal);
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(((i < m ? wl : wu) - 1) / 2);
  return out;
}

function boxRows(src: Plane, dst: Plane, w: number, h: number, r: number) {
  if (r < 1) {
    dst.set(src);
    return;
  }
  const inv = 1 / (2 * r + 1);
  const last = w - 1;
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let acc = 0;
    for (let i = -r; i <= r; i++) acc += src[o + (i < 0 ? 0 : i > last ? last : i)] as number;
    for (let x = 0; x < w; x++) {
      dst[o + x] = acc * inv;
      const a = x + r + 1;
      const b = x - r;
      acc += (src[o + (a > last ? last : a)] as number) - (src[o + (b < 0 ? 0 : b)] as number);
    }
  }
}

function boxCols(src: Plane, dst: Plane, w: number, h: number, r: number, acc: Float64Array) {
  if (r < 1) {
    dst.set(src);
    return;
  }
  const inv = 1 / (2 * r + 1);
  const last = h - 1;
  acc.fill(0);
  for (let i = -r; i <= r; i++) {
    const o = (i < 0 ? 0 : i > last ? last : i) * w;
    for (let x = 0; x < w; x++) acc[x] = (acc[x] as number) + (src[o + x] as number);
  }
  for (let y = 0; y < h; y++) {
    const o = y * w;
    for (let x = 0; x < w; x++) dst[o + x] = (acc[x] as number) * inv;
    const oa = (y + r + 1 > last ? last : y + r + 1) * w;
    const ob = (y - r < 0 ? 0 : y - r) * w;
    for (let x = 0; x < w; x++) acc[x] = (acc[x] as number) + (src[oa + x] as number) - (src[ob + x] as number);
  }
}

function kernel1d(sigma: number): Float32Array {
  const r = Math.max(1, Math.floor(4 * sigma + 0.5));
  const k = new Float32Array(2 * r + 1);
  let s = 0;
  for (let i = -r; i <= r; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma));
    k[i + r] = v;
    s += v;
  }
  for (let i = 0; i < k.length; i++) k[i] = (k[i] as number) / s;
  return k;
}

function convRows(src: Plane, dst: Plane, w: number, h: number, k: Float32Array) {
  const r = (k.length - 1) / 2;
  const last = w - 1;
  for (let y = 0; y < h; y++) {
    const o = y * w;
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = -r; i <= r; i++) {
        const xi = x + i;
        s += (k[i + r] as number) * (src[o + (xi < 0 ? 0 : xi > last ? last : xi)] as number);
      }
      dst[o + x] = s;
    }
  }
}

function convCols(src: Plane, dst: Plane, w: number, h: number, k: Float32Array) {
  const r = (k.length - 1) / 2;
  const last = h - 1;
  for (let y = 0; y < h; y++) {
    const o = y * w;
    dst.fill(0, o, o + w);
    for (let i = -r; i <= r; i++) {
      const yi = y + i;
      const so = (yi < 0 ? 0 : yi > last ? last : yi) * w;
      const kv = k[i + r] as number;
      for (let x = 0; x < w; x++) dst[o + x] = (dst[o + x] as number) + kv * (src[so + x] as number);
    }
  }
}

/** Gaussian blur, edges replicated. Small sigmas use the exact kernel, larger ones three box passes (O(n)). Returns a new plane. */
export function gaussian(src: Plane, w: number, h: number, sigma: number): Plane {
  const a = new Float32Array(src.length);
  if (sigma <= 0.01) {
    a.set(src);
    return a;
  }
  const b = new Float32Array(src.length);
  if (sigma < 2.5) {
    const k = kernel1d(sigma);
    convRows(src, a, w, h, k);
    convCols(a, b, w, h, k);
    return b;
  }
  const acc = new Float64Array(w);
  let cur = src;
  for (const r of boxRadii(sigma)) {
    boxRows(cur, a, w, h, r);
    boxCols(a, b, w, h, r, acc);
    cur = b;
  }
  return b;
}

/** 1-D gaussian along a short array (edges replicated). */
export function gaussian1d(src: Float32Array, sigma: number): Float32Array {
  const k = kernel1d(sigma);
  const r = (k.length - 1) / 2;
  const n = src.length;
  const out = new Float32Array(n);
  for (let x = 0; x < n; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) {
      const xi = x + i;
      s += (k[i + r] as number) * (src[xi < 0 ? 0 : xi >= n ? n - 1 : xi] as number);
    }
    out[x] = s;
  }
  return out;
}

// ------------------------------------------------------------------ morphology (cross structuring element, as scipy's default)

/** One 4-neighbour dilation step; outside the image counts as 0. */
export function dilate(m: Uint8Array, w: number, h: number, iterations = 1): Uint8Array {
  let cur = m;
  for (let it = 0; it < iterations; it++) {
    const out = new Uint8Array(cur.length);
    for (let y = 0; y < h; y++) {
      const o = y * w;
      for (let x = 0; x < w; x++) {
        const i = o + x;
        out[i] =
          cur[i] || (x > 0 && cur[i - 1]) || (x < w - 1 && cur[i + 1]) || (y > 0 && cur[i - w]) || (y < h - 1 && cur[i + w]) ? 1 : 0;
      }
    }
    cur = out;
  }
  return cur;
}

/** One 4-neighbour erosion step; outside the image counts as 0 (scipy border_value=0), so edge pixels erode. */
export function erode(m: Uint8Array, w: number, h: number, iterations = 1): Uint8Array {
  let cur = m;
  for (let it = 0; it < iterations; it++) {
    const out = new Uint8Array(cur.length);
    for (let y = 0; y < h; y++) {
      const o = y * w;
      for (let x = 0; x < w; x++) {
        const i = o + x;
        out[i] = cur[i] && x > 0 && cur[i - 1] && x < w - 1 && cur[i + 1] && y > 0 && cur[i - w] && y < h - 1 && cur[i + w] ? 1 : 0;
      }
    }
    cur = out;
  }
  return cur;
}

/** 3x3 minimum filter, edges replicated. */
export function minFilter3(src: Plane, w: number, h: number): Plane {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    const o = y * w;
    for (let x = 0; x < w; x++) {
      const a = src[o + (x > 0 ? x - 1 : 0)] as number;
      const b = src[o + x] as number;
      const c = src[o + (x < w - 1 ? x + 1 : x)] as number;
      tmp[o + x] = Math.min(a, b, c);
    }
  }
  for (let y = 0; y < h; y++) {
    const o = y * w;
    const ou = (y > 0 ? y - 1 : 0) * w;
    const od = (y < h - 1 ? y + 1 : y) * w;
    for (let x = 0; x < w; x++) out[o + x] = Math.min(tmp[ou + x] as number, tmp[o + x] as number, tmp[od + x] as number);
  }
  return out;
}

// ------------------------------------------------------------------ connected components (4-connectivity, as scipy.ndimage.label)

export interface Labels {
  /** 0 = background, 1..n = components. */
  lab: Int32Array;
  n: number;
  /** index 1..n */
  size: Int32Array;
  x0: Int32Array;
  y0: Int32Array;
  /** exclusive */
  x1: Int32Array;
  y1: Int32Array;
}

export function label(mask: Uint8Array, w: number, h: number): Labels {
  const lab = new Int32Array(mask.length);
  const parent: number[] = [0];
  const find = (a: number) => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a] as number] as number;
      a = parent[a] as number;
    }
    return a;
  };
  let next = 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      const l = x > 0 ? (lab[i - 1] as number) : 0;
      const u = y > 0 ? (lab[i - w] as number) : 0;
      if (l && u) {
        const a = find(l);
        const b = find(u);
        lab[i] = Math.min(a, b);
        if (a !== b) parent[Math.max(a, b)] = Math.min(a, b);
      } else if (l || u) {
        lab[i] = l || u;
      } else {
        parent.push(next);
        lab[i] = next++;
      }
    }
  }
  // compact the roots to 1..n
  const remap = new Int32Array(next);
  let n = 0;
  for (let i = 1; i < next; i++) {
    if (find(i) === i) remap[i] = ++n;
  }
  for (let i = 1; i < next; i++) remap[i] = remap[find(i)] as number;
  const size = new Int32Array(n + 1);
  const x0 = new Int32Array(n + 1).fill(w);
  const y0 = new Int32Array(n + 1).fill(h);
  const x1 = new Int32Array(n + 1);
  const y1 = new Int32Array(n + 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const v = lab[i] as number;
      if (!v) continue;
      const l = remap[v] as number;
      lab[i] = l;
      size[l] = (size[l] as number) + 1;
      if (x < (x0[l] as number)) x0[l] = x;
      if (y < (y0[l] as number)) y0[l] = y;
      if (x + 1 > (x1[l] as number)) x1[l] = x + 1;
      if (y + 1 > (y1[l] as number)) y1[l] = y + 1;
    }
  }
  return { lab, n, size, x0, y0, x1, y1 };
}

// ------------------------------------------------------------------ resize (PIL-style separable filters)

export type Resample = 'lanczos' | 'bilinear';

function lanczos(x: number): number {
  if (x <= -3 || x >= 3) return 0;
  if (x === 0) return 1;
  const px = Math.PI * x;
  return (3 * Math.sin(px) * Math.sin(px / 3)) / (px * px);
}
function triangle(x: number): number {
  return x < 0 ? (x > -1 ? 1 + x : 0) : x < 1 ? 1 - x : 0;
}

interface Coeffs {
  start: Int32Array;
  count: Int32Array;
  k: Float32Array;
  stride: number;
}

function coeffs(inSize: number, outSize: number, kind: Resample): Coeffs {
  const scale = inSize / outSize;
  const fscale = Math.max(scale, 1);
  const support = (kind === 'lanczos' ? 3 : 1) * fscale;
  const fn = kind === 'lanczos' ? lanczos : triangle;
  const stride = Math.ceil(support) * 2 + 1;
  const start = new Int32Array(outSize);
  const count = new Int32Array(outSize);
  const k = new Float32Array(outSize * stride);
  for (let xx = 0; xx < outSize; xx++) {
    const center = (xx + 0.5) * scale;
    let xmin = Math.floor(center - support + 0.5);
    if (xmin < 0) xmin = 0;
    let xmax = Math.floor(center + support + 0.5);
    if (xmax > inSize) xmax = inSize;
    let sum = 0;
    const n = xmax - xmin;
    for (let x = 0; x < n; x++) {
      const v = fn((x + xmin - center + 0.5) / fscale);
      k[xx * stride + x] = v;
      sum += v;
    }
    if (sum !== 0) for (let x = 0; x < n; x++) k[xx * stride + x] = (k[xx * stride + x] as number) / sum;
    start[xx] = xmin;
    count[xx] = n;
  }
  return { start, count, k, stride };
}

/** Resize one float plane (PIL order: horizontal first, then vertical). No clipping or rounding. */
export function resizePlane(src: Plane, sw: number, sh: number, dw: number, dh: number, kind: Resample = 'lanczos'): Plane {
  if (sw === dw && sh === dh) return src.slice();
  let cur = src;
  let cw = sw;
  if (dw !== sw) {
    const c = coeffs(sw, dw, kind);
    const out = new Float32Array(dw * sh);
    for (let y = 0; y < sh; y++) {
      const so = y * sw;
      const oo = y * dw;
      for (let x = 0; x < dw; x++) {
        const st = c.start[x] as number;
        const n = c.count[x] as number;
        const ko = x * c.stride;
        let s = 0;
        for (let i = 0; i < n; i++) s += (c.k[ko + i] as number) * (cur[so + st + i] as number);
        out[oo + x] = s;
      }
    }
    cur = out;
    cw = dw;
  }
  if (dh !== sh) {
    const c = coeffs(sh, dh, kind);
    const out = new Float32Array(cw * dh);
    for (let y = 0; y < dh; y++) {
      const st = c.start[y] as number;
      const n = c.count[y] as number;
      const ko = y * c.stride;
      const oo = y * cw;
      for (let i = 0; i < n; i++) {
        const kv = c.k[ko + i] as number;
        const so = (st + i) * cw;
        for (let x = 0; x < cw; x++) out[oo + x] = (out[oo + x] as number) + kv * (cur[so + x] as number);
      }
    }
    cur = out;
  }
  return cur;
}
