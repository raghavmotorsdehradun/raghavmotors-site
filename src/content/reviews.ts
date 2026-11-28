/**
 * Google rating and review excerpts. REAL, read from the shop's Google profile by the project
 * lead. Rules: never invent or rewrite a review; keep reviewers' wording and spelling exactly;
 * excerpts are faithful fragments under 15 words; no per-review star graphics; NO
 * aggregateRating in JSON-LD (self-serving review markup is against Google's rules).
 * To update: change rating/count/asOf here. Nothing else needs editing.
 */
export const googleRating = {
  rating: '4.9',
  count: 453,
  asOf: 'November 2026',
  url: 'https://share.google/Of6qn0ZFUJcKalFS8',
  linkText: 'Read all reviews on Google',
} as const;

export interface ReviewExcerpt {
  /** Reviewer's name exactly as shown on Google. */
  name: string;
  /** Verbatim fragment, under 15 words. Shown with an ellipsis-free quote. */
  quote: string;
}

/** 5-star Google reviews (fragments). At most four are shown. */
export const reviewExcerpts: readonly ReviewExcerpt[] = [
  { name: 'Rishu Kanojia', quote: 'they installed the battery at my doorstep the service was quick and fast' },
  { name: 'Vinay Kumar', quote: 'they not only help me to diagnose and fixed it quickly' },
  { name: 'Usman ali', quote: 'Good shop for any car parts' },
  { name: 'Brands Everything', quote: 'genuine parts, accessories, and reliable car repair work' },
];

export const ratingLine = `${googleRating.rating} on Google from ${googleRating.count} reviews`;
