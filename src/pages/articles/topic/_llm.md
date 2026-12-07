# src/pages/articles/topic

- `[topic].astro`: `/articles/topic/<topic>` (or `/topic/<topic>` on the guides host). Lists the articles of one topic from `lib/article-topics.ts` (ten topics: brakes, engine, battery, cooling, suspension, lights, filters, troubleshooting, care, buying). Unknown topic rewrites to the 404 page. Sets `Cache-Control: public, s-maxage=60, stale-while-revalidate=600`.
