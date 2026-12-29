/**
 * Car maker logos in their own colours for Shop by car (garv, 27 Dec 2026; replaced the chrome badges).
 *   node scripts/make-logos.mjs <source folder> [slug]     (one maker only, if given)
 * writes public/makes/<slug>-c.webp (tiles), -c-sm.webp (small rows) and -c-xl.webp (maker pages), all
 * transparent, and prints the FILES table for src/content/make-logos.ts. Nothing here runs in the build.
 *
 * Source folder: si/<name>.svg from simple-icons@13 (the maker's mark as one path, filled here with the
 * maker's own colour) and orig/<name>.png from github.com/filippofilip95/car-logos-dataset v2.9.0
 * (full-colour artwork). `emblem` keeps only the part above the first empty row: the tile prints the name.
 *
 * Then depth (garv, same day: "3D-fied, the shadows, a premium feeling, not 2D", as the chrome badges had):
 * a rounded bevel lit from the top left on every edge, inner colour edges included, a gloss over the top half,
 * a thickness under the mark and a soft shadow. All baked into the file, so the browser does no filter work.
 * `real` marks artwork that is already a 3D badge: it gets the thickness and shadow only.
 *
 * `silver` is a grey emblem on a plain coloured ground, in a picture sent by the shop (scripts/logo-src/): [left, top,
 * width, height] is the emblem with some ground around it. The ground is taken out by its colour and the emblem
 * kept in pure greys. Its files end in the maker's entry in LOOK in make-logos.ts, not -c.
 */
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const src = process.argv[2];
if (!src) { console.error('usage: node scripts/make-logos.mjs <source folder>'); process.exit(1); }
const si = (name, color) => ({ svg: `si/${name}.svg`, color });
const png = (name, emblem = false, real = false) => ({ png: `orig/${name}.png`, emblem, real });
const silver = (file, box, end) => ({ file: `scripts/logo-src/${file}`, box, end, real: true });
const LOGOS = {
  audi: si('audi', '#000000'), bmw: png('bmw'), byd: png('byd'), chevrolet: png('chevrolet', true, true),
  citroen: si('citroen', '#DA291C'), daewoo: png('daewoo', false, true), datsun: png('datsun', false, true), fiat: png('fiat'),
  force: png('force-motors', true), ford: png('ford'), 'hindustan-motors': png('hindustan-motors', true),
  honda: si('honda', '#E40521'), hyundai: si('hyundai', '#002C5E'), isuzu: png('isuzu'), jeep: png('jeep'),
  kia: si('kia', '#05141F'), mahindra: png('mahindra', true), 'maruti-suzuki': silver('maruti-suzuki.jpg', [180, 143, 200, 204], 'c2'), // garv, 30 Dec 2026
  'mercedes-benz': png('mercedes-benz', true, true), mg: png('mg', false, true), mitsubishi: si('mitsubishi', '#E60012'),
  nissan: si('nissan', '#C3002F'), opel: si('opel', '#000000'), premier: png('premier'),
  renault: si('renault', '#000000'), skoda: si('skoda', '#0E3A2F'), tata: si('tata', '#486AAE'),
  toyota: si('toyota', '#EB0A1E'), volkswagen: si('volkswagen', '#151F5D'),
};
const SIZES = [['', 360, 168], ['-sm', 260, 72], ['-xl', 520, 280]];

/** Trim to the ink; with `emblem`, cut at the first fully transparent row under the mark. */
async function mark(def) {
  let input = def.svg
    ? await sharp(Buffer.from(readFileSync(join(src, def.svg), 'utf8').replace('<svg', `<svg fill="${def.color}"`)), { density: 3000 }).png().toBuffer()
    : await sharp(join(src, def.png)).ensureAlpha().png().toBuffer();
  const trim = (b) => sharp(b).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 4 }).png().toBuffer();
  input = await trim(input);
  if (!def.emblem) return input;
  const { data, info } = await sharp(input).raw().toBuffer({ resolveWithObject: true });
  for (let y = 4; y < info.height; y++) {
    let ink = false;
    for (let x = 0; x < info.width && !ink; x++) ink = data[(y * info.width + x) * 4 + 3] > 12;
    if (!ink) return trim(await sharp(input).extract({ left: 0, top: 0, width: info.width, height: y }).png().toBuffer());
  }
  return input;
}

