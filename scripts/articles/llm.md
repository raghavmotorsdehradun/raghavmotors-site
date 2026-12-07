# scripts/articles/

Helpers for finding and saving hero images for the car guides (`src/content` articles, served under `/articles`). Rules for images and licences are in `docs/articles/brief.md`. Run Python with `python3 -I`.

## Files
- `find_image.py`: search Openverse for openly licensed photos (CC0, Public Domain Mark, CC BY, CC BY-SA). Usage `find_image.py "brake disc car" [--n 8]`. Prints id, licence, creator, size, title, image URL, landing page.
- `find_commons.py`: same for Wikimedia Commons (`--n`, `--previews DIR` saves small JPEG previews of candidates).
- `fetch_image.py`: `fetch_image.py <image-url> <name> [--focus 0.5]` downloads one photo and writes `public/articles/img/<name>-1200.webp`, `-800.webp`, `-400.webp`, cropped 3:2. Refuses images narrower than 900 px.
- `render_art.cjs`: `node scripts/articles/render_art.cjs <slug> <art> [<art> ...]` renders a hero from our own drawings (`public/cat-art/*.svg`) on the dark stage, when no good photo exists. Same three output sizes.
- `swap_hero.py`: give a guide whose hero is a drawing a real photo (needs `--credit`, `--license`, `--source`, `--alt`), moves the drawing into the body as a captioned figure and rewrites the frontmatter hero.

## Gotchas and rules
- Only openly licensed images (or Pexels with a direct URL); keep credit, licence and source in the article frontmatter.
- Never base text on competitor blogs (see `docs/articles/topics-batch3.md`).
