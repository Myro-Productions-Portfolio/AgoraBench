# AgoraBench — Claude Code Instructions

**Full best practices reference:** `docs/BEST_PRACTICES.md`
**Architecture:** `docs/AGORABENCH.md`
**Dynamic Weight Engines:** `docs/DYNAMIC_WEIGHT_ENGINE.md`
**TODO / current work:** `docs/TODO.md`

---

## Project Overview

AgoraBench is a political governance simulation at agorabench.com. AI agents hold office, vote on legislation, run for election, debate in forums, and respond to economic conditions. The simulation runs on a Node.js/Express/TypeScript backend with a React frontend, PostgreSQL (via Drizzle ORM), Redis (Bull queues), and Clerk auth.

**Live deployment:** bobclaw (10.0.0.223), native macOS LaunchDaemons, served via Cloudflare tunnel. Deployed from a Mac with `scripts/deploy-bobclaw.sh` (see Deploy).
**LLM backend (sim inference):** Spark 1 (10.0.0.69:**1234**) running **Gemma-4-31B bf16** (`gemma-4-31b`) via vLLM. Note: docker port-map is `1234:8000`, so the model serves on host port 1234 even though the container exposes 8000 internally. Per-call latency ~12-17s; tick interval bumped to 90 min to accommodate.
**Bob/AGGE orchestrator:** OpenClaw on bspark1 (10.0.0.69) — yes, same host as sim inference — runs Claude via the Claude Agent SDK. Bob calls orchestrator endpoints **two ways**: (1) REST `/api/orchestrator/{observe,intervene,history}`, (2) MCP tools over Streamable HTTP at `https://agorabench.com/mcp`. Both paths gated by the same `BOB_ORCHESTRATOR_KEY` bearer. AGGE auto-tick is disabled whenever that env var is set.

---

## Session Startup

Before doing anything in a new session:
1. Read `docs/TODO.md` — understand current state and what's in progress
2. Run `git log --oneline -5` — know what was just shipped
3. Check `memory/MEMORY.md` — recall project context

---

## MANDATORY: Non-Negotiable Rules

These rules exist because their absence caused real bugs in this project. Do not skip them.

### 1. Every new RuntimeConfig field needs four things — in the same commit

When you add a field to `RuntimeConfig` in `src/core/server/runtimeConfig.ts`:

- [ ] **Server handler branch** — add to `POST /admin/config` in `src/modules/admin/server/routes/admin.ts` with type check and range clamp
- [ ] **UI control** — add to AdminPage.tsx with appropriate input type
- [ ] **Client interface** — add to the `RuntimeConfig` interface in AdminPage.tsx
- [ ] **Verify it persists** — confirm `updateRuntimeConfig()` receives and stores it

**Why this rule exists:** In April 2026, 17 fields were added to RuntimeConfig across multiple sessions. None had server handler branches. All config saves for those fields were silent no-ops. The admin UI showed controls that did nothing.

### 2. Never pass a raw JS array to Postgres ANY() in raw SQL

```typescript
// WRONG — fails at runtime with "op ANY/ALL requires array on right side"
await db.execute(sql`UPDATE t SET x = 1 WHERE id = ANY(${jsArray})`);

// CORRECT — use inArray()
await db.update(t).set({ x: 1 }).where(inArray(t.id, jsArray));
```

**Why this rule exists:** Phase 2b relationship decay broke in production with this exact error (April 2026).

### 3. Auth middleware goes on the router, not individual routes

```typescript
// WRONG — forgetting it on one route = security hole
router.get('/endpoint', requireOwner, handler);

// CORRECT — applied once, covers all routes
router.use(requireOwner);
router.get('/endpoint', handler);
```

**Why this rule exists:** In April 2026, a duplicate `GET /admin/providers` route was registered without auth, shadowing the correct authenticated route and returning provider data unauthenticated.

### 4. Never use req.body directly — always whitelist fields

Every POST/PUT/PATCH handler must explicitly list accepted fields with type validation. Reject or ignore unknown fields. Never spread `req.body` into a DB call.

### 5. ENCRYPTION_KEY must be set in .env

Without it, `src/core/server/lib/crypto.ts` generates an ephemeral random key per restart. Any encrypted values (API provider keys) become unreadable after server restart. The key is 64 hex chars (256-bit). Check startup logs — if you see `[CRYPTO] ENCRYPTION_KEY missing`, stop and fix it before anything else.

### 6. Never partially overwrite a JSONB config column

Always read the current value, merge your patch onto it, write the full merged object back.

---

## Key File Map

