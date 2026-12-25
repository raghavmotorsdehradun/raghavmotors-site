# Car guides (articles) section: brief for writers, reviewers and the developer

Owner request (garv, 3 Dec 2026): a separate articles site under the same brand, articles.<domain>
(today: /articles on the preview), with about 100 genuinely helpful, well-researched car articles,
same dark theme as the main site, easy navigation, linked from the main site (home carousel of
featured articles, footer link) opening in a new tab. Not intertwined with the shop pages.

Read CLAUDE.md first (shop facts, hard rules). Rules that matter most here:

## Hard rules for every article
- **Original writing only.** Research many sources, then write in your own words, structure and
  examples. Never copy or closely paraphrase any page. **Never open or use boodmo.com** (its terms
  forbid reuse; we only borrowed its list of topics). Do not use any one source as a skeleton.
- **Accurate and useful.** Every factual claim (intervals, specs, temperatures, voltages, standards,
  laws) must come from a reliable source you list in `sources` (makers' owner manuals and service
  info, Bosch/Exide/Amaron/Castrol/Shell/Mobil/Michelin/MRF technical pages, government sites such as
  MoRTH/ARAI/BIS/NHTSA, AAA, RAC, reputable motoring publications, Wikipedia only as a secondary).
  At least 3 sources, real URLs you actually opened. When numbers vary by car, say so and tell the
  reader to check the owner's manual. No invented statistics, studies, or quotes.
- **India first.** Indian cars (Maruti Suzuki, Hyundai, Tata, Mahindra, Honda, Toyota, Kia, Renault,
  etc.), Indian conditions: heat, dust, monsoon flooding, potholes, speed breakers, stop-start city
  traffic, hill driving (Dehradun is at the foot of the hills: Mussoorie, Rishikesh, Uttarkashi
  roads, long descents, cold winter mornings, fog). Use km, °C, litres. Use Indian English.
- **No prices or costs anywhere** (no ₹ figures, no "costs around"). Say "ask us for a price".
- Never say or imply the shop sources, orders in, or gets parts from anyone. Never use the word
  "counter". Never claim brand partnerships, authorised dealer status, ratings or customer numbers.
- Do not mention Raghav Motors in the body unless there is something real to say. The page layout adds the
  WhatsApp/Call box and the "Parts for this job" links, so no sales copy, no "If you are in Dehradun, we
  can..." line and no "This guide explains..." paragraph (both cut from every guide on 25 Dec 2026).
- Write what is true for the reader, not how it was researched: no "the sources we read" or "we could not find".
- Safety: where a job is risky (brakes, airbags, jacking, battery acid, hot coolant, fuel), say so
  plainly and say when it is a workshop job. Never encourage unsafe DIY.
