/**
 * Google rating and review excerpts. REAL, read from the shop's Google profile by the project
 * lead or pasted by the owner. Rules: never invent or rewrite a review; keep reviewers' wording
 * and spelling exactly (a fragment is fine, a paraphrase is not); list 5-star reviews only,
 * because each card shows 5 stars; NO aggregateRating in JSON-LD (self-serving review markup
 * is against Google's rules). Shown on the home page by components/home/GoogleReviews.astro.
 * To update: change rating/count/asOf, or add a { name, quote } entry. Nothing else needs editing.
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
  /** Verbatim text (whole review or an exact fragment). */
  quote: string;
  /** Where the review was posted. Default 'google'. Justdial cards are labelled as Justdial. */
  source?: 'google' | 'justdial';
}

/** 5-star Google reviews, all shown in the scrolling row. */
export const reviewExcerpts: readonly ReviewExcerpt[] = [
  { name: 'Rishu Kanojia', quote: 'they installed the battery at my doorstep the service was quick and fast' },
  { name: 'Vinay Kumar', quote: 'they not only help me to diagnose and fixed it quickly' },
  { name: 'Usman ali', quote: 'Good shop for any car parts' },
  { name: 'Brands Everything', quote: 'genuine parts, accessories, and reliable car repair work' },
];

export const ratingLine = `${googleRating.rating} on Google from ${googleRating.count} reviews`;
