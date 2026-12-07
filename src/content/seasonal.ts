/**
 * One quiet seasonal line in the home hero (go-to-market plan, 7 Dec 2026). The go-to-market thread
 * writes the copy; the UI shows the entry whose months include the current month in India time,
 * and shows NOTHING when no entry matches. Pages are edge cached, so the line changes when the
 * cache refreshes, which is fine for a monthly line.
 * Rules: plain, specific, no prices, no invented facts, never say where parts come from.
 */
export interface SeasonalLine {
  id: string;
  /** months it shows in, 1 = January ... 12 = December (India time) */
  months: number[];
  text: string;
  /** optional internal link, e.g. /category/batteries */
  href?: string;
  linkText?: string;
}

export const seasonal: SeasonalLine[] = [
  // PLACEHOLDER copy until the go-to-market thread fills it in.
  {
    id: 'winter-battery',
    months: [12, 1, 2],
    text: 'Cold mornings are hard on batteries.',
    href: '/category/batteries',
    linkText: 'Check batteries',
  },
];

/** The line for a date's month in India time, or null. */
export function seasonalFor(date: Date = new Date()): SeasonalLine | null {
  const month = Number(new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', month: 'numeric' }).format(date));
  return seasonal.find((s) => s.months.includes(month)) ?? null;
}
