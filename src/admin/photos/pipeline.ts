/**
 * The one entry point the product editor uses for a photo. For now a stub over process.ts: decode
 * (HEIC too), fit the whole photo on a white square, make the 1200 and 400 files (WebP, else JPEG).
 * No background removal yet: `cleaned` is always false. The image thread delivers ./uniform.ts with
 * the same signature; then this file becomes `export * from './uniform'`.
 */
import { decodeFile, emptyTrace, encodePhoto, makeWorking, newCanvas, releaseCanvas } from './process';

export interface ProcessResult {
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
  cleaned: boolean;
  ext: 'webp' | 'jpg';
}

export type ProcessStage = 'decode' | 'model' | 'cutout' | 'compose' | 'encode';

export async function processProductPhoto(
  file: File | Blob,
  opts: { removeBackground?: boolean; onProgress?(stage: ProcessStage, pct: number): void } = {},
): Promise<ProcessResult> {
  const progress = opts.onProgress ?? (() => {});
  const trace = emptyTrace();
  progress('decode', 0);
  const dec = await decodeFile(file, {}, trace);
  let working: HTMLCanvasElement | null = null;
  let square: HTMLCanvasElement | null = null;
  try {
    working = makeWorking(dec, trace);
    progress('decode', 100);
    progress('compose', 0);
    // Fit the whole part on a square instead of cutting its edges off.
    const side = Math.max(working.width, working.height);
    square = newCanvas(side, side);
    const ctx = square.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, side, side);
    ctx.drawImage(working, Math.round((side - working.width) / 2), Math.round((side - working.height) / 2));
    progress('compose', 100);
    progress('encode', 0);
    const out = await encodePhoto(square, { zoom: 1, cx: 0.5, cy: 0.5 }, {}, trace);
    progress('encode', 100);
    return { full: out.full, thumb: out.thumb, width: out.width, height: out.height, cleaned: false, ext: out.ext };
  } finally {
    dec.close();
    releaseCanvas(working);
    releaseCanvas(square);
  }
}
