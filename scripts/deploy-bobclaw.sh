#!/usr/bin/env bash
# Production deploy for AgoraBench on bobclaw, run from a Mac checkout over SSH.
#
#   scripts/deploy-bobclaw.sh check                        read-only preflight (default)
#   scripts/deploy-bobclaw.sh ship <sha> --dry-run         print the remote commands only
#   scripts/deploy-bobclaw.sh ship <sha> --yes             deploy (needs the owner's yes)
#
# Never runs migrations. See CLAUDE.md "Deploy" for the pg_dump-first procedure.
set -euo pipefail

HOST="BobClaws-Mac-mini"
APP_USER="_agorabench"
APP_DIR="/opt/agorabench/app/AgoraBench"
APP_PATH="/opt/agorabench/node/current/bin:/opt/agorabench/tools/node_modules/.bin:/usr/bin:/bin"
DAEMONS=(app postgres redis tunnel)
APP_LABEL="system/com.agentmesh.agorabench-app"
HEALTH_URL="https://agorabench.com/api/health"
SITE="https://agorabench.com"
CF_ZONE="1ae2f1e9fb48baa37731e758896aa99d"
REQUIRED_ENV=(NODE_ENV PORT DATABASE_URL ENCRYPTION_KEY CF_API_TOKEN)
KEY_PAGES=(/ /laws /legislation /elections /calendar /divergence /admin)
MIN_FREE_KB=$((5 * 1024 * 1024))

SSH_OPTS=(-o BatchMode=yes -o ConnectTimeout=10)
DRY_RUN=0
ROWS=()
FAILED=0

usage() {
  sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'
  exit 2
}

rsh() {
  # shellcheck disable=SC2029
  ssh "${SSH_OPTS[@]}" "$HOST" "$1"
}

# Runs a bash snippet as the app user from /tmp (that user cannot read the SSH cwd).
as_app() {
  rsh "cd /tmp && sudo -n -H -u $APP_USER env PATH=$APP_PATH bash -c $(printf '%q' "$1")"
}

as_root() {
  rsh "cd /tmp && sudo -n bash -c $(printf '%q' "$1")"
}

record() {
  ROWS+=("$1|$2|$3")
  [[ "$1" == FAIL ]] && FAILED=1
  return 0
}

print_table() {
  printf '\n%-6s  %-28s  %s\n' STATUS CHECK DETAIL
  printf '%-6s  %-28s  %s\n' ------ ---------------------------- ------
  local row status name detail
  for row in "${ROWS[@]}"; do
    IFS='|' read -r status name detail <<<"$row"
    printf '%-6s  %-28s  %s\n' "$status" "$name" "$detail"
  done
  printf '\n'
}

# check <name> <expected-substring-or-empty> <command...>: PASS when the command succeeds
# and its output contains the expected text.
probe() {
  local name="$1" expect="$2" out
  shift 2
  if out=$("$@" 2>/dev/null) && [[ -z "$expect" || "$out" == *"$expect"* ]]; then
    record PASS "$name" "${out//$'\n'/ }"
  else
    record FAIL "$name" "${out//$'\n'/ }"
  fi
}

public_health() {
  if curl -fsS --max-time 15 "$HEALTH_URL" | grep '"status":"healthy"' >/dev/null; then
    record PASS "public health" "$HEALTH_URL healthy"
  else
    record FAIL "public health" "$HEALTH_URL not healthy"
  fi
}

