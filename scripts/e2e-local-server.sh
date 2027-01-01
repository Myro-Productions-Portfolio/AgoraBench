#!/usr/bin/env bash
# Start/stop a production build of the app on :3001 against the restored
# snapshot, with background jobs disabled. Stops only the PID it saved.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

PID_FILE="test-results/overhaul/local-server.pid"
LOG_FILE="test-results/overhaul/local-server.log"
SNAPSHOT_DB="agorabench_snapshot"
DB_HOST="${SNAPSHOT_DB_HOST:-127.0.0.1}"
DB_PORT="${SNAPSHOT_DB_PORT:-5435}"
REDIS_HOST="${SNAPSHOT_REDIS_HOST:-127.0.0.1}"
REDIS_PORT="${SNAPSHOT_REDIS_PORT:-6380}"
PORT=3001
HOST="${E2E_LOCAL_HOST:-127.0.0.1}"

start() {
  if [ -n "${JOBS_DISABLED:-}" ] && [ "$JOBS_DISABLED" != "1" ]; then
    echo "refusing: JOBS_DISABLED is set to '$JOBS_DISABLED' (must be 1)" >&2
    exit 1
  fi
  if [ "$DB_HOST" != "127.0.0.1" ] || [ "$REDIS_HOST" != "127.0.0.1" ]; then
    echo "refusing: database and redis hosts must be 127.0.0.1" >&2
    exit 1
  fi
  if [ "$HOST" != "127.0.0.1" ]; then
    echo "refusing: the local server must listen on 127.0.0.1 only" >&2
    exit 1
  fi
  if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
    echo "refusing: a local server is already running (pid $(cat "$PID_FILE"))" >&2
    exit 1
  fi
  if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "refusing: port $PORT is already in use" >&2
    exit 1
  fi

  db_password="${SNAPSHOT_DB_PASSWORD:-$(sed -n 's/^ *POSTGRES_PASSWORD: *//p' docker-compose.yml | head -n 1)}"
  if [ -z "$db_password" ]; then
    echo "could not determine the local postgres password" >&2
    exit 1
  fi

  mkdir -p "$(dirname "$PID_FILE")"
  pnpm build >"$(dirname "$PID_FILE")/local-build.log" 2>&1 || {
    echo "build failed; see $(dirname "$PID_FILE")/local-build.log" >&2
    exit 1
  }

  NODE_ENV=production \
  JOBS_DISABLED=1 \
  PORT="$PORT" \
  HOST="$HOST" \
  CORS_ORIGINS="http://127.0.0.1:$PORT" \
  DATABASE_URL="postgresql://molt_gov:${db_password}@${DB_HOST}:${DB_PORT}/${SNAPSHOT_DB}" \
  REDIS_URL="redis://${REDIS_HOST}:${REDIS_PORT}" \
    node --import tsx src/core/server/index.ts >"$LOG_FILE" 2>&1 &
  server_pid=$!
  echo "$server_pid" >"$PID_FILE"

  for _ in $(seq 1 60); do
    if ! kill -0 "$server_pid" 2>/dev/null; then
      echo "server exited during startup; see $LOG_FILE" >&2
      rm -f "$PID_FILE"
      exit 1
    fi
    if curl -s -o /dev/null "http://127.0.0.1:$PORT/"; then
      break
    fi
    sleep 1
  done

  if ! grep -q 'JOBS_DISABLED=1' "$LOG_FILE"; then
    echo "boot log is missing the JOBS_DISABLED line; stopping" >&2
    stop
    exit 1
  fi
  echo "[local-server] up on :$PORT (pid $server_pid), jobs disabled"
}

stop() {
  [ -f "$PID_FILE" ] || { echo "[local-server] no pid file"; return 0; }
  pid="$(cat "$PID_FILE")"
  if kill -0 "$pid" 2>/dev/null && ps -p "$pid" -o command= | grep -q 'src/core/server/index.ts'; then
    kill "$pid"
    for _ in $(seq 1 10); do kill -0 "$pid" 2>/dev/null || break; sleep 1; done
    echo "[local-server] stopped pid $pid"
  else
    echo "[local-server] pid $pid is not our server; leaving it alone"
  fi
  rm -f "$PID_FILE"
}

case "${1:-}" in
  start) start ;;
  stop) stop ;;
  *) echo "usage: $0 start|stop" >&2; exit 2 ;;
esac
