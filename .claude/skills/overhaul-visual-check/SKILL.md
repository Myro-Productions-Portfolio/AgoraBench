---
name: overhaul-visual-check
description: Use before every overhaul PR and deploy. Restores the frozen production snapshot, runs a production build locally with background jobs disabled, runs the Playwright suite against live and local at desktop and mobile, and writes a live-vs-local contact sheet.
---

# Overhaul visual check

Run from the repo root. Every command that launches Chromium runs with the Bash sandbox disabled (a sandboxed launch crashes and pops a dialog on the owner's screen).

## 1. Snapshot

```bash
scripts/snapshot-restore.sh
```

Copies the newest bobclaw pg_dump to `~/.cache/agorabench-snapshots/` and restores it into `agorabench_snapshot` on the local docker Postgres (:5435). It skips both steps when the local copy already matches the newest dump. It never touches `molt_government`. The dump holds user emails: never commit it, never print rows.

## 2. Local server

```bash
scripts/e2e-local-server.sh start
```

Runs `pnpm build`, then starts the app on :3001 with `NODE_ENV=production`, `JOBS_DISABLED=1`, and DATABASE_URL and REDIS_URL pointed at 127.0.0.1 (snapshot database, redis :6380). The PID is saved to `test-results/overhaul/local-server.pid`. The script refuses to start unless jobs are disabled and both hosts are 127.0.0.1, and checks the boot log for the jobs-disabled line. Without that guard a local server would fire about 44 inference calls at the shared GPU box next to production.

Never print `.env` values or full connection strings.

## 3. Suites

```bash
E2E_TARGET=live  pnpm test:e2e
E2E_TARGET=local pnpm test:e2e
```

Both run the `desktop` (1440x900) and `mobile` (390x844) projects. Known failures live in `tests/e2e/known-failures.ts` and show as expected failures. A route listed there that now passes turns red: remove its entry. Any failure not in the map is a regression.

## 4. Contact sheet

```bash
pnpm test:e2e:sheet
```

Writes `test-results/overhaul/contact-sheet.html`: every route and viewport, live next to local, from the captures in `test-results/overhaul/<target>/<project>/`. Open it and review it before reporting.

## 5. Stop

```bash
scripts/e2e-local-server.sh stop
```

Stops only the saved PID. Close any browser you opened. Never `pkill` or `killall`, and leave the servers on :4517 and :4519 alone.
