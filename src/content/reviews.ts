/**
 * Google rating and review excerpts. REAL, read from the shop's Google profile by the project
 * lead or pasted by the owner. Rules: never invent or rewrite a review; keep reviewers' wording
 * and spelling exactly (a fragment is fine, a paraphrase is not); list 5-star reviews only,
 * because each card shows 5 stars; NO aggregateRating in JSON-LD (self-serving review markup
 * is against Google's rules). Emojis are left out of the quotes on the owner's request (29 Nov 2026);
 * that is the only change allowed to a review's text. Shown on the home and contact pages by components/home/GoogleReviews.astro, mixed with Justdial.
 * To update a review count: the shop does it in the admin (More > Review counts); count and asOf here are
 * what the site shows until a number is saved (lib/review-counts.ts). Never read them straight in a page.
 * To update a star rating, or add a { name, quote } entry: edit this file. Nothing else needs editing.
 */
export const googleRating = {
  rating: '4.9',
  count: 470,
  asOf: 'December 2026',
  url: 'https://share.google/Of6qn0ZFUJcKalFS8',
  linkText: 'Read all reviews on Google',
} as const;

/** The shop's Justdial profile and rating (5.0 from 756 ratings, given by the shop on 23 Dec 2026). */
export const justdial = {
  rating: '5.0',
  count: 756,
  asOf: 'December 2026',
  url: 'https://www.justdial.com/Dehradun/Raghav-Motors-Near-Madhuban-Hotel-And-Vishal-Mega-Mart-Dilaram-Bazar/9999PX135-X135-141121133343-L6R4_BZDET',
  label: 'Justdial',
  linkText: 'Read reviews on Justdial',
} as const;

/**
 * "Write a review" links (2 Dec 2026). Google: the write-review form for the shop's Maps listing
 * (place ID ChIJd5OU3cEpCTkRxl1Q9HddMOU, worked out from the Maps link and checked in a browser:
 * it opens the star-rating box for RAGHAV MOTORS, 87 Rajpur Road). Justdial has no direct form,
 * so its link is the profile, where "Rate" is. Rules: ask everyone the same way; never offer
 * anything for a review, never ask only happy customers, never tell people what to write.
 * The printed QR card in the shop (project files, raghavmotors/review-card/) points to the same Google link.
 */
export const writeReview = {
  google: 'https://search.google.com/local/writereview?placeid=ChIJd5OU3cEpCTkRxl1Q9HddMOU',
  justdial: justdial.url,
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
  /** What the review is mostly about. Used only to order the scrolling row so that battery and
   *  breakdown/jump-start reviews are spread out instead of bunching together. */
  topic: ReviewTopic;
}

export type ReviewTopic = 'battery' | 'rescue' | 'service' | 'parts' | 'accessories' | 'staff' | 'delivery';

/**
 * 5-star Google reviews, all shown in the scrolling row (order set by mixedReviews below). Picked by Claude on
 * 29 Nov 2026 from the full list the owner pasted. Left out on purpose: reviews calling the shop
 * a Hyundai genuine-parts source or an authorised dealer, ones comparing with "other dealers",
 * ones saying the shop arranges/gets parts in, ones with facts we can't confirm ("more than 30
 * years"), and the many one-line "best prices all over Dehradun" reviews.
 */