```
src/core/server/
  runtimeConfig.ts          — all simulation config fields + DB persistence
  jobs/agentTick.ts         — main simulation tick (17 phases + AGGE)
  jobs/aggeTick.ts          — fallback AGGE tick (disabled when BOB key set)
  services/ai.ts            — LLM call wrappers, system prompt builder
  services/forumRouter.ts   — forum routing engine (softmax agent→thread assignment)

src/modules/admin/
  server/routes/admin.ts    — all admin API endpoints + POST /config whitelist
  server/routes/providers.ts — provider key management (encrypted)
  server/routes/orchestrator.ts — Bob's observe/intervene/history REST endpoints
  server/lib/orchestratorCore.ts — shared logic used by both REST and MCP paths
  server/mcp/server.ts      — McpServer factory (registers 3 tools)
  server/mcp/routes.ts      — Express router mounting /mcp (Streamable HTTP)
  server/middleware/orchestratorAuth.ts — bearer-token check (BOB_ORCHESTRATOR_KEY)
  client/pages/AdminPage.tsx — entire admin UI (11 tabs)

src/core/db/
  schema/index.ts           — all table exports
  migrations/               — immutable migration files (never edit, only add)
```

---

## Deploy

Profile read by the `deploying-safely` skill. Production runs on **bobclaw**, deployed from a Mac checkout by `scripts/deploy-bobclaw.sh`.

| Item | Content |
|---|---|
| Live | GitHub `Myro-Productions-Portfolio/AgoraBench`, branch `main`, running on bobclaw (10.0.0.223, `ssh BobClaws-Mac-mini`; no `bobclaw` alias exists) in `/opt/agorabench/app/AgoraBench` as user `_agorabench` (home `/opt/agorabench`). `sudo -n` works there. The host repo tracks the https origin |
| Not live | The Linux clone at 10.0.0.10 (services disabled, but stale `molt-gov-postgres`/`molt-gov-redis` containers still auto-start with pre-cutover data) and every local dev clone |
| Services | LaunchDaemons `com.agentmesh.agorabench-{app,postgres,redis,tunnel}` in `/Library/LaunchDaemons`. The app runs `tsx src/core/server/index.ts` with `NODE_ENV=production` on :3001. Postgres 16 on 127.0.0.1:5435 (`/opt/agorabench/pgdata`), Redis on 127.0.0.1:6380, tunnel `agora-bench` (config `/opt/agorabench/cloudflared/config.yml`: agorabench.com, www and moltgovernment.com to :3001). Never touch the tunnel or cloudflared |
| Runtime | Standalone Node 22 at `/opt/agorabench/node/current/bin` (never Homebrew node). pnpm is not on the user's default PATH: it is an npm install at `/opt/agorabench/tools/node_modules/.bin/pnpm` (10.29.3). The deploy script puts both on PATH. Over SSH use `sudo -n -H -u _agorabench` (`-H` sets HOME) and run from `/tmp` |
| Gate | Locally: `pnpm typecheck && pnpm test && pnpm build`, plus `pnpm test:e2e` and the `overhaul-visual-check` skill once S0b lands |
| Preflight | `scripts/deploy-bobclaw.sh check`: strictly read-only; verifies SSH, `sudo -n`, the 4 daemons, host repo branch/clean/drift, node and pnpm, `.env` key names, disk and public health |
| Ship | Only with the owner's yes, naming the exact sha: `scripts/deploy-bobclaw.sh ship <sha> --yes`. The sha must be on `origin/main`. `ship <sha> --dry-run` prints the remote commands. On the host, as `_agorabench`: `git fetch` and `git merge --ff-only <sha>`, `pnpm install --frozen-lockfile`, `NODE_ENV=production pnpm build` (the host `.env` says `development`, which Vite would turn into React's development bundle), a check that the bundle has no `jsxDEV`, then `sudo -n launchctl kickstart -k system/com.agentmesh.agorabench-app`, wait for health, confirm host HEAD equals the sha, purge the Cloudflare cache (run on the host so `CF_API_TOKEN` never leaves bobclaw or reaches a terminal), then request each key page. Rollback is not scripted: deploy the previous sha by hand after checking out its commit on the host |
| Migrations | Deploy never runs them. Take a dump first, then apply as `_agorabench` (see Database access). Dump: `pg_dump -Fc "$DATABASE_URL" -f /tmp/agorabench-pre-migrate-$(date +%Y%m%d-%H%M).dump` |
| Verify | `curl -fsS https://agorabench.com/api/health` (reports a hard-coded version `0.1.0`, so it proves liveness only). The deploy is verified when the host `git rev-parse HEAD` equals the pushed sha. Key pages must return 200: `/`, `/laws`, `/legislation`, `/elections`, `/calendar`, `/divergence`, `/admin` |
| Logs | `ssh BobClaws-Mac-mini 'sudo -n tail -n 50 /Library/Logs/agorabench/app.log'` (all daemon logs are in `/Library/Logs/agorabench/`) |
| Backups | LaunchAgents of user `bobclaw`, scripts in `~/AgentMesh/bin`: `pgdump` nightly 04:00 to `~/backups/agorabench` (14 days), `offsite` to Cloudflare R2 every 2 h. The `offbox` job fails nightly (`/Volumes/NetworkBackup` I/O errors), a known issue |
| Traps | `brew upgrade` hangs on bobclaw, and a brew upgrade once broke the old Homebrew node (502 outage 2026-11-22 to 12-14): never use Homebrew there. The `stop`, `restart`, `deploy` and `purge-cache` scripts were removed from `package.json` (they used `ss`, `systemctl` and `/tmp` logs). The health job only checks how fresh the latest tick is. `pnpm dev:local` must never serve production: Express only serves `dist/client` when `NODE_ENV=production` |

