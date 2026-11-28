#!/usr/bin/env bash
# Regenerates supabase/sample-data.json from a freshly seeded throwaway
# Postgres 16 (stand-in + migrations + supabase/seed.sql). Rows are exactly
# what the database holds (all columns, trigger-filled ones included).
# Usage: bash supabase/tools/export-sample-data.sh [output-file]
# Uses its own cluster "sample-export" on port ${RM_EXPORT_PORT:-54331}.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
OUT="${1:-$REPO/supabase/sample-data.json}"
PORT="${RM_EXPORT_PORT:-54331}"

source "$REPO/supabase/tests/lib/pgcluster.sh"
pg_up sample-export "$PORT"
trap 'pg_down sample-export' EXIT
pg_fresh_db sample_export >/dev/null 2>&1
pg_seed sample_export

# Order: catalogue order, so the file is stable between runs.
SQL="select jsonb_pretty(jsonb_build_object(
  '_note', 'SAMPLE DATA: placeholders only (invented categories, brands, makes, models, products and fitments). Generated from supabase/seed.sql by supabase/tools/export-sample-data.sh. Not real stock. No prices. Wipe before launch.',
  'shop_settings',    (select to_jsonb(s) from public.shop_settings s where id = 1),
  'categories',       (select coalesce(jsonb_agg(to_jsonb(t) order by (t.parent_id is not null), t.sort_order, t.name), '[]') from public.categories t),
  'brands',           (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort_order, t.name), '[]') from public.brands t),
  'car_makes',        (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort_order, t.name), '[]') from public.car_makes t),
  'car_models',       (select coalesce(jsonb_agg(to_jsonb(t) order by t.make_id, t.sort_order, t.name), '[]') from public.car_models t),
  'products',         (select coalesce(jsonb_agg(to_jsonb(t) order by t.code), '[]') from public.products t),
  'product_images',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.product_id, t.sort_order), '[]') from public.product_images t),
  'product_fitments', (select coalesce(jsonb_agg(to_jsonb(t) order by t.product_id, t.id), '[]') from public.product_fitments t)
))"
psql_as sample_export -At -c "$SQL" > "$OUT"
echo "wrote $OUT"
