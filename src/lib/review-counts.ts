/**
 * Review counts: how many Google reviews and Justdial ratings the site shows. The shop types them in the
 * admin (More > Review counts; shop_settings columns, migration 20261223000100). While nothing is saved,
 * or it cannot be read (no column, no Supabase), the numbers in src/content/reviews.ts are shown.
 * Star ratings and review texts always come from that file. Pure: used by public pages and the admin.
 * Public pages: reviewsFrom(settings), or getReviews() (lib/data) where there are no settings at hand.
 */
import { googleRating, justdial, ratingLineOf } from '../content/reviews';
import type { ShopSettings } from './data/types';

export type ReviewCountFields = Pick<ShopSettings, 'google_review_count' | 'google_review_count_date' | 'justdial_rating_count' | 'justdial_rating_count_date'>;

export const NO_SAVED_COUNTS: ReviewCountFields = { google_review_count: null, google_review_count_date: null, justdial_rating_count: null, justdial_rating_count_date: null };

/** The same upper limit as the database checks. */
export const MAX_REVIEW_COUNT = 100_000;

export const isReviewCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_REVIEW_COUNT;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2026-12-23" -> "December 2026" (no time zones involved), or null. */
function monthOf(day: unknown): string | null {
  const m = typeof day === 'string' ? /^(\d{4})-(\d{2})-\d{2}/.exec(day) : null;
  const name = m ? MONTHS[Number(m[2]) - 1] : undefined;
  return name ? `${name} ${m![1]}` : null;
}

function withSaved<T extends { count: number; asOf: string }>(base: T, count: unknown, day: unknown) {
  return isReviewCount(count) ? { ...base, count, asOf: monthOf(day) ?? base.asOf } : { ...base, count: base.count as number, asOf: base.asOf as string };
}

/** googleRating, justdial and ratingLine as in content/reviews.ts, with the shop's saved counts and months. */
export function reviewsFrom(saved: Partial<ReviewCountFields>) {
  const g = withSaved(googleRating, saved.google_review_count, saved.google_review_count_date);
  const j = withSaved(justdial, saved.justdial_rating_count, saved.justdial_rating_count_date);
  return { googleRating: g, justdial: j, ratingLine: ratingLineOf(g, j) };
}
