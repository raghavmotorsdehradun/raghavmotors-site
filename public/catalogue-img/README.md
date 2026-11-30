# Catalogue photos (interim hosting)

Verified product photos, served as static files until Supabase storage is set up at launch.
Written by `python -m imagepipe publish` in `catalogue/`: do not edit by hand, files not in
`catalogue/out/images.json` are removed on the next run. One pair per shared photo
(`<asset>-800.webp`, `<asset>-400.webp`), never one per product. Sources are the brands' own
sites and catalogues; every file passed the script review and a separate visual review.