export const reviewExcerpts: readonly ReviewExcerpt[] = [
  { topic: 'rescue', name: "Pragati arbps", when: 'Jul 2026', quote: "My car broke down unexpectedly at night. I found their number on Google, and they arrived very quickly. Their 24-hour service is excellent, and I'm very satisfied with their fast and reliable assistance. Highly recommended!" },
  { topic: 'delivery', name: "balam rawat", when: 'Nov 2026', quote: "My car was stuck near mussoorie and they provided me parts at my location within minutes from their location good and genuine service by Raghav Motors" },
  { topic: 'rescue', name: "Md Anwar", when: 'May 2026', quote: "Had a car battery jump start service from them at night and I was satisfied by their service they came in few from the call" },
  { topic: 'battery', name: "Abhijeet Mishra", when: 'Jun 2026', quote: "Excellent service from Raghav Motors, Dehradun! My car battery stopped working during heavy rain, and the team provided quick and professional assistance. They replaced the battery promptly despite the bad weather and ensured everything was working perfectly before I left. Their dedication, customer-friendly attitude, and timely support during such a difficult situation were truly commendable. Highly recommended for reliable automotive service. Thank you, Raghav Motors!" },
  { topic: 'rescue', name: "Sanyam Grover", when: 'Apr 2026', quote: "Raghav motors is one the best automobile shops in Dehradun, they provide parts which are not easily available at service stations and at very affordable prices, they have helped me 2-3 times in very isolated locations with service and technicians as well.", localGuide: true },
  { topic: 'battery', name: "Priya Mehta", when: 'Dec 2025', quote: "They helped me late night with battery issues with my Fortuner\nThey are helpfull and cooperative\nReally appreciate" },
  { topic: 'battery', name: "Rishu Kanojia", when: 'Nov 2026', quote: "I bought a car battery from Raghav Motors they installed the battery at my doorstep the service was quick and fast the prices were very less than the market rates and the owner was also professional and nice keep up the good work and service" },
  { topic: 'rescue', name: "Himankur Arora", when: 'Sep 2026', quote: "I was stuck with my car and Raghav Motors Came in minutes within a single call , overall the best service i have ever seen till date" },
  { topic: 'battery', name: "basant singh", when: 'Nov 2026', quote: "My cars battery got down and I am really thankful to you guys for coming in emergency and help me with my car thankyou so much", localGuide: true },
  { topic: 'service', name: "Vinay Kumar", when: 'Nov 2026', quote: "Great experience at Raghav Motors, my car met with an electrical issue, they not only help me to diagnose and fixed it quickly also guided me near by hotel for best stay, They charged fairly well." },
  { topic: 'delivery', name: "EVEREST INSULATIONS", when: 'Oct 2026', quote: "They sent me parts at my location within few minutes for call for My Fortuner ,Had a great service From Raghav Motors And genuine pricing also" },
  { topic: 'parts', name: "Pranjal Singh", when: 'Jun 2026', quote: "Top-notch service!\nHands down the best place in town for car parts. Fast service, great inventory, and a super friendly team. They helped me find the exact part I needed in under five minutes. Support local and check them out!" },
  { topic: 'delivery', name: "HARSH", when: 'Jul 2026', quote: "Had a great experience with Raghav motors as When my car company itself denied for the parts I require Raghav motors delivered it within a couple of minutes should be trusted as they provide branded products really appreciable." },
  { topic: 'rescue', name: "thAkur ManisH", when: 'May 2026', quote: "Very helpful and knowledgeable people helped me at night when no one was there with genuine parts at reasonable prices" },
  { topic: 'service', name: "Shaukin Ansari", when: 'Jul 2026', quote: "Had a very nice experience with Raghav Motors ,Got my car serviced and clutch plate change from them My car is very smooth now and is giving great performance,Thanks to Raghav Motors\nBest service in Dehradun" },
  { topic: 'staff', name: "Nupur Bangari", when: 'Jul 2026', quote: "you’re looking for a solid shop , this is it. Pranav is awesome to deal with and always goes out of his way to make sure you’re taken care of. The shop is clean, the staff is super friendly, and they actually get the job done right the first time. Hands down the best experience I’ve had getting my car fixed." },
  { topic: 'staff', name: "Ved Yadav", when: 'Aug 2026', quote: "Excellent team of people. I was fully satisfied with their work and recommend others also for their services. Thanks to Raghav Motors. Keep up the good job.", localGuide: true },
  { topic: 'accessories', name: "vaibhav panwar", when: '2024', quote: "I had LED lights installed on my car by Raghav Motors and I'm extremely satisfied. . The lights look great and really enhance night visibility . Highly recommend Raghav Motors for quality service and top-notch products!" },
  { topic: 'parts', name: "Anubhav Chhabra", when: '2025', quote: "Wonderful experience. You can get every small spare part of most of the car brands. Very good service. Owner is very helpful." },
  // Added 3 Dec 2026 from the Google listing (read in the browser that day), to show more about servicing, parts, accessories, staff and delivery.
  { topic: 'service', name: "Ravi Chauhan", when: 'Aug 2026', quote: "I got my car serviced from Raghav Motors Had a great experience and the work done was excellent" },
  { topic: 'parts', name: "rohan salunkhe", when: '2023', quote: "Bought replacement clutch set from Raghav Motors. They provided best rate in town for VW genuine parts.\nHighly recommended..", localGuide: true },
  { topic: 'accessories', name: "KSHITIJ GARG", when: 'Jun 2026', quote: "Installed bosch wipers from them and they are working extremely nice I'll recommend to everyone" },
  { topic: 'staff', name: "Naren Kaintura", when: 'Jul 2026', quote: "Fast service and good behaviour staff\n\nThanku so much" },
  { topic: 'delivery', name: "Ravi Rajput", when: 'Nov 2026', quote: "My car was stuck in mussorie and Raghav Motors helped me within a single call and sent me parts at my location it was experience for me great service" },
  { topic: 'service', name: "Deepak Thapa", when: '2025', quote: "I got my creta serviced from them I can feel the difference in my car after getting serviced from them great work" },
  { topic: 'parts', name: "Ramu Shah", when: 'May 2026', quote: "They gave me parts for my Skoda Superb at very less prices than market, they are no doubtedly best in Town for car parts and accessories at best prices\nI am totally satisfied by Raghav Motors" },
  { topic: 'accessories', name: "shivansh thapli", when: 'Aug 2026', quote: "I liked the service and the overall experience was really good. Would recommend this shop if you wanna get the best accessories at the best price range." },
  { topic: 'staff', name: "Sanjeev Jain", when: 'Aug 2026', quote: "Very nice shop with friendly owner and very nice services and excellent mechanic with knowledge" },
  { topic: 'service', name: "Geetansh Grover", when: 'May 2026', quote: "I had a great experience with repairing my Xuv 500 with them i am fully satisfied by their products and services" },
  { topic: 'parts', name: "Sumit Sagwan", when: 'Feb 2026', quote: "I was searching for a part for my car & i couldn't find anywhere in dehradun but i found it at Raghav Motors Rajpur Road" },
  { topic: 'accessories', name: "Siddharth Grover", when: 'Nov 2026', quote: "Nice shop with full accessories, the guy is polite and humble" },
  { topic: 'service', name: "Udesh Divakar", when: '2025', quote: "Raghav motors is awesome Place to get your car service done in a very affordable prices and staff is very understanding at the same they help you with all your queries so from my point of view it’s a great car shop to get all your accessories rock" },
  { topic: 'parts', name: "lakshay sachdeva", when: 'Oct 2026', quote: "All types of parts available on cheap rates\nGood experience overall. I got the part I needed without any hassle. Staff was helpful and the price was reasonable. Will visit again." },
  { topic: 'service', name: "Vyomesh Uniyal", when: '2025', quote: "Best Car spares dealer in Uttarakhand. Repair and maintenance services are also top notch.\nHighly recommend" },
  { topic: 'parts', name: "Shreya Singh Kasana", when: '2021', quote: "Amazing experience. Wide range of spares available from so many brands. Purchased some parts for my car at very reasonable prices. Pranav  is really helpful." },
];