/** A grey emblem lifted off a coloured ground: how much of the ground's colour a pixel has says how much of it is ground. */
async function lift(file, [left, top, width, height]) {
  const k = 5, w = width * k, h = height * k; // worked large, so the edge comes out clean
  const { data } = await sharp(await sharp(file).extract({ left, top, width, height }).png().toBuffer())
    .resize(w, h, { kernel: 'cubic' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const N = w * h, tint = new Float64Array(N), lum = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const [r, g, b] = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
    tint[i] = b - (r + g) / 2; lum[i] = 0.3 * r + 0.59 * g + 0.11 * b;
  }
  // the ground changes slowly from left to right: read it off the first and last rows
  const at = (a, x) => { let t = 0; for (let y = 0; y < 4 * k; y++) t += a[y * w + x] + a[(h - 1 - y) * w + x]; return t / (8 * k); };
  const gt = Array.from({ length: w }, (_, x) => at(tint, x)), gl = Array.from({ length: w }, (_, x) => at(lum, x));
  const part = blur(tint.map((t, i) => clamp(1 - t / gt[i % w])), w, h, 2);
  const edge = blur(part, w, h, 5); // evens out the steps a small JPEG leaves along the outline
  const out = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) {
    const a = part[i], v = a > 0.05 ? clamp((lum[i] - (1 - a) * gl[i % w]) / a, 0, 255) : 0;
    out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = Math.round(v);
    out[i * 4 + 3] = Math.round(255 * smooth(0.46, 0.64, edge[i]));
  }
  return sharp(await sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer())
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 4 }).png().toBuffer();
}