- Tone: calm, expert, plain English, short paragraphs, second person. No hype, no clichés ("in
  today's fast-paced world", "look no further", "unleash"), no emoji, no exclamation marks, no
  em dashes. Sentence-case headings.
- Length: 900 to 1,500 words of body (buying guides may reach 1,800).

## File format
One file per article: `src/content/articles/<slug>.md`. Slug = short kebab-case of the title,
no dates, no stop-word padding (e.g. `brake-pads-wear-signs`). Schema: `src/content.config.ts`
(the build fails if frontmatter is wrong). Template:

```markdown
---
title: "Brake pads: how to tell when they are worn"
description: "One or two sentences for Google, 70 to 160 characters."
topic: brakes            # brakes | engine | battery | cooling | suspension | lights | filters | troubleshooting | care | buying
type: troubleshooting    # guide | troubleshooting | how-to | buying | explainer
published: 2026-12-03
featured: false          # leave false; the editor picks featured ones
difficulty: "Basic tools"   # "Anyone can check" | "Basic tools" | "Workshop job" (optional)
quickAnswer: "2 to 4 sentences that answer the title directly. Shown in a box at the top."
hero:
  src: /articles/img/brake-pads-wear-signs-1200.webp
  alt: "Close view of a car brake disc and caliper behind an alloy wheel"
  credit: "Ivan Radic"
  license: "CC BY 2.0"
  sourceUrl: "https://www.flickr.com/photos/26344495@N05/49966624123"
tags: ["brake pads", "brake noise"]
shopCategories: ["brake-pads", "brake-discs"]   # main-site category slugs, see list below
shopLink: "/jump-start"                        # optional, only when truly relevant
related: ["brake-fluid-change", "brake-noise-causes"]   # slugs of other articles (see topics.md)
faq:
  - q: "A real question people ask"
    a: "A direct 1 to 3 sentence answer."
  - q: ...
    a: ...
  - q: ...
    a: ...
sources:
  - title: "Page title"
    publisher: "Bosch Mobility Aftermarket"
    url: "https://..."
---

Body in Markdown. Start with a short intro paragraph (no heading). Then `##` sections, optional `###`.
```

### Body structure (adapt to the type, keep the order)
- **troubleshooting / guide**: How it works (brief) → Signs to watch for → Common causes (most
  likely first) → How to check it yourself (numbered steps) → Fix it yourself or see a mechanic →
  On Indian and hill roads (local angle, 1 to 2 paragraphs) → Preventing it.
- **how-to**: What you need (list) → Before you start (safety) → Steps (numbered) → Common mistakes
  → When to stop and get help.
- **buying**: What it does → Types compared (a Markdown table is welcome) → How to pick the right one
  for your car (size, spec, standard, part number) → Genuine vs approved aftermarket (honest, no
  brand bashing) → Fitting and care → Quick checklist.
- **explainer**: plain-language explanation with a simple example, then practical takeaways.
Use at least one list or table, and a "> **Safety:** ..." blockquote where relevant. Never put
FAQ, sources or credits in the body: the layout renders them from frontmatter. Optional second image
in the body: `![alt text](/articles/img/<slug>-2-800.webp "Photo: Creator, CC BY 2.0, source URL")`.

## Images
Hero image is required, real photos preferred (a relevant car part or situation, no people's faces
as the subject, no logos as the subject, no watermarks, no text in the image).
Only these licences: CC0, Public Domain, CC BY, CC BY-SA, Pexels License. Never NC or ND, never
images from shops, makers' sites, news sites, Google Images or Boodmo.
1. Find: `python3 -I scripts/articles/find_image.py "brake caliper car"` (Openverse search, already
   filtered to the allowed licences). Try several queries; pick a sharp photo at least 1000 px wide
   that truly shows the subject.
2. Save: `python3 -I scripts/articles/fetch_image.py <image-url> <slug> [--focus 0.4]` writes the
   1200/800/400 WebP files to public/articles/img/ cropped to 3:2.
3. Put credit, licence (with version, e.g. "CC BY-SA 2.0") and the landing page URL in `hero`.
If nothing suitable exists after a real try, reuse a related photo already in public/articles/img/
(say so in your report), never a bad match.

## Main-site category slugs for `shopCategories`
engine-oil, additives-other-fluids, gear-oil, coolant, brake-fluid, air-filters, cabin-filters,
oil-filters, fuel-filters, brake-pads, brake-cylinders-calipers, brake-parts, brake-shoes,
brake-discs, brake-hoses-cables, car-batteries, struts, bushes, mounts, tie-rod-ends, control-arms,
shock-absorbers, stabiliser-links, ball-joints, gas-springs, steering-parts, drive-shafts,
suspension-kits, springs, tail-lights, headlights, bulbs, indicators-other-lamps, fog-lamps,
led-bulbs, spark-plugs, glow-plugs, ignition-coils, clutch-cables-cylinders, fan-drive-belts,
wiper-blades, horns, sensors, relays-switches-fuses, side-mirrors, floor-mats, car-covers,
gadgets-tools, music-systems, speakers, cleaners-polish, air-fresheners.
Main-site pages for `shopLink`: /jump-start, /services/car-service, 
/services/denting-painting, /services/battery-replacement, /services/roadside-help, /request, /delivery.

## Working rules for subagents
- Write only your own files (your article .md files and their images). Do not edit anything else,
  do not run git commit, do not push, do not install packages.
- Check your frontmatter against the schema as you go; when the developer's pages exist, `npx astro
  check` and `npm run build` will validate it.
- Report at the end: list of slugs done, any article you could not source well, any image reused.

## Style reference (added 3 Dec, owner's request: use Boodmo's guides as a reference for language, build and topics, never copy)
Notes from reading Boodmo's recent guides in the owner's browser (structure only; writers do not open boodmo.com):
- Headings are the questions people type into Google: "What causes a clicking noise when turning?",
  "Can you drive with a bad CV joint?", "How to check a CV joint", "X vs Y". Use this style for `##`.
- Intro is 3 short paragraphs: the symptom in plain words, what the part does, then one line
  "This guide explains ...".
- Every troubleshooting article has: a comparison table (symptom / when it happens / likely cause),
  a "Can you keep driving?" section with a clear answer, and "repair vs replace" options
  (e.g. boot only, joint only, full axle). Causes are `###` sub-headings with 2 to 4 lines each.
- Lists are short bullet points of 1 line each; no walls of text. 1,200 to 2,000 words is fine.
- FAQ: 5 or 6 questions phrased exactly as people search.
- We skip their cost sections entirely (no prices on our site).
