#!/usr/bin/env bash
# Throwaway local Postgres 16 cluster for tests and the local backend.
# Source this file, then call:
#   pg_up <name> <port>       start (or reuse) a cluster in $RM_PG_ROOT/<name>
#   pg_fresh_db <db>          drop + create database, apply stand-in + migrations
#   pg_seed <db>              load supabase/seed.sql
#   pg_down <name>            stop the cluster
#   psql_as <db> [psql args]  psql as superuser over the socket
# Runs the server as the "postgres" OS user when invoked as root.

set -euo pipefail

RM_REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
RM_PG_BIN="${RM_PG_BIN:-/usr/lib/postgresql/16/bin}"
RM_PG_ROOT="${RM_PG_ROOT:-/tmp/raghavmotors-pg}"
RM_PG_PORT="${RM_PG_PORT:-54329}"
RM_PG_SOCK="${RM_PG_ROOT}/sock"

_as_pg() {
  if [ "$(id -u)" = "0" ]; then runuser -u postgres -- "$@"; else "$@"; fi
}

pg_up() {
  local name="$1" port="$2" dir="${RM_PG_ROOT}/$1"
  RM_PG_PORT="$port"
  mkdir -p "$RM_PG_SOCK"
  if [ "$(id -u)" = "0" ]; then chown postgres "$RM_PG_ROOT" "$RM_PG_SOCK"; fi
  if [ ! -f "$dir/PG_VERSION" ]; then
    mkdir -p "$dir"
    if [ "$(id -u)" = "0" ]; then chown postgres "$dir"; fi
    _as_pg "$RM_PG_BIN/initdb" -D "$dir" -U postgres --auth=trust -E UTF8 --locale=C.UTF-8 >/dev/null
  fi
  if ! _as_pg "$RM_PG_BIN/pg_ctl" -D "$dir" status >/dev/null 2>&1; then
    _as_pg "$RM_PG_BIN/pg_ctl" -D "$dir" -l "$dir/server.log" -w \
      -o "-p $port -k $RM_PG_SOCK -c listen_addresses=127.0.0.1 -c fsync=off" start >/dev/null
  fi
}

pg_down() {
  local dir="${RM_PG_ROOT}/$1"
  _as_pg "$RM_PG_BIN/pg_ctl" -D "$dir" -m fast stop >/dev/null 2>&1 || true
}

psql_as() {
  local db="$1"; shift
  psql -X -q -v ON_ERROR_STOP=1 -h "$RM_PG_SOCK" -p "$RM_PG_PORT" -U postgres -d "$db" "$@"
}

pg_fresh_db() {
  local db="$1"
  psql_as postgres -c "drop database if exists \"$db\" with (force)" -c "create database \"$db\""
  psql_as "$db" -f "$RM_REPO/supabase/tests/standin/supabase_standin.sql" >/dev/null
  local f
  for f in "$RM_REPO"/supabase/migrations/*.sql; do
    psql_as "$db" -f "$f" >/dev/null
  done
}

pg_seed() {
  psql_as "$1" -f "$RM_REPO/supabase/seed.sql" >/dev/null
}
