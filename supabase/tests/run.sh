#!/usr/bin/env bash
# Run the whole database test suite:  bash supabase/tests/run.sh [-v] [file-filter]
#   -v            print every passing assertion too
#   file-filter   only run sql/ files whose name contains this text
# Starts a throwaway Postgres 16 cluster, builds a fresh database (stand-in +
# migrations + helpers + fixtures), runs every sql/*.sql file, prints
# "N passed, M failed", stops and deletes the cluster. Exit 1 on any failure.
# Env: RM_TEST_PORT (default: first free port from 54332), RM_PG_BIN, RM_SEED_FILE.
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
VERBOSE=0
if [ "${1:-}" = "-v" ]; then VERBOSE=1; shift; fi
FILTER="${1:-}"

# shellcheck source=lib/pgcluster.sh
source "$HERE/lib/pgcluster.sh"
set +e   # pgcluster.sh turns on set -e; the runner handles errors itself

port_free() { ! (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
PORT="${RM_TEST_PORT:-}"
if [ -z "$PORT" ]; then
  PORT=54332
  while ! port_free "$PORT"; do PORT=$((PORT + 1)); done
fi
NAME="tests-$$"
DB="rm_tests"
SEED_DB="rm_seed"

cleanup() {
  pg_down "$NAME"
  rm -rf "${RM_PG_ROOT:?}/$NAME"
}
trap cleanup EXIT

PASSED=0
FAILED=0
FAIL_LINES=()

record() {            # record <ok|not ok> <name>
  if [ "$1" = "ok" ]; then
    PASSED=$((PASSED + 1))
    [ "$VERBOSE" = 1 ] && echo "  ok      $2"
  else
    FAILED=$((FAILED + 1))
    FAIL_LINES+=("$CURRENT: $2")
    echo "  NOT OK  $2"
  fi
}

# Read psql output (notices + errors) on stdin and record results.
parse_output() {
  local line kind name n=0
  while IFS= read -r line; do
    case "$line" in
      *"NOTICE:  TEST|"*)
        line="${line#*NOTICE:  TEST|}"
        kind="${line%%|*}"; name="${line#*|}"
        record "$kind" "$name"; n=$((n + 1)) ;;
      *"current transaction is aborted"*) ;;
      *"ERROR:"*)
        record "not ok" "unexpected SQL error: ${line#*ERROR:  }"; n=$((n + 1)) ;;
      *"FATAL:"*|*"could not connect"*)
        record "not ok" "psql failure: $line"; n=$((n + 1)) ;;
    esac
  done
  if [ "$n" -eq 0 ]; then record "not ok" "file produced no test results"; fi
}

echo "== starting throwaway Postgres on port $PORT ($RM_PG_ROOT/$NAME)"
pg_up "$NAME" "$PORT" >/dev/null 2>&1 || { echo "could not start Postgres"; exit 2; }

echo "== building database $DB (stand-in + migrations + helpers + fixtures)"
if ! pg_fresh_db "$DB" >/dev/null 2>&1; then echo "migrations failed to apply"; exit 2; fi
psql_as "$DB" -f "$HERE/lib/helpers.sql" >/dev/null || { echo "helpers failed"; exit 2; }
psql_as "$DB" -f "$HERE/lib/fixtures.sql" >/dev/null || { echo "fixtures failed"; exit 2; }

for f in "$HERE"/sql/*.sql; do
  base="$(basename "$f")"
  case "$base" in *"$FILTER"*) ;; *) continue ;; esac
  CURRENT="$base"
  p0=$PASSED; f0=$FAILED
  echo "== $base"
  out="$(psql_as "$DB" -t -A -v ON_ERROR_STOP=0 -v VERBOSITY=terse -f "$f" 2>&1)"
  parse_output <<< "$out"
  echo "   $((PASSED - p0)) passed, $((FAILED - f0)) failed"
done

# ---------------------------------------------------------------------
# Seed test: supabase/seed.sql must exist; a missing seed is a FAILURE.
# ---------------------------------------------------------------------
SEED="${RM_SEED_FILE:-$REPO/supabase/seed.sql}"
CURRENT="seed"
case "seed" in *"$FILTER"*)
  echo "== seed"
  if [ ! -f "$SEED" ]; then
    record "not ok" "supabase/seed.sql exists ($SEED not found)"
  else
    p0=$PASSED; f0=$FAILED
    pg_fresh_db "$SEED_DB" >/dev/null 2>&1
    psql_as "$SEED_DB" -f "$HERE/lib/helpers.sql" >/dev/null 2>&1
    seed_check() {   # seed_check <label> <check-file>
      out="$(psql_as "$SEED_DB" -t -A -v ON_ERROR_STOP=0 -v VERBOSITY=terse -f "$HERE/seed/$2" 2>&1)"
      parse_output <<< "$out"
    }
    seed_load() {    # seed_load <label>: seed.sql must load without any error
      if out="$(psql_as "$SEED_DB" -f "$SEED" 2>&1 >/dev/null)"; then record ok "seed.sql loads ($1)"
      else record "not ok" "seed.sql loads ($1): $(echo "$out" | grep -m1 ERROR)"; fi
    }
    seed_load "first run"
    seed_check first check_loaded.sql
    seed_load "second run, must be re-runnable"
    seed_check second check_loaded.sql
    # The wipe statement is the commented block after the line containing "WIPE SAMPLE DATA".
    WIPE="$(mktemp)"
    awk '/WIPE SAMPLE DATA/ {on=1; next} on && /^--[[:space:]]?(begin|delete|alter|update|truncate|commit)/ { l=$0; sub(/^--[[:space:]]?/, "", l); print l; if (l ~ /^commit;/) exit }' "$SEED" > "$WIPE"
    if [ ! -s "$WIPE" ]; then
      record "not ok" "seed.sql has a commented WIPE SAMPLE DATA statement"
    else
      if out="$(psql_as "$SEED_DB" -f "$WIPE" 2>&1 >/dev/null)"; then record ok "wipe statement runs"
      else record "not ok" "wipe statement runs: $(echo "$out" | grep -m1 ERROR)"; fi
      seed_check wiped check_wiped.sql
      seed_load "re-seed after wipe"
      seed_check reseeded check_loaded.sql
    fi
    rm -f "$WIPE"
    echo "   $((PASSED - p0)) passed, $((FAILED - f0)) failed"
  fi ;;
esac

echo
if [ "${#FAIL_LINES[@]}" -gt 0 ]; then
  echo "FAILURES:"
  printf '  %s\n' "${FAIL_LINES[@]}"
  echo
fi
echo "$PASSED passed, $FAILED failed"
if [ "$FAILED" -gt 0 ] || [ "$PASSED" -eq 0 ]; then exit 1; fi
exit 0
