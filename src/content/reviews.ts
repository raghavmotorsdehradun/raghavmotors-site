/**
 * Google rating and review excerpts. REAL, read from the shop's Google profile by the project
 * lead or pasted by the owner. Rules: never invent or rewrite a review; keep reviewers' wording
 * and spelling exactly (a fragment is fine, a paraphrase is not); list 5-star reviews only,
 * because each card shows 5 stars; NO aggregateRating in JSON-LD (self-serving review markup
 * is against Google's rules). Emojis are left out of the quotes on the owner's request (29 Nov 2026);
 * that is the only change allowed to a review's text. Shown on the home page by components/home/GoogleReviews.astro.
 * To update: change rating/count/asOf, or add a { name, quote } entry. Nothing else needs editing.
 */
export const googleRating = {
  rating: '4.9',
  count: 453,
  asOf: 'November 2026',
  url: 'https://share.google/Of6qn0ZFUJcKalFS8',
  linkText: 'Read all reviews on Google',
} as const;

/** The shop's Justdial profile (owner, 1 Dec 2026). Link only: no Justdial rating is shown. */
export const justdial = {
  url: 'https://www.justdial.com/Dehradun/Raghav-Motors-Near-Madhuban-Hotel-And-Vishal-Mega-Mart-Dilaram-Bazar/9999PX135-X135-141121133343-L6R4_BZDET',
  label: 'Justdial',
  linkText: 'Read reviews on Justdial',
} as const;

export interface ReviewExcerpt {
  /** Reviewer's name exactly as shown on Google. */
  name: string;
  /** Verbatim text (whole review or an exact fragment). Line breaks (\n) are kept as written. */
  quote: string;
  /** When it was posted: month and year worked out from Google's "4 months ago" on 29 Nov 2026
   *  (a year alone for older ones), so the card never shows a stale "a week ago". */
  when?: string;
  /** Google shows the reviewer as a Local Guide. */
  localGuide?: boolean;
  /** Where the review was posted. Default 'google'. Justdial cards are labelled as Justdial. */
  source?: 'google' | 'justdial';
}

/**
 * 5-star Google reviews, all shown in the scrolling row, in this order. Picked by Claude on
 * 29 Nov 2026 from the full list the owner pasted. Left out on purpose: reviews calling the shop
 * a Hyundai genuine-parts source or an authorised dealer, ones comparing with "other dealers",
 * ones saying the shop arranges/gets parts in, ones with facts we can't confirm ("more than 30
 * years"), and the many one-line "best prices all over Dehradun" reviews.
 */
export const reviewExcerpts: readonly ReviewExcerpt[] = [
  { name: "Pragati arbps", when: 'Jul 2026', quote: "My car broke down unexpectedly at night. I found their number on Google, and they arrived very quickly. Their 24-hour service is excellent, and I'm very satisfied with their fast and reliable assistance. Highly recommended!" },
  { name: "balam rawat", when: 'Nov 2026', quote: "My car was stuck near mussoorie and they provided me parts at my location within minutes from their location good and genuine service by Raghav Motors" },
  { name: "Md Anwar", when: 'May 2026', quote: "Had a car battery jump start service from them at night and I was satisfied by their service they came in few from the call" },
  { name: "Abhijeet Mishra", when: 'Jun 2026', quote: "Excellent service from Raghav Motors, Dehradun! My car battery stopped working during heavy rain, and the team provided quick and professional assistance. They replaced the battery promptly despite the bad weather and ensured everything was working perfectly before I left. Their dedication, customer-friendly attitude, and timely support during such a difficult situation were truly commendable. Highly recommended for reliable automotive service. Thank you, Raghav Motors!" },
  { name: "Sanyam Grover", when: 'Apr 2026', quote: "Raghav motors is one the best automobile shops in Dehradun, they provide parts which are not easily available at service stations and at very affordable prices, they have helped me 2-3 times in very isolated locations with service and technicians as well.", localGuide: true },
  { name: "Priya Mehta", when: 'Dec 2025', quote: "They helped me late night with battery issues with my Fortuner\nThey are helpfull and cooperative\nReally appreciate" },
  { name: "Rishu Kanojia", when: 'Nov 2026', quote: "I bought a car battery from Raghav Motors they installed the battery at my doorstep the service was quick and fast the prices were very less than the market rates and the owner was also professional and nice keep up the good work and service" },
  { name: "Himankur Arora", when: 'Sep 2026', quote: "I was stuck with my car and Raghav Motors Came in minutes within a single call , overall the best service i have ever seen till date" },
  { name: "basant singh", when: 'Nov 2026', quote: "My cars battery got down and I am really thankful to you guys for coming in emergency and help me with my car thankyou so much", localGuide: true },
  { name: "Vinay Kumar", when: 'Nov 2026', quote: "Great experience at Raghav Motors, my car met with an electrical issue, they not only help me to diagnose and fixed it quickly also guided me near by hotel for best stay, They charged fairly well." },
  { name: "EVEREST INSULATIONS", when: 'Oct 2026', quote: "They sent me parts at my location within few minutes for call for My Fortuner ,Had a great service From Raghav Motors And genuine pricing also" },
  { name: "Pranjal Singh", when: 'Jun 2026', quote: "Top-notch service!\nHands down the best place in town for car parts. Fast service, great inventory, and a super friendly team. They helped me find the exact part I needed in under five minutes. Support local and check them out!" },
  { name: "HARSH", when: 'Jul 2026', quote: "Had a great experience with Raghav motors as When my car company itself denied for the parts I require Raghav motors delivered it within a couple of minutes should be trusted as they provide branded products really appreciable." },
  { name: "thAkur ManisH", when: 'May 2026', quote: "Very helpful and knowledgeable people helped me at night when no one was there with genuine parts at reasonable prices" },
  { name: "Shaukin Ansari", when: 'Jul 2026', quote: "Had a very nice experience with Raghav Motors ,Got my car serviced and clutch plate change from them My car is very smooth now and is giving great performance,Thanks to Raghav Motors\nBest service in Dehradun" },
  { name: "Nupur Bangari", when: 'Jul 2026', quote: "you’re looking for a solid shop , this is it. Pranav is awesome to deal with and always goes out of his way to make sure you’re taken care of. The shop is clean, the staff is super friendly, and they actually get the job done right the first time. Hands down the best experience I’ve had getting my car fixed." },
  { name: "Ved Yadav", when: 'Aug 2026', quote: "Excellent team of people. I was fully satisfied with their work and recommend others also for their services. Thanks to Raghav Motors. Keep up the good job.", localGuide: true },
  { name: "vaibhav panwar", when: '2024', quote: "I had LED lights installed on my car by Raghav Motors and I'm extremely satisfied. . The lights look great and really enhance night visibility . Highly recommend Raghav Motors for quality service and top-notch products!" },
  { name: "Anubhav Chhabra", when: '2025', quote: "Wonderful experience. You can get every small spare part of most of the car brands. Very good service. Owner is very helpful." },
];

export const ratingLine = `${googleRating.rating} on Google from ${googleRating.count} reviews`;