/**
 * 5-star Justdial reviews, copied verbatim from the Justdial listing on 1 Dec 2026 (only the 11
 * newest are readable without signing in). Emojis left out, as for Google. No dates: Justdial
 * shows "14 Nov" without a year. Left out on purpose: the template-like ones about buying a
 * vehicle, mileage, interiors or insurance cover (wrong for a parts shop), one comparing with
 * "other shops", and repeats. Sunil Madan's is an exact fragment (it goes on about insurance).
 * Kuldeep Naithani's (5 stars) was taken out on 3 Dec 2026: it says the shop gives a warranty on its
 * products, which the owner has not confirmed (same rule as the Google picks: no unconfirmed facts).
 */
export const justdialExcerpts: readonly ReviewExcerpt[] = [
  { topic: 'battery', source: 'justdial', name: "Rishu Kanojia", quote: "I bought a car battery from Raghav Motors they were very quick and fast they installed car battery less than the market prices and had the best experience for my car keep up the good work" },
  { topic: 'battery', source: 'justdial', name: "Kallu Padwala", quote: "Great shop with variety of amaron and Exide battery at this shop great owner and service and home service also available" },
  { topic: 'parts', source: 'justdial', name: "Sunil Madan", quote: "I recently had an excellent experience at Raghav Motors! The knowledgeable staff guided me through the selection process, ensuring I found the perfect vehicle parts. Booking was quick and hassle-free, plus they offer genuine parts at reasonable prices." },
  { topic: 'battery', source: 'justdial', name: "Pankaj Chamola", quote: "Best car battery shop all over dehradun at best prices in dehradun" },
];

