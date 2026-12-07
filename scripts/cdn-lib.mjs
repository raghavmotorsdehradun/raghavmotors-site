// Fixed site images on the CDN (R2 bucket rm-photos behind PUBLIC_IMG_BASE, e.g. https://img.raghavmotors.in).
// Shared by astro.config.mjs (builds the URL map the site reads) and scripts/cdn-upload.mjs (uploads).
// Rules and steps: docs/cdn.md.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** Folders under public/ whose files go to the CDN. catalogue-img names are already content-hashed. */
export const CDN_FOLDERS = ['catalogue-img', 'brands', 'makes', 'cat-art', 'photos', 'articles/img', 'instagram'];
/** The logo is a content-hashed /_astro file already; favicons and og-default.png stay on the site (link previews, browsers). */
export const CDN_FILES = [];
/** Record of what is in R2: { "/brands/bosch.webp": "<10-hex sha256>" }. Written only by cdn-upload.mjs. */
export const UPLOADED_FILE = 'src/lib/cdn/uploaded.json';
const IMG_EXT = /\.(webp|png|jpe?g|svg|avif|gif)$/i;

export const hashOf = (file) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 10);

/** R2 key for a site path. Fixed images get the hash in the name; catalogue-img names are already hashed. */
export function cdnKey(path, hash) {
  const p = path.replace(/^\//, '');
  return p.startsWith('catalogue-img/') ? p : p.replace(/(\.[a-z0-9]+)$/i, `.${hash}$1`);
}

/** Every CDN image under public/, as site paths ("/brands/bosch.webp") mapped to their files. */
export function listImages(root = process.cwd()) {
  const pub = join(root, 'public');
  const out = new Map();
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const f = join(dir, name);
      if (statSync(f).isDirectory()) walk(f);
      else if (IMG_EXT.test(name)) out.set('/' + relative(pub, f).split(sep).join('/'), f);
    }
  };
  for (const d of CDN_FOLDERS) walk(join(pub, d));
  for (const f of CDN_FILES) if (existsSync(join(pub, f))) out.set('/' + f, join(pub, f));
  return out;
}

export function readUploaded(root = process.cwd()) {
  const f = join(root, UPLOADED_FILE);
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
}

/**
 * The map the site reads (src/lib/img.ts): only files whose bytes match what was uploaded go to the CDN,
 * so a new or changed image keeps loading from the Worker until the next upload. Never a broken image.
 * { f: { "/brands/bosch.webp": "<hash>" }, c: true | ["/catalogue-img/x-400.webp", ...] (catalogue photos still local) }
 */
export function buildCdnMap(root = process.cwd()) {
  const up = readUploaded(root);
  const f = {};
  const catLocal = [];
  let catUp = 0;
  for (const [path, file] of listImages(root)) {
    const want = up[path];
    const ok = want !== undefined && want === hashOf(file);
    if (path.startsWith('/catalogue-img/')) {
      if (ok) catUp++;
      else catLocal.push(path);
    } else if (ok) f[path] = want;
  }
  // No catalogue photo uploaded at all: say so with false rather than list thousands of paths.
  return { f, c: catUp === 0 ? false : catLocal.length === 0 ? true : catLocal };
}