cmd_check() {
  if ! rsh true 2>/dev/null; then
    record FAIL "ssh" "cannot reach $HOST"
    print_table
    exit 1
  fi
  record PASS "ssh" "$HOST reachable"

  probe "sudo -n" ok rsh 'sudo -n true && echo ok'

  local d state
  for d in "${DAEMONS[@]}"; do
    state=$(rsh "sudo -n launchctl print system/com.agentmesh.agorabench-$d 2>/dev/null | grep -m1 -E '^[[:space:]]*state ='" || true)
    if [[ "$state" == *running* ]]; then
      record PASS "daemon agorabench-$d" running
    else
      record FAIL "daemon agorabench-$d" "${state:-not loaded}"
    fi
  done

  probe "host branch" main as_app "git -C $APP_DIR rev-parse --abbrev-ref HEAD"

  local dirty
  dirty=$(as_app "git -C $APP_DIR status --porcelain 2>/dev/null" || echo "?")
  if [[ -z "$dirty" ]]; then
    record PASS "host tree clean" "no local changes"
  else
    record FAIL "host tree clean" "${dirty//$'\n'/; }"
  fi

  local host_sha origin_sha
  host_sha=$(as_app "git -C $APP_DIR rev-parse HEAD 2>/dev/null" || true)
  origin_sha=$(as_app "git -C $APP_DIR ls-remote origin refs/heads/main 2>/dev/null | cut -f1" || true)
  if [[ -z "$origin_sha" ]]; then
    record FAIL "origin reachable" "git ls-remote failed from host"
  else
    record PASS "origin reachable" "origin/main ${origin_sha:0:7}"
    if [[ "$host_sha" == "$origin_sha" ]]; then
      record PASS "host vs origin/main" "in sync at ${host_sha:0:7}"
    else
      record INFO "host vs origin/main" "drift: host ${host_sha:0:7}, origin ${origin_sha:0:7}"
    fi
  fi

  local node_path node_ver
  node_path=$(as_app 'command -v node' || true)
  node_ver=$(as_app 'node -v' || true)
  if [[ "$node_path" == /opt/agorabench/node/current/bin/node && "$node_ver" == v22.* ]]; then
    record PASS "node" "$node_path $node_ver"
  else
    record FAIL "node" "${node_path:-none} ${node_ver:-none}"
  fi

  probe "pnpm (tools/node_modules)" "" as_app 'command -v pnpm && pnpm --version'

  local present missing=() k
  present=$(as_app "grep -oE '^[A-Z_][A-Z0-9_]*=' $APP_DIR/.env | tr -d =" || true)
  for k in "${REQUIRED_ENV[@]}"; do
    grep -qx "$k" <<<"$present" || missing+=("$k")
  done
  if ((${#missing[@]} == 0)); then
    record PASS ".env key names" "${REQUIRED_ENV[*]} present"
  else
    record FAIL ".env key names" "missing: ${missing[*]}"
  fi

  local free_kb
  free_kb=$(rsh "df -Pk /opt/agorabench | awk 'NR==2 {print \$4}'" || echo 0)
  if [[ "$free_kb" =~ ^[0-9]+$ ]] && ((free_kb >= MIN_FREE_KB)); then
    record PASS "disk free" "$((free_kb / 1024 / 1024)) GiB"
  else
    record FAIL "disk free" "${free_kb} KiB (need $((MIN_FREE_KB / 1024 / 1024)) GiB)"
  fi

  probe "built client present" ok as_app "test -f $APP_DIR/dist/client/index.html && echo ok"
  public_health

  print_table
  ((FAILED == 0)) || exit 1
  echo "check: all required checks passed"
}

# Prints the command in dry-run, otherwise runs it.
remote() {
  local who="$1" cmd="$2"
  if ((DRY_RUN)); then
    printf '[dry-run] %s@%s: %s\n' "$who" "$HOST" "$cmd"
    return 0
  fi
  if [[ "$who" == root ]]; then as_root "$cmd"; else as_app "$cmd"; fi
}

cmd_ship() {
  local want="$1" yes="$2"
  [[ "$want" =~ ^[0-9a-f]{7,40}$ ]] || { echo "ship: '$want' is not a git sha" >&2; exit 2; }
  if ((!DRY_RUN)) && [[ "$yes" != 1 ]]; then
    echo "ship: refusing without --yes (every production deploy needs the owner's yes)" >&2
    exit 2
  fi

  git fetch --quiet origin main
  local sha
  sha=$(git rev-parse --verify --quiet "${want}^{commit}") || { echo "ship: $want unknown locally" >&2; exit 2; }
  git merge-base --is-ancestor "$sha" origin/main || { echo "ship: $sha is not on origin/main" >&2; exit 2; }

  echo "ship: target ${sha:0:7} ($(git log -1 --format=%s "$sha"))"
  ((DRY_RUN)) && echo "ship: dry run, nothing will be executed"

  remote app "cd $APP_DIR && git fetch --quiet origin main && git merge-base --is-ancestor HEAD $sha && git merge --ff-only $sha"
  remote app "cd $APP_DIR && pnpm install --frozen-lockfile"
  # The host .env sets NODE_ENV=development and Vite reads it, which ships React's
  # development bundle. A value in the environment beats .env.
  remote app "cd $APP_DIR && NODE_ENV=production pnpm build"
  remote app "cd $APP_DIR && if grep -q jsxDEV dist/client/assets/index-*.js; then echo 'build is a React development bundle' >&2; exit 1; fi"
  remote root "launchctl kickstart -k $APP_LABEL"
  remote app "for i in \$(seq 1 45); do curl -fsS --max-time 3 http://127.0.0.1:3001/api/health | grep -q '\"status\":\"healthy\"' && exit 0; sleep 2; done; echo 'app did not become healthy within 90s' >&2; exit 1"

  # The token is read on the host and passed to curl through stdin config, so it never
  # appears in argv, in this terminal or in logs.
  local purge
  purge=$(cat <<EOS
cd $APP_DIR
tok=\$(grep -E '^CF_API_TOKEN=' .env | head -1 | cut -d= -f2- | tr -d "\"'")
[ -n "\$tok" ]
printf 'header = "Authorization: Bearer %s"\n' "\$tok" \\
  | curl -sS --max-time 30 --config - -X POST "https://api.cloudflare.com/client/v4/zones/$CF_ZONE/purge_cache" \\
      -H 'Content-Type: application/json' --data '{"purge_everything":true}' \\
  | grep -o '"success":[a-z]*'
EOS
)

  if ((DRY_RUN)); then
    remote app "$purge"
    remote app "git -C $APP_DIR rev-parse HEAD   # must equal $sha"
    printf '[dry-run] local: GET %s<page> expecting 200 for: %s\n' "$SITE" "${KEY_PAGES[*]}"
    return 0
  fi

  local head
  head=$(as_app "git -C $APP_DIR rev-parse HEAD")
  if [[ "$head" == "$sha" ]]; then
    record PASS "host HEAD == target" "${head:0:7}"
  else
    record FAIL "host HEAD == target" "host ${head:0:7}, wanted ${sha:0:7}"
  fi

  local daemon_state
  daemon_state=$(rsh "sudo -n launchctl print $APP_LABEL 2>/dev/null | grep -m1 -E '^[[:space:]]*state ='" || true)
  if [[ "$daemon_state" == *running* ]]; then record PASS "app daemon" running; else record FAIL "app daemon" "${daemon_state:-unknown}"; fi

  local purge_out
  purge_out=$(as_app "$purge" 2>/dev/null || true)
  if [[ "$purge_out" == *'"success":true'* ]]; then
    record PASS "cloudflare purge" "success"
  else
    record FAIL "cloudflare purge" "${purge_out:-no response}"
  fi

  public_health
  local p code
  for p in "${KEY_PAGES[@]}"; do
    code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$SITE$p" || echo 000)
    if [[ "$code" == 200 ]]; then record PASS "page $p" 200; else record FAIL "page $p" "$code"; fi
  done

  print_table
  ((FAILED == 0)) || exit 1
  echo "ship: ${sha:0:7} is live"
}

main() {
  local mode="check" sha="" yes=0 arg
  local positional=()
  for arg in "$@"; do
    case "$arg" in
      --dry-run) DRY_RUN=1 ;;
      --yes) yes=1 ;;
      -h | --help) usage ;;
      -*) echo "unknown flag: $arg" >&2; usage ;;
      *) positional+=("$arg") ;;
    esac
  done
  [[ ${#positional[@]} -gt 0 ]] && mode="${positional[0]}"
  [[ ${#positional[@]} -gt 1 ]] && sha="${positional[1]}"

  cd "$(git rev-parse --show-toplevel)"
  case "$mode" in
    check) cmd_check ;;
    ship) [[ -n "$sha" ]] || usage; cmd_ship "$sha" "$yes" ;;
    *) usage ;;
  esac
}

main "$@"