/** Google and Justdial mixed for the scrolling row (owner, 3 Dec 2026: battery and jump-start
 *  reviews were coming one after another). Battery and rescue (breakdown, night help, jump start)
 *  reviews take turns with each other and are spread evenly between the rest; the rest rotate
 *  through parts, service, delivery, accessories and staff. Within a topic, the Justdial cards are
 *  spread between the Google ones; otherwise the order listed above is kept. Nothing is dropped. */
export const mixedReviews: readonly ReviewExcerpt[] = (() => {
  // Spreads the Justdial cards of one topic evenly between its Google cards, so the sources keep taking turns.
  const queue = (t: ReviewTopic) => {
    const g = reviewExcerpts.filter((r) => r.topic === t);
    const j = justdialExcerpts.filter((r) => r.topic === t);
    if (!j.length) return g;
    const step = g.length / j.length;
    const out: ReviewExcerpt[] = [];
    let gi = 0;
    j.forEach((r, i) => {
      const upto = Math.max(1, Math.round(step * (i + 1) - step / 2));
      while (gi < upto && gi < g.length) out.push(g[gi++]!);
      out.push(r);
    });
    while (gi < g.length) out.push(g[gi++]!);
    return out;
  };
  const roundRobin = (lists: ReviewExcerpt[][]) => {
    const out: ReviewExcerpt[] = [];
    for (let i = 0; lists.some((l) => i < l.length); i++) lists.forEach((l) => { if (i < l.length) out.push(l[i]!); });
    return out;
  };
  const hot = roundRobin([queue('battery'), queue('rescue')]);
  // Parts first (3 Dec 2026, marketing review): the first card a visitor reads is about buying parts.
  const rest = roundRobin((['parts', 'service', 'delivery', 'accessories', 'staff'] as const).map(queue));
  if (!hot.length) return rest;
  const step = rest.length / hot.length;
  const out: ReviewExcerpt[] = [];
  let ri = 0;
  hot.forEach((r, i) => {
    const upto = Math.round(step * (i + 1) - step / 2);
    while (ri < upto && ri < rest.length) out.push(rest[ri++]!);
    out.push(r);
  });
  while (ri < rest.length) out.push(rest[ri++]!);
  return out;
})();

type Score = { rating: string; count: number };
export const ratingLineOf = (g: Score, j: Score) => `${g.rating} on Google from ${g.count} reviews, ${j.rating} on Justdial from ${j.count} ratings`;
export const ratingLine = ratingLineOf(googleRating, justdial);