/** Exact Euclidean distance from each pixel to the nearest `edge` pixel (Felzenszwalb and Huttenlocher). */
function distance(edge, w, h) {
  const INF = 1e12, f = new Float64Array(w * h), n = Math.max(w, h);
  for (let i = 0; i < f.length; i++) f[i] = edge[i] ? 0 : INF;
  const d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n);
  const line = (at, step, len) => {
    for (let q = 0; q < len; q++) g[q] = f[at + q * step];
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s;
      do { const p = v[k]; s = (g[q] + q * q - g[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k > -1);
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    for (let q = 0, j = 0; q < len; q++) { while (z[j + 1] < q) j++; d[q] = (q - v[j]) ** 2 + g[v[j]]; }
    for (let q = 0; q < len; q++) f[at + q * step] = d[q];
  };
  for (let x = 0; x < w; x++) line(x, w, h);
  for (let y = 0; y < h; y++) line(y * w, 1, w);
  return f.map(Math.sqrt);
}
/** Three box blurs, close to a Gaussian. */
function blur(src, w, h, r) {
  let a = Float64Array.from(src), b = new Float64Array(a.length);
  const pass = (from, to, len, lines, step, next) => {
    for (let l = 0; l < lines; l++) {
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += i >= 0 && i < len ? from[l * next + i * step] : 0;
      for (let i = 0; i < len; i++) {
        to[l * next + i * step] = sum / (2 * r + 1);
        sum += (i + r + 1 < len ? from[l * next + (i + r + 1) * step] : 0) - (i - r >= 0 ? from[l * next + (i - r) * step] : 0);
      }
    }
  };
  for (let k = 0; k < 3; k++) { pass(a, b, w, h, 1, w); pass(b, a, h, w, w, 1); }
  return a;
}
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Rough colour family, to find the edges inside a mark (Ford's script, BMW's quarters). */
function family(r, g, b) {
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
  if (hi - lo < 50) return hi > 190 ? 1 : 2;
  return r >= g && r >= b ? (g > 150 ? 3 : 4) : b >= g ? 5 : 6;
}

/** The mark with depth, on its own shadow. Works at about 1.6 times the largest file. */
async function raise(buf, real) {
  const art = await sharp(buf).resize({ width: 830, height: 440, fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: aw, height: ah } = art.info;
  const unit = Math.sqrt(aw * ah) / 100; // depth follows the size of the mark
  const thick = Math.round(unit * 1.9), pad = Math.round(unit * 6);
  const w = aw + pad * 2, h = ah + pad * 2 + Math.round(unit * 4), N = w * h;
  const px = new Float64Array(N * 3), al = new Float64Array(N), fam = new Uint8Array(N);
  for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) {
    const s = (y * aw + x) * 4, i = (y + pad) * w + x + pad;
    for (let c = 0; c < 3; c++) px[i * 3 + c] = art.data[s + c];
    al[i] = art.data[s + 3] / 255;
    fam[i] = al[i] > 0.5 ? family(art.data[s], art.data[s + 1], art.data[s + 2]) : 0;
  }
  const lit = new Float64Array(N).fill(1), spec = new Float64Array(N);
  if (!real) {
    // a wide bevel on the outline, a narrow one where two colours meet inside the mark
    const outline = new Uint8Array(N), inner = new Uint8Array(N);
    let many = false;
    for (let i = 0; i < N; i++) {
      outline[i] = fam[i] ? 0 : 1;
      inner[i] = outline[i] || fam[i] !== fam[i + 1] || fam[i] !== fam[i + w] ? 1 : 0;
      if (inner[i] && fam[i] && fam[i + 1] && fam[i + w]) many = true;
    }
    const bevel = (edge, R) => distance(edge, w, h).map((d) => R * Math.sqrt(1 - (1 - clamp(d / R)) ** 2));
    const raw = bevel(outline, unit * 4.6);
    if (many) { const n = bevel(inner, unit * 1.5); for (let i = 0; i < N; i++) raw[i] += n[i]; }
    const hgt = blur(raw, w, h, Math.max(1, Math.round(unit * 0.5)));
    const L = [-0.42, -0.68, 0.6], H = [-0.235, -0.38, 0.894]; // light, and halfway to the eye
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!al[i]) continue;
      const gx = (hgt[i - 1] - hgt[i + 1]) * 0.62, gy = (hgt[i - w] - hgt[i + w]) * 0.62, m = 1 / Math.hypot(gx, gy, 1);
      lit[i] = Math.max(0, (gx * L[0] + gy * L[1] + L[2]) * m) / L[2];
      spec[i] = Math.max(0, (gx * H[0] + gy * H[1] + H[2]) * m) ** 26 - 0.055;
    }
  }
  // thickness: the mark repeated downwards, darker; then two shadows, a tight one and a wide one
  const side = new Float64Array(N), from = new Int32Array(N).fill(-1);
  for (let i = 0; i < N; i++) for (let k = 0; k <= thick; k++) { const j = i - k * w; if (j >= 0 && al[j] > side[i]) { side[i] = al[j]; from[i] = j; } }
  const near = blur(side, w, h, Math.round(unit * 0.8)), far = blur(side, w, h, Math.round(unit * 1.5));
  const out = Buffer.alloc(N * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, up = (o) => i - Math.round(o * unit) * w;
    const sh = clamp(0.26 * (near[up(1)] ?? 0) + 0.3 * (far[up(2.6)] ?? 0));
    let a = sh, rgb = [22, 20, 16];
    const over = (col, ca) => { const na = ca + a * (1 - ca); if (na > 0) rgb = rgb.map((v, c) => (col[c] * ca + v * a * (1 - ca)) / na); a = na; };
    if (side[i] > 0) { const j = from[i]; over([0, 1, 2].map((c) => px[j * 3 + c] * 0.42 + 6), side[i]); }
    if (al[i] > 0) {
      const gloss = real ? 0 : 0.07 * (1 - smooth(0.3, 0.62, (y - pad) / ah + 0.05 * Math.sin(((x - pad) / aw) * Math.PI)));
      const body = real ? 1 : 1.06 - 0.2 * ((y - pad) / ah);
      const l = lit[i];
      over([0, 1, 2].map((c) => {
        let v = px[i * 3 + c];
        if (!real) v = v * 0.93 + 16; // black needs something to shade
        v *= body * (l < 1 ? 0.3 + 0.7 * l : 1 + (l - 1) * 0.5); // the lit side is a brighter red, not a pink one
        const shine = clamp(gloss + (l > 1 ? (l - 1) ** 2 * 1.05 : 0) + (l > 1.03 ? Math.max(0, spec[i]) * 0.16 : 0));
        return clamp(v + (255 - v) * shine, 0, 255);
      }), al[i]);
    }
    for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(rgb[c]);
    out[i * 4 + 3] = Math.round(a * 255);
  }
  const b = await sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
  // even margins left and right keep the mark centred; the faint end of the shadow is cut
  const cut = Math.round(unit * 1.8);
  return sharp(b).extract({ left: cut, top: Math.round(unit * 5), width: w - cut * 2, height: h - Math.round(unit * 5) }).png().toBuffer();
}

const only = process.argv[3];
for (const [slug, def] of Object.entries(LOGOS)) {
  if (only && slug !== only) continue;
  const m = await raise(def.box ? await lift(def.file, def.box) : await mark(def), def.real);
  const dims = [];
  for (const [suffix, width, height] of SIZES) {
    const o = await sharp(m).resize({ width, height, fit: 'inside' }).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(`public/makes/${slug}-${def.end ?? 'c'}${suffix}.webp`);
    if (suffix !== '-sm') dims.push(o.width, o.height);
  }
  console.log(`  '${slug}': [${dims.join(', ')}],`);
}