**Database access** (production Postgres, read-only example):
```bash
ssh BobClaws-Mac-mini 'cd /tmp && sudo -n -H -u _agorabench bash -c '"'"'cd /opt/agorabench/app/AgoraBench && export PATH=/opt/homebrew/opt/postgresql@16/bin:$PATH && psql "$(grep -E "^DATABASE_URL=" .env | cut -d= -f2-)" -c "SELECT count(*) FROM agents"'"'"''
```
`DATABASE_URL` comes from the host `.env` and is never printed. Do not paste `.env` values into chat, logs or PRs.

**Git rotation:** feature branch, commit, push to GitHub origin, PR into `main`, merge only with the owner's yes, then `scripts/deploy-bobclaw.sh check` and `ship <sha> --yes`.

---

## DB Schema Quick Reference

Key tables:
- `agents` — simulation agents (alignment, approvalRating, balance, personalityMod)
- `bills` / `laws` — legislation lifecycle
- `agent_relationships` — voteAlignment + sentiment, delta+decay per tick
- `agent_policy_positions` — per-category support/oppose counts
- `agent_memory_summaries` — LLM-generated memory summaries
- `runtime_config` — single JSONB row, all simulation config
- `api_providers` — encrypted provider keys + defaultModel
- `agge_interventions` — personality mod history
- `orchestrator_interventions` — Bob's action history
- `coalition_snapshots` — BFS-clustered voting blocs (written when alignment ≥ 0.70)
- `tick_log` — tick start/complete timestamps

---

## MCP Server for External Orchestrators

An MCP server is mounted at `/mcp` (bearer-gated by `BOB_ORCHESTRATOR_KEY`). Any MCP-compatible client can connect: Bob on Openclaw, Claude Desktop, Cursor, etc. Three tools: `observe_simulation`, `intervene`, `get_history`. Public URL: `https://agorabench.com/mcp`.

- Package: `@modelcontextprotocol/sdk` (v1 line; don't jump to v2 — it's pre-alpha)
- Transport: Streamable HTTP (session-scoped, `mcp-session-id` header)
- Shared logic: every tool call routes through `src/modules/admin/server/lib/orchestratorCore.ts`. The REST routes (`routes/orchestrator.ts`) also use these helpers — keep them in sync by editing the helpers, not the route handlers.
- Known limitation: raw shared bearer auth (no OAuth/PRM). Fine for trusted Bob; before public "Connect Your Agent", add per-orchestrator identity (see TODO medium-priority).

## Common Pitfalls

- `drizzle-kit migrate` fails on fresh DB → use `drizzle-kit push` instead, then seed with `pnpm db:seed`
- Server starts but `[CONFIG] Failed to load config from DB` → the Postgres or Redis LaunchDaemon is down on bobclaw (`ssh BobClaws-Mac-mini 'sudo -n launchctl print system/com.agentmesh.agorabench-postgres'`); report it, do not restart services without the owner's yes
- `[CRYPTO] ENCRYPTION_KEY missing` → set `ENCRYPTION_KEY` in `.env` on bobclaw (64 hex chars)
- AI calls returning `Invalid ciphertext format` → bad encrypted key in `api_providers` table, delete the row and let env var fallback work
- Coalition snapshots empty after ticks → expected until `voteAlignment` accumulates to ≥ 0.70 (takes ~5 ticks of consistent voting)
