/**
 * ALL photo storage I/O of the admin lives in this file (Supabase Storage today; a later change can
 * swap it for Cloudflare R2 without touching anything else). Site paths look like
 * "/img/product-images/shop/<productId>/<uuid>-1200.webp"; the bucket path is what follows the bucket name.
 */
import { AppError, run, toAppError } from '../data/errors';
import { getClient } from '../store/client';

export const BUCKET = 'product-images';
export const sitePath = (path: string) => `/img/${BUCKET}/${path}`;
export const bucketPath = (site: string) => site.replace(new RegExp(`^/img/${BUCKET}/`), '');

export async function put(path: string, blob: Blob, contentType: string): Promise<void> {
  const sb = await getClient();
  const res = await sb.storage.from(BUCKET).upload(path, blob, { contentType, upsert: false, cacheControl: '31536000' });
  if (res.error) throw toAppError(res.error);
}

export async function remove(paths: string[]): Promise<void> {
  if (!paths.length) return;
  const sb = await getClient();
  try {
    await run(() => sb.storage.from(BUCKET).remove(paths) as unknown as PromiseLike<{ data: unknown; error: unknown }>);
  } catch (e) {
    if (e instanceof AppError && e.kind === 'network') throw e;
    /* best effort: an orphaned file is harmless and the weekly job tidies up */
  }
}
