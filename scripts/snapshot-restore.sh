#!/usr/bin/env bash
# Restore the newest production pg_dump from bobclaw into a separate local
# database (agorabench_snapshot). Never touches molt_government or its volume.
set -euo pipefail

REMOTE_HOST="${SNAPSHOT_REMOTE_HOST:-BobClaws-Mac-mini}"
# shellcheck disable=SC2088  # expanded by the remote shell
REMOTE_DIR='~/backups/agorabench'
CACHE_DIR="${AGORABENCH_SNAPSHOT_DIR:-$HOME/.cache/agorabench-snapshots}"
PG_CONTAINER="molt-gov-postgres"
PG_USER="molt_gov"
SNAPSHOT_DB="agorabench_snapshot"
STATE_FILE="$CACHE_DIR/restored.txt"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

if [ "$SNAPSHOT_DB" = "molt_government" ]; then
  echo "refusing: snapshot database must not be the local dev database" >&2
  exit 1
fi

mkdir -p "$CACHE_DIR"
chmod 700 "$CACHE_DIR"

if [ -n "${SNAPSHOT_LOCAL_DUMP:-}" ]; then
  local_dump="$SNAPSHOT_LOCAL_DUMP"
  dump_name="$(basename "$local_dump")"
  remote_size="$(wc -c <"$local_dump" | tr -d ' ')"
else
  newest_line="$(ssh -o BatchMode=yes "$REMOTE_HOST" "ls -l $REMOTE_DIR/agorabench-*.dump" | sort -k9 | tail -n 1)"
  remote_size="$(awk '{print $5}' <<<"$newest_line")"
  remote_path="$(awk '{print $NF}' <<<"$newest_line")"
  dump_name="$(basename "$remote_path")"
  local_dump="$CACHE_DIR/$dump_name"

  if [ -z "$dump_name" ] || [ -z "$remote_size" ]; then
    echo "no dump found in $REMOTE_DIR on $REMOTE_HOST" >&2
    exit 1
  fi

  local_size=0
  [ -f "$local_dump" ] && local_size="$(wc -c <"$local_dump" | tr -d ' ')"

  if [ "$local_size" = "$remote_size" ]; then
    echo "[snapshot] local copy already matches newest dump: $dump_name"
  else
    echo "[snapshot] copying $dump_name ($remote_size bytes)"
    scp -q -o BatchMode=yes "$REMOTE_HOST:$remote_path" "$local_dump.part"
    mv "$local_dump.part" "$local_dump"
    chmod 600 "$local_dump"
  fi

  find "$CACHE_DIR" -name 'agorabench-*.dump' ! -name "$dump_name" -delete
fi

if docker inspect "$PG_CONTAINER" >/dev/null 2>&1 && docker inspect molt-gov-redis >/dev/null 2>&1; then
  docker start "$PG_CONTAINER" molt-gov-redis >/dev/null
else
  docker compose up -d postgres redis >/dev/null
fi
bound="$(docker port "$PG_CONTAINER" 5432/tcp | sed 's/.*-> //')"
if [ -z "$bound" ] || grep -qv '^127\.0\.0\.1:' <<<"$bound"; then
  echo "refusing: $PG_CONTAINER is published beyond loopback ($(tr '\n' ' ' <<<"$bound")); recreate it with: docker compose up -d postgres redis" >&2
  exit 1
fi
for _ in $(seq 1 30); do
  if docker exec "$PG_CONTAINER" pg_isready -U "$PG_USER" -d postgres >/dev/null 2>&1; then break; fi
  sleep 2
done
docker exec "$PG_CONTAINER" pg_isready -U "$PG_USER" -d postgres >/dev/null

psql_admin() { docker exec -i "$PG_CONTAINER" psql -U "$PG_USER" -d postgres -v ON_ERROR_STOP=1 -tA "$@"; }

stamp="$dump_name $remote_size"
db_exists="$(psql_admin -c "SELECT 1 FROM pg_database WHERE datname = '$SNAPSHOT_DB'")"
if [ "$db_exists" = "1" ] && [ -f "$STATE_FILE" ] && [ "$(cat "$STATE_FILE")" = "$stamp" ]; then
  echo "[snapshot] $SNAPSHOT_DB already restored from $dump_name"
  exit 0
fi

echo "[snapshot] restoring into $SNAPSHOT_DB"
rm -f "$STATE_FILE"
psql_admin -c "DROP DATABASE IF EXISTS $SNAPSHOT_DB WITH (FORCE)" >/dev/null
psql_admin -c "CREATE DATABASE $SNAPSHOT_DB" >/dev/null

restore_log="$(mktemp)"
trap 'rm -f "$restore_log"' EXIT
fail() {
  echo "[snapshot] restore failed: $1" >&2
  [ -s "$restore_log" ] && head -n 5 "$restore_log" | cut -c1-200 >&2
  exit 1
}

if ! docker exec -i "$PG_CONTAINER" pg_restore -U "$PG_USER" -d "$SNAPSHOT_DB" --no-owner --no-privileges --exit-on-error <"$local_dump" 2>"$restore_log"; then
  fail "pg_restore returned an error"
fi
[ -s "$restore_log" ] && fail "pg_restore wrote errors"

expected="$(docker exec -i "$PG_CONTAINER" pg_restore -l <"$local_dump" 2>"$restore_log" | grep -c ' TABLE DATA public ' || true)"
[ -s "$restore_log" ] && fail "could not read the dump table of contents"
tables="$(docker exec -i "$PG_CONTAINER" psql -U "$PG_USER" -d "$SNAPSHOT_DB" -tA -c "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'")"
agents="$(docker exec -i "$PG_CONTAINER" psql -U "$PG_USER" -d "$SNAPSHOT_DB" -tA -c "SELECT count(*) FROM agents")"
if [ "$expected" -lt 1 ] || [ "$tables" != "$expected" ] || [ "$agents" -lt 1 ]; then
  fail "incomplete: $tables public tables restored, $expected in the dump, $agents agents"
fi

printf '%s' "$stamp" >"$STATE_FILE"
echo "[snapshot] restored $dump_name: $tables/$expected public tables, $agents agents"
