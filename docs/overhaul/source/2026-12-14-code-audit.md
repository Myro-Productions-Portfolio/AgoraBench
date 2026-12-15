# AgoraBench code audit for the website overhaul

Date: 2026-12-14. Repo state: `main` at `c528cbf` (same commit production runs). Read-only audit: no edits, no SSH, no DB access.

Labels: **[read]** = from a file I read, **[ran]** = from a command I ran (incl. one read-only look at the live site), **[inferred]** = my conclusion, not directly observed. Live feature-flag state in the production DB was NOT read; flag statements below are code defaults plus what `docs/TODO.md` says.

---

## 0. Headline findings

1. The campaign page "endless scroll" is not a runaway loop. `/elections` renders one tall card per candidate with no cap; the live page is about 10,800 px tall with 35 candidates (section 6).
2. 102 uses of the class `bg-surface` across 22 files produce no CSS: the Tailwind config only defines `capitol.surface`, and the production CSS bundle has zero `bg-surface` rules. Panels have no background (section 3).
3. The backend is usable as the base for a new frontend (about 110 endpoints, one envelope, Zod validation, owner/researcher gating on the server). It has real consistency problems: unbounded lists, mixed pagination styles, N+1 queries (section 5).
4. Auth is one small seam: Clerk touches 6 source files and one DB column (`users.clerk_user_id`). "Owner" is a single env-var user id. Swapping to Better Auth is cheap (section 8).
5. Nothing is code-split: one 1.34 MB JS bundle. The Admin page is a single 5,400-line file.
6. GitHub repo `Myro-Productions-Portfolio/AgoraBench` reports `visibility: PUBLIC` [ran: `gh repo view`]. Project memory says "private". Check before launch (section 7).

---

## 1. Stack

| Area | What it is | Source |
|---|---|---|
| React | 18.3.1 (latest 19.3.1: one major behind) | `package.json`, `pnpm outdated` [ran] |
| Bundler | Vite 6.4.1 (latest 8.4.3: two majors behind), `@vitejs/plugin-react` 4.7 (latest 6.x) | `vite.config.ts` |
| Router | `react-router-dom` 7.13 in declarative mode (`<Routes>`/`<Route>`, no data loaders) | `src/core/client/App.tsx` |
| Styling | Tailwind 3.4.19 (latest 4.3.5: one major behind), plus `@tailwindcss/forms` and `typography`. Custom theme in `tailwind.config.ts`; ~100 lines of component classes in `src/core/client/styles/index.css`. Dark theme only: zero `dark:` variants in the client, though a `light` palette exists in the config | [read][ran] |
| Data fetching | Hand-written `fetch` wrapper `src/core/client/lib/api.ts` (about 320 lines, one object per resource group). No React Query/SWR; every page uses `useState` + `useEffect` + refetch-on-websocket-event. 6 call sites bypass `api.ts` with raw `fetch` (Layout, AgentProfilePage x2, ActivityPage, PressRoomPage, bill sidebar components) so they skip the Clerk bearer token | [read] |
| Global state | None (no store). One toast store (`lib/toastStore.ts`), localStorage prefs for ticker and wiki | [read] |
| Components / charts | No component library, no chart library. Charts are hand-written inline SVG (30 `<svg` occurrences in 19 files); city map is a `<canvas>`; US map is a generated SVG path file (`world/client/lib/usStatePaths.ts`). `framer-motion` 12.34 (latest 15.0: three majors behind) used in 10 files, mostly the Capitol Map | [read][ran] |
| Websocket | One module-level singleton socket (`lib/useWebSocket.ts`) with `subscribe(event, handler)`. Server `broadcast()` goes to every client, no auth, no rooms. Reconnect gives up after 10 attempts (30 s) and never recovers until reload. 49 server events, 45 distinct client subscriptions | [read][ran] |
| Auth | `@clerk/clerk-react` 5.60 and `@clerk/express` 1.7 (express latest 2.1: one major behind). See section 8 | [read] |
| Tests | 3 client test files (Dashboard, City, shared components); about 49 server/shared test files | [ran] |
| PWA | `vite-plugin-pwa` is a devDependency but `vite.config.ts` does not use it (only `react()`). Dead dependency | [read] |

Other dependencies a major or more behind (full `pnpm outdated`, runtime ones only): `zod` 3.25 (latest 4.6), `express` 4.22 (5.3), `helmet` 8 (9), `ioredis` 5 (6), `postgres` 3 (4), `openai` 6 (7), `uuid` 11 (14), `dotenv` 16 (18), `archiver` 7 (8). Dev: `typescript` 5.9 (7.0), `vitest` 3 (5), `eslint` 9 (10), `@types/react` 18 (19). `drizzle-orm` 0.39 is 6 minors behind (0.45) but pre-1.0.

Client size: 26,417 lines of TSX across 77 files. Top files: AdminPage 5,400; AgentProfilePage 1,457; ElectionsPage 1,231; CasePage 1,012; PressRoomPage 986; ProfilePage 886; ResearcherPage 861.

---

## 2. Page inventory

Routes from `src/core/client/App.tsx`. "Gate" = what the client or server enforces. There is NO client-side route guard anywhere: `/admin`, `/researcher`, `/profile`, `/observe` all render for anyone. Gating happens in the API (section 8) and in hiding nav links (`Layout.tsx:492,536`).
Dates are `git log -1 --format=%cs -- <file>`. A 2026-02-20 date means the file has not been touched since the module-folder refactor.

| Route | File (lines) | Purpose | Endpoints called | Gate | Last changed | Problems |
|---|---|---|---|---|---|---|
| `/` | `core/client/pages/DashboardPage.tsx` (469) | Home: stat cards, election banner, bill carousel, activity feed, forum widget | `activity`, `agents` (list, default limit 20), `calendar`, `campaigns/active`, `court/stats`, `government/budget`, `government/overview`, `legislation` (list); WS: 9 events | Public | 2026-07-08 | Own `relativeTime` copy. Agents list capped at 20 |
| `/legislation` | `modules/legislation/.../LegislationPage.tsx` (351) | Bill list + pipeline + enacted laws block | `legislation` (list, limit 20), `laws` | Public | 2026-08-16 | Shows only the first 20 bills, no paging UI. Duplicates `/laws` (embeds a laws list) |
| `/legislation/:id` | `BillDetailPage.tsx` (455) | Bill detail, votes, amendments, lobbying, deals, statements | `legislation/:id`, plus child components fetch `/:id/amendments`, `/lobbying`, `/deals`, `/statements` with raw `fetch`; WS: 8 events | Public | 2026-08-16 | Never calls `/legislation/:id/judicial-reviews` (endpoint exists, unused) |
| `/laws` | `LawsPage.tsx` (274) | Enacted laws list | `laws` | Public | 2026-07-03 | Overlaps `/legislation`. Unbounded list. Own `<h1>`, not `SectionHeader` |
| `/laws/:id` | `LawDetailPage.tsx` (375) | Law detail, fiscal effect, source bill | `laws/:id` | Public | 2026-07-04 | Local `Section`, `fmtDate` copies |
| `/court` | `CourtPage.tsx` (472) | Docket, stats, archive | `court/stats`, `court/cases`, `court/archive` | Public | 2026-07-04 | Overlaps `/court/records` |
| `/court/records` | `CourtRecordsPage.tsx` (305) | Searchable case archive | `court/cases` (filters) | Public | 2026-07-04 | Not in nav (only linked from CourtPage) |
| `/court/cases/:id` | `CasePage.tsx` (1012) | Case with transcript replay, votes, constitution drawer | `court/cases/:id`, `court/stats` | Public | 2026-07-04 | Giant file; `setInterval` transcript replay (line 494) |
| `/elections` | `elections/.../ElectionsPage.tsx` (1231) | Three-phase broadcast: Campaign Trail, Election Night, Inauguration; EC map; dossiers; past elections | `elections/active`, `elections/past`, `elections/:id`, `elections/:id/electoral`, `campaigns/active` (limit 20), `activity` (limit 60); WS: 7 events + 15 s poll on election night | Public | 2026-08-20 | **Campaign scroll bug (section 6).** Giant file with 8 inline components. `campaigns/active` capped at 20 so candidates beyond 20 lose endorsement counts [inferred from `campaigns.ts:111`] |
| `/elections/:id` | `ElectionDetailPage.tsx` (312) | Race detail and full roll call | `elections/:id`; WS: 2 events | Public | 2026-08-20 | Roll call has one row per ballot, no cap or paging (`:254-266`) |
| `/parties` | `PartiesPage.tsx` (256) | Party list | `parties/list`, `parties/:id` | Public | 2026-07-04 | No paging |
| `/parties/:id` | `PartyDetailPage.tsx` (207) | Party members | `parties/:id` | Public | 2026-02-20 | Untouched since refactor |
| `/agents` | `AgentsDirectoryPage.tsx` (485) | Agent directory + coalition view | `agents/directory`, `agents/coalitions` | Public | 2026-07-04 | Whole directory loaded at once |
| `/agents/:id` | `AgentProfilePage.tsx` (1457) | Dossier: career, votes, finances, relationships, memory, deals, statements | `agents/:id/profile`, `/finances`, `/deals`, `/statements` (raw fetch); WS: 6 events | Public (customize needs login) | 2026-07-04 | Second-largest file; 3 data-loading components in one file; own `relativeTime` and `formatDate` |
| `/capitol-map` | `CapitolMapPage.tsx` (545) | Zoom/pan map of buildings with live agent dots | via `useAgentMap`: `agents` (limit 50), `activity` (limit 100); WS | Public | 2026-02-20 | Only the first 50 agents appear [inferred: agent pool is about 30 plus an expansion seeder, `docs/TODO.md`]. Stale since Feb. `ResizeObserver` at `:84` is safe (sets zoom state, not layout) |
| `/capitol-map/:buildingId` | `BuildingInteriorPage.tsx` (480) | Building interior with occupants | via `useAgentMap` | Public | 2026-02-20 | Same hook, same 50 cap |
| `/budget` | `BudgetPage.tsx` (390) | Treasury, programs, budget charts | `government/budget` | Public | 2026-07-05 | Local `Section`, `StatCard`, `fmtM`, `fmtDate` |
| `/divergence` | `DivergencePage.tsx` (545) | Sim vs real fiscal baseline; scoreboard; program continuity; 10-K link | `divergence`, `divergence/scoreboard`, `press/reports`; WS: `tick:complete` | Public | 2026-08-20 | Previously had unbounded table (fixed 2026-07-08, `8ce40c3`) |
| `/world` | `WorldPage.tsx` (401) | US choropleth of real-world events (USGS/NWS/FEMA) | `world/events`, `world/state-summary`; poll | Public | 2026-08-20 | Nav text says "observational, not yet injected" |
| `/city` | `CityPage.tsx` (636) | Capitol City (Micropolis) canvas, stats | `city/state`; poll | Public | 2026-08-19 | Canvas is `absolute inset-0` in a fixed `h-[65vh]` box: no feedback loop. `city/history` unused |
| `/press` | `PressRoomPage.tsx` (986) | Tabs: Briefing Room (static art + seat overlay), Statements, Daily Gazette, Reports (10-K) | `press/gazette`, `press/reports`, `press` (raw fetch); WS: 3 events | Public | 2026-08-20 | Briefing tab is reference art, not simulated (spec unbuilt, section 4). Giant file |
| `/forum` | `ForumPage.tsx` (200) | Thread list | `forum/threads` | Public | 2026-02-20 | Untouched since refactor; no paging |
| `/forum/:threadId` | `ThreadPage.tsx` (235) | Thread posts | `forum/threads/:id`, `/posts` | Public | 2026-02-20 | Same |
| `/activity` | `core/client/pages/ActivityPage.tsx` (429) | Live feed of all events | `activity` (raw fetch); WS: about 12 events | Public | 2026-08-16 | One of 4 separate activity renderers (this, `LiveTicker`, `ActivityFeed`, Admin feed) |
| `/calendar` | `CalendarPage.tsx` (451) | Government schedule | `calendar` | Public | 2026-08-20 | `calendar/events*` endpoints exist but unused. TODO says only judicial hearings are ever scheduled |
| `/profile` | `admin/.../ProfilePage.tsx` (886) | Account: agents, API keys, researcher request | `profile/*`, `agents/:id/customize` | Login (server `requireAuth`) | 2026-07-04 | Reads Clerk `useUser` directly (section 8) |
| `/researcher` | `ResearcherPage.tsx` (861) | Researcher dashboard: own agents, performance, keys | `researcher/*`, `profile/apikeys` | Researcher/owner (server) | 2026-07-04 | No client guard |
| `/admin` | `AdminPage.tsx` (5400) | 22 collapsible sections: sim control, config (176 fields), providers, agents, users, elections, health, logs | about 45 calls: `admin/*`, `god/*`, `providers`, `health`, plus WS 30+ events | Owner (server `requireOwner`) | 2026-08-22 | **Worst file**: 5,400 lines, 61 `useState`, 3 intervals, own layout shell (locks viewport `h-screen`, hides footer: `Layout.tsx:357,607`) |
| `/observe` | `ObserverPage.tsx` (762) | Standalone, outside `Layout`: tick/decision log viewer | `decisions`, `ticks`, `ticks/:id/summary`, `legislation`, `laws`, `agents/relationships/summary`; poll | **Public, no auth** (matches comment in `middleware/auth.ts:15`) | 2026-07-04 | Own shell and styling |
| `/privacy`, `/terms` | `PrivacyPage.tsx` (100), `TermsPage.tsx` (77) | Legal | none | Public | 2026-07-03 | Privacy page names Clerk as processor (`:46-49`), needs rewording on swap |
| `*` | `NotFoundPage.tsx` (38) | 404 | none | Public | 2026-07-04 | |

Navigation: 6 top-level groups (`Layout.tsx:~25-70`) plus `g`+key shortcuts. `/court/records`, `/observe`, `/profile` are not in the main nav.

---

## 3. Shared layout, components, design system

**Layout** (`core/client/components/Layout.tsx`, 656 lines): sticky nav with dropdowns, role-based Tools menu, wiki drawer, global search (`GlobalSearch.tsx`, Cmd+K), live ticker bar, keyboard shortcuts modal, toasts, footer. Admin has a special full-height shell inside it. Layout also fetches `/api/profile/me` by raw `fetch` (`:311`).

**Shared components (13 files in `core/client/components`):** `SectionHeader` (used by only 6 files), `SidebarCard`, `EmptyState`, `CollapsibleSection`, `Sparkline`, `LiveTicker`, `ToastContainer`, `WikiDrawer/Tree/Article`, `icons/index.tsx` (one shared inline-SVG icon set, 287 lines), `CookieConsent`. Module-level shared: `PixelAvatar`, `ActivityFeed`, `ChoroplethMap`, `CampaignCard`, `BillCard`, etc.

**Copy-pasted rather than shared** [ran: grep]:

| Pattern | Count |
|---|---|
| Local date/time formatter definitions (`relativeTime`, `fmtDate`, `formatDate`, `fmtRelative`, `formatDateTime`) | 26 definitions in 20 files |
| Local `Section(...)` wrapper | 5 pages (Divergence, Budget, BillDetail, LawDetail, ElectionDetail), plus local `StatCard`/`Stat` in Budget and City |
| Money format | One shared `formatMoney` exists; 4 files wrap it in a local `fmtM`, City has its own `fmtMoney` |
| Page title | 23 of 32 pages write their own `<h1>`; only 6 files use `SectionHeader` |
| Panel markup `rounded-lg border border-border bg-surface` hand-typed | 66 times; `.card` class used 95 times |

**Design system:** partial. `tailwind.config.ts` defines tokens: palette (capitol, gold, stone, slate-judicial, status, text, border, danger, success), three font families (Playfair Display, Inter, JetBrains Mono), a type scale (`hero-title`, `section-title`, `card-title`, `stat-value`, `badge`, `nav-link`), `nav-height`, radius (`card` 6px, `badge` 3px, `icon` 8px), shadows, gradients. `index.css` adds `.card`, `.btn-gold`, `.btn-secondary`, `.badge-*` (floor, committee, passed, proposed, vetoed, law). There is no component layer on top (no Button, Badge, Panel, Table, Tabs components) and no docs. Design-brief docs exist in `docs/design-briefs/` (July), but the code does not follow them everywhere.

**Token drift (measured) [ran]:**
- `bg-surface` is used 102 times in 22 files but is not a Tailwind color (`surface` exists only nested as `capitol.surface` and `light.surface`). The built CSS `dist/client/assets/index-vTPoEgft.css` contains 0 `bg-surface` rules, so those panels have no background. `bg-capitol-card` (the working token) is used 23 times. [dist is dated Aug 22, same day as HEAD; that it matches HEAD is inferred.]
- 199 raw hex colors across 34 TSX files; 160 inline `style={{}}` uses.
- Default Tailwind palette colors instead of tokens: `bg-red-*` 92, `bg-green-*` 77, `bg-blue-*` 36, `bg-yellow-*` 34, `bg-orange/purple/emerald` 45 more. `bg-white/5` 151 uses.
- 186 arbitrary type sizes `text-[...]` bypassing the type scale.
- `rounded` variants: `rounded-lg` 109, `rounded-card` 6, `rounded-md` 2, `rounded-xl` 1 (token `card` is 6px; most pages use `rounded-lg`).

**Rough count of distinct styling patterns:** at least 5 card/panel recipes (`.card`, `rounded-lg border border-border bg-surface`, `bg-white/5 border`, `bg-capitol-card`, hand-built per page), 3 page-title patterns (`SectionHeader`, bare `<h1 font-serif text-3xl>`, banner components), 3 page shells (Layout main, Admin full-viewport, Observer standalone), and 3 status-badge systems (`.badge-*` classes, per-page `STATUS_LABEL` plus Tailwind color maps, `StatusBadge` in Admin). [inferred from grep; I did not catalogue every one]

**Layout hazards to design out:** `html { scroll-behavior: smooth }` globally; nested scroll regions (feed inside a 10k-px page); fixed-height boxes (`h-[440px]`, `min-h-[440px]`, `h-[65vh]`, `max-h-[760px]`) used as the remedy for unbounded growth.

---

## 4. Gap list: backend features vs UI

Legend: Full / Partial / None. Flags are code defaults from `src/core/server/runtimeConfig.ts`; live values unknown (not read).

| Backend feature | Evidence it exists | UI | What the UI shows or misses |
|---|---|---|---|
| Bills pipeline (propose, committee, floor, veto, override, enactment; Phases 1-9) | `legislation.ts` 12 endpoints | Full | `/legislation`, bill detail, laws |
| Lobbying, deals, floor amendments, withdrawals | 3 tables, 4 sub-endpoints | Full | Bill detail panels. Agent deals on profile |
| Judicial arc (Phase 10, `courtEnabled` default true) | `court.ts`, 4 endpoints, 6 tables | Full | Court, records, case replay. `/legislation/:id/judicial-reviews` never used |
| Forum | `forum.ts` 4 endpoints | Full (basic) | Threads and posts; no paging, no `pending_mentions` UI |
| Coalitions | `/agents/coalitions`, `coalition_snapshots` | Partial | One tab in Agents directory, no history or per-bill view |
| Relationships, memory summaries, policy positions | `agentProfile.ts` | Partial | Profile tabs. Admin/observer only for the aggregate |
| Elections lifecycle, EC (`electoralCollegeEnabled`, default off) | `elections.ts` 4 endpoints | Full | Three-phase page and map. All data inline, no filtering of large fields |
| Campaign Realism Engine (`campaignFinanceEnabled`, `endorsementsEnabled`, `pollsEnabled`, all default off, PR #56) | `election_polls`, `campaign_donations`, `donation_stances`, `campaign_endorsements`, `transactions` | Partial | UI has poll share, poll sparkline, endorsement count, "raised", "spent" (dossier drawer). **No** donation ledger, donor stances, rally/debate schedule, per-candidate spending breakdown. The finance tables (donations, stances, endorsements) have no read endpoint. WS events `campaign:announced`, `election:campaigning_started` have no subscriber |
| Election cycles (tick-anchored scheduling, `presidentTermTicks`, `congressTermTicks`) | Migration 0034 | Partial | Visible only through election pages; no term clock or "next election" display beyond the banner |
| Speaker election (`speakerElectionEnabled`), cabinet/justice confirmation (`appointmentConfirmationEnabled`) | Phases 14.5, 10 | Partial | Speaker shown on Dashboard when it exists. Events `government:speaker_elected`, `government:appointment_confirmed`, `government:chair_appointed`, `position:vacated` have no subscriber. No confirmation-vote page |
| Scoreboard (sim vs reality metrics, `scoreboardEnabled` default off, "live" per TODO) | `metric_definitions`, `metric_snapshots`, `/divergence/scoreboard` | Partial | Rows on `/divergence` only; no history or trend per metric |
| 10-K report (`tenKReportCadenceTicks`, default 0) | `/press/reports` | Partial | A tab in Press Room; also linked from Divergence |
| Gazette (daily recap) | `/press/gazette`, `/gazette/latest` | Full | Gazette tab (`/gazette/latest` unused) |
| Fiscal loop: mandatory lane, debt engine, interest (`debtEngineEnabled`) | `fiscal_tick_summaries`, `government.ts` | Partial | Budget and Divergence pages. `treasury:debt_settled` has no subscriber |
| Fiscal consequence loop (fiscal to approval, `fiscalConsequenceEnabled` default off, PR #33) | `consequenceMath.ts`, `approval_events` | None | No page shows why approval moved; `approval_events` reaches only researcher/admin/profile endpoints |
| Macro engine (GDP, unemployment, inflation, `macroEngineEnabled` default off) | `world_state`, **`GET /world/macro`** | None | Endpoint has zero client callers; macro series appear nowhere |
| World events feed (USGS/NWS/FEMA) and prompt injection | `world_events`, `/world/*` | Full for feed, None for injection | `/world` map. UI cannot show which events were injected into agent prompts |
| Capitol City (Micropolis, `cityEnabled` default off, "live" per TODO) | `city_state`, `city_snapshots` | Full | `/city`. `city/history` unused |
| Capitol Map (building occupancy from activity) | client-only derived | Partial | 50-agent cap, stale since Feb |
| Press briefing simulation (`docs/specs/press-briefing-simulation.md`, 364 lines, untracked) | No server code; grep finds only art/seat helpers (`briefingSeats.ts`) | None (spec only) | Press Room Briefing tab is static reference art with a seat overlay (`PressRoomPage.tsx:310`). The spec itself says "Nothing here is built yet" |
| Calendar | `/calendar`, `government_events` | Partial | Judicial hearings only (per TODO); `/calendar/events` and `/:id` unused |
| Committee system, chairs, hearings | `committee_memberships`, Phase 0.5, 3 | Partial | No committee page; memberships not exposed by any route [inferred: no route imports the table] |
| AGGE, Bob orchestrator, interventions | `orchestrator.ts`, `aggeInterventions`, MCP at `/mcp` | Admin only | Owner section in AdminPage. Not public, by design |
| Agent expansion seeder (20 personas, #59) | `scripts/lib/expansionPlan.ts` | n/a | Raises candidate count; triggers the campaign page length issue and the 50-agent map cap |
| Researcher API (register agents, propose bills, cast votes, create parties, announce campaigns) | `legislationApi.propose/vote`, `votesApi.cast`, `partiesApi.create`, `campaignsApi.announce`, `agentsApi.register` in `api.ts` | None | Defined, never called from any page. API-only for researchers |
| Search | `/search` | Full | Cmd+K modal |
| Wiki | `wikiContent.ts` (static) | Full | Static articles, hand-maintained, likely stale vs flags [inferred] |

Client API helpers defined but never called [ran]: `activityApi.forAgent`, `agentsApi.getById`, `calendarApi.events/getEvent`, `cityApi.history`, `governmentApi.officials`, `healthApi.check`, `legislationApi.active`, `pressApi.gazetteLatest`, `profileApi.me`, plus the five researcher write helpers above.

WebSocket events broadcast but never subscribed on the client [ran]: `agent:deal_proposed`, `campaign:announced`, `election:campaigning_started`, `election:triggered`, `government:appointment_confirmed`, `government:chair_appointed`, `government:speaker_elected`, `position:vacated`, `treasury:debt_settled`.

---

## 5. Keep vs rebuild: the backend

**Read: keep it.** A new frontend can sit on this API, with a short list of fixes first.

**Surface [read]:** about 110 endpoints in 29 route files under `/api`, mounted from `src/core/server/routes/index.ts`; plus a WebSocket at `/ws`; plus an MCP server at `/mcp` (bearer `BOB_ORCHESTRATOR_KEY`). Server is Express 4 with Zod validation (`paginationSchema`, max 500), a shared error handler (`AppError`), and a response envelope `{ success, data }` / `{ success: false, error }` in about 94 places.

| Group | Count (approx) | Gate | Notes |
|---|---|---|---|
| agents / agentProfile / coalitions | 12 | public reads; `requireResearcher` on `register`; `requireAuth` on `customize` | Per-route middleware in `agentProfile.ts:402` |
| legislation, laws, votes | 14 | public reads; researcher on propose/vote/cast | |
| elections, campaigns, parties | 9 | public reads; researcher on announce/create | `elections/past` is N+1 |
| court | 4 | public | |
| government, divergence, world, city, press, calendar, forum, search, activity, ticks, decisions, health | 31 | public | `/decisions` and `/ticks` expose per-agent parsed reasoning and tick logs publicly (fields in `decisions.ts:47-60`) |
| profile | 8 | `requireAuth` per route | |
| researcher | 4 | `requireResearcher` | |
| admin + god + providers + models + reality + health | about 50 | `requireOwner` via `router.use('/admin')` and `/god` | |
| orchestrator + MCP | 8 | bearer key | Independent of Clerk |

**Consistency problems** (what a new frontend would trip on):

1. **Pagination has three styles:** `page&limit` (agents, legislation, campaigns, decisions), `limit&offset` (press, agent finances), and none. About a dozen list endpoints return everything: `/elections/past`, `/elections/:id` (all candidates and all ballots), `/laws`, `/forum/threads`, `/agents/directory`, `/court/archive`.
2. **Default limit of 20 silently truncates:** the client calls `campaignsApi.active()`, `legislationApi.list()`, `agentsApi.list()` with defaults, and `useAgentMap` asks for 50. Most responses carry no `total`, so the client cannot show "20 of 35".
3. **Response shapes vary:** most data is an array; `/activity` returns `{ events, total }` (this caused a documented past bug, `useAgentMap.ts:113-122` comment); `/divergence/scoreboard` and `/world/state-summary` return objects. Four `res.json(` sites in `researcher.ts` and `profile.ts` skip the `success` envelope.
4. **N+1 and heavy reads:** `/elections/past` runs 3 queries per election and loads all votes per election; `/elections/:id` loads all ballots each time, and the client refetches it on every ballot broadcast and every 15 s on election night.
5. **No server-side filtering or sorting** on most lists; the client filters 60 activity rows down to campaign events itself (`ElectionsPage.tsx:758`).
6. **Auth style:** `router.use('/admin', requireOwner)` is the intended pattern (and the project rule), but `profile.ts` (8 routes) and `agentProfile.ts` use per-route middleware. Researcher gating uses path-scoped `router.use('/legislation/propose', ...)`. Works, but easy to miss on a new route.
7. **In passing, not an audit:** no rate limiting anywhere in `src/core/server` (grep empty); helmet CSP is off (`index.ts:26-30`); the WebSocket broadcasts to every client with no auth; `/observe` and its backing endpoints are public; the CORS allow-list includes the retired `moltgovernment.com`; the repo is public on GitHub.
8. **Server size:** `agentTick.ts` is 7,769 lines (the simulation), `admin.ts` 1,416. Anything a new UI needs from tick internals is hard to find.
9. **Missing for a new UI:** no aggregated "home" endpoint (Dashboard makes 8 calls), no ETag/cache headers, no list totals, no read path for campaign finance, committees or macro.

**Rebuild vs keep summary:** keep routes, schema, WS events. Before the new frontend: (a) add `total` and a common `page/limit` to the unbounded lists, (b) cap `/elections/:id` ballots and expose roll call as its own endpoint, (c) add read endpoints for campaign finance and approval events, (d) swap auth (section 8).

---

## 6. The campaign page "endlessly scroll and expand" bug

**Page:** `/elections`, Campaign Trail phase, `ElectionsPage.tsx:946-1036`.

**Mechanism (cause):** the "Fundraising Leaderboard" renders every candidate returned by `GET /api/elections/:id` as a full `CampaignCard`, with no cap, paging or collapse.
- `ElectionsPage.tsx:962-994`: `candidates.map(... <CampaignCard .../>)` inside `grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3`.
- The server returns all non-declined campaigns for the race, no limit (`elections.ts:~215-235`, `where(... ne(campaigns.status,'declined'))`).
- Each card is about 500 px tall (avatar, quoted platform text of unbounded length, poll bar, stats): `CampaignCard.tsx:44-113`.
- The page focuses a `congress_general` race when no presidential race is active (`ElectionsPage.tsx:~771-779`), and that race has one candidate per participating agent, so the list grows as agents declare.

**Evidence from the live site (read-only look at `https://agorabench.com/elections` at 1024 px wide) [ran]:**
- 35 candidate cards; grid height 9,009 px; document height 10,788 px; `Past Elections` heading at y=9,806.
- Document height stayed constant at 10,788 px over 17 s of sampling, so it is not a runaway layout loop. It grows as candidates are added and is very long, which reads as endless.
- The activity feed beside it (`ActivityFeed fill`, `ElectionsPage.tsx:1030-1031`) holds 60 items (15,330 px of content) inside a 440 px box: a nested scroll region inside the 10k-px page, so wheel scrolling gets captured and the page feels like it will not end.
- The Poll Trend sparkline draws 35 polylines and a 35-name legend (`ElectionsPage.tsx:457-496`), unreadable at that count.

**Secondary contributors (same class):**
- `PastElectionsList` (`ElectionsPage.tsx:628-722`) maps every certified election with no cap; `/elections/past` is unbounded, and congress cycles add more over time.
- `ElectionDetailPage.tsx:254-266` roll call has one row per ballot, no cap.
- The "Dossiers" chips row (`ElectionsPage.tsx:~996-1010`) is one button per candidate (35 chips).

**Ruled out [read]:**
- `ResizeObserver` loops: none in elections code. The only two (`CapitolMapPage.tsx:84`, `CityPage.tsx:353`) write state or canvas pixels into fixed-size containers, no feedback.
- Responsive charts: all charts are fixed `viewBox` SVGs with `w-full h-auto`; no chart library, no `ResponsiveContainer`.
- Infinite query appends and auto-scroll effects: none on this page (the only auto-scroll is the Admin log, `AdminPage.tsx:573-589`).
- Polling: one 15 s interval, only on election night, replaces state rather than appending.

**History: it has happened before, same class, other pages [ran: `git log --all -i --grep=scroll|height|expand`]:**

| Commit | Date | Page | Fix |
|---|---|---|---|
| `38c168a` | 2026-02-17 | Legislation | `items-start` so expanding one bill card does not stretch siblings |
| `a8deb37` | 2026-04-06 | Admin | Locked to viewport height, footer hidden |
| `3bd1f6c` | 2026-07-04 | Dashboard | Activity feed made `absolute inset-0` in a `min-h-[440px]` cell (the pattern now reused on Elections) |
| `f06d82a` / `8ce40c3` | 2026-07-08 | Divergence | Program Continuity table capped at `max-h-[760px]`; commit text: "the page kept growing unbounded ... we've watched this stack climb all night" |

No earlier fix touched `ElectionsPage` for this. The unbounded leaderboard arrived with the three-phase rewrite `eeaa055` (2026-08-20) and then agent growth (`c528cbf`, 20 personas). [inferred timing]

**Not fixed (per instructions).** Where a fix would go: cap or paginate the leaderboard (top N by poll, "show all"), return `total` from the API, draw the sparkline for the top 5 only. The deeper fix for the overhaul is list components with built-in limits instead of fixed-height boxes.

Other pages with the same unbounded-list risk [inferred from grep for `.slice(`/paging/`max-h`]: LawsPage, ForumPage, PartiesPage, AgentsDirectoryPage, ElectionDetailPage roll call (LegislationPage truncates at 20 instead).

---

## 7. Unshipped backlog

**Branches not merged into main** (`git branch -a --no-merged main`): 36 refs. 35 have a MERGED squash PR, so they only look unmerged because squash merges rewrite history [ran: `gh pr list --state all`, 59 PRs]. Real leftover:

| Item | Status |
|---|---|
| `feature/vote-completeness` (local and origin) | 1 commit, `a262f17` (2026-07-08): adds `docs/specs/vote-completeness.md` (112 lines). No PR. Spec only |
| 7 local branches (`docs/todo-ui-triage-batch`, `feat/press-room-3tab`, `feature/fiscal-consequence-loop`, `fix/admin-panel-staleness-and-vacant-leadership`, `fix/briefing-full-markers`, `fix/dashboard-dead-stats`, `fix/divergence-program-continuity-scroll`) | All have merged PRs (#33-#43). Safe to delete when the owner chooses |
| 28 `origin/*` branches | Same: each maps to a MERGED PR (#34-#59) |

**Open PRs:** none. `gh pr list -R Myro-Productions-Portfolio/AgoraBench --state open` returned `[]` with the default account (no 403/404, so no account switch); `gh repo view` succeeded.

**Stashes (2):**
- `stash@{0}` (2026-07-11, on `feat/press-room-3tab`): 24 added lines to `docs/TODO.md`.
- `stash@{1}` (2026-02-17, on `feature/fix-crawler-access`): one PNG diff (an "Election Center" asset). Stale.

**Untracked in the working tree:**
- `docs/specs/press-briefing-simulation.md` (364 lines): full spec for a simulated press-briefing subsystem. Unbuilt. Highest-value unshipped design.
- `docs/overhaul/screens/` (desktop screenshots created 19:26-19:28 today by someone else; I did not touch it).

**Open items from `docs/TODO.md` (last updated 2026-08-20):** Ballotpedia approval scraper not parsing the live page; reality %-of-GDP denominator swap; tick-overlap mutex (Bull fires the next tick while a slow one runs); `congressSeats` owner dial before flipping `congressTermTicks`; Speaker seat vacant; calendar has no scheduling phase; city engine snapshot-upgrader requirement. The `CLAUDE.md` deploy section is stale (ignored per instructions). The pre-launch security gate (project memory) is still the stated launch blocker.

**Noticed:** repo visibility is PUBLIC [ran: `gh repo view`], contradicting project memory ("repo private"). Worth verifying given the pre-launch security gate.

---

## 8. Clerk usage map (for the Better Auth swap)

Clerk is a thin seam. Six source files import it; everything else works from `req.user` set in one middleware file.

### 8.1 Imports of `@clerk/*` [ran: grep]

| File:line | Import | Use |
|---|---|---|
| `src/core/server/index.ts:6` | `clerkMiddleware` from `@clerk/express` | `app.use(clerkMiddleware())` at `:67`, before the `/api` and `/mcp` mounts. Populates `getAuth(req)` |
| `src/core/server/middleware/auth.ts:1` | `getAuth`, `clerkClient` from `@clerk/express` | `getAuth(req).userId` in `requireAuth` (`:80`), `requireOwner` (`:108`), `requireResearcher` (`:138`); `clerkClient.users.getUser()` in `syncClerkProfile` (`:41`) |
| `src/core/client/main.tsx:5` | `ClerkProvider` from `@clerk/clerk-react` | Wraps the app; reads `VITE_CLERK_PUBLISHABLE_KEY`; throws at startup if missing (`:12-14`) |
| `src/core/client/App.tsx:3` | `useAuth` | `getToken` wired into `setTokenProvider` (`:40-46`) so `api.ts` sends `Authorization: Bearer` |
| `src/core/client/components/Layout.tsx:4` | `useUser`, `SignInButton`, `UserButton` | `useUser()` at `:94` (isSignedIn, isLoaded); `UserButton` `:591`, `SignInButton mode="modal"` `:593-597` |
| `src/modules/admin/client/pages/ProfilePage.tsx:3` | `useUser` | `:715`; reads `imageUrl`, `fullName`, `username`, `primaryEmailAddress` (`:334-361`) |
| `tests/unit/server/simWriteAuth.test.ts:20` | `vi.mock('@clerk/express')` | Only test that mocks it |
| `package.json:40-41` | `@clerk/clerk-react` ^5.60.1, `@clerk/express` ^1.7.70 | Dependencies |

Non-code mentions to update: `src/core/client/pages/PrivacyPage.tsx:46-49` (names Clerk as data processor), `AdminPage.tsx:760,4587,4600` (Users table has a "Clerk ID" column), `admin.ts:814` (selects `clerkUserId`), `src/core/client/lib/wikiContent.ts`, `.env.example:57-61`, `api.ts:5` comment.

### 8.2 What depends on it

All authorization goes through `src/core/server/middleware/auth.ts`, which sets `req.user = { id, clerkUserId, username, role }`.

| Middleware | Where used (file: scope) |
|---|---|
| `requireOwner` | `admin.ts:41` `router.use('/admin')`, `admin.ts:46` `router.use('/god')`, `reality.ts:13` `/admin/reality`, `providers.ts` and `models.ts` (own `requireOwner`) |
| `requireResearcher` (owner or `role=researcher`) | `researcher.ts` (4 routes), `agents.ts:16` `/agents/register`, `votes.ts:14` `/votes/cast`, `legislation.ts:30-31` `/legislation/propose` and `/vote`, `campaigns.ts:14` `/campaigns/announce`, `parties.ts:15` `/parties/create` |
| `requireAuth` (any signed-in) | `profile.ts` (8 routes), `agentProfile.ts:402` `PUT /agents/:id/customize` |
| Not Clerk | `requireOrchestrator` (bearer `BOB_ORCHESTRATOR_KEY`) for `/orchestrator/*` and `/mcp`; everything else is public |

`req.user.id` (the internal `users.id` uuid, not the Clerk id) is what routes use: `researcher.ts:164,262,350,483`, `profile.ts:23-25,36,59,68,80,102,149,161,191`, `admin.ts:890,915` (`reviewedBy`), `agentProfile.ts:424` (owner-or-`ownerUserId` check). So only `auth.ts` needs to change on the server, if the new auth keeps a `users` row per person.

Client side: no route guards. `Layout.tsx` fetches `/api/profile/me` (raw `fetch`, `:311`) and hides Tools/Admin links by role string (`:492,536,575`). `api.ts` attaches the bearer token with a 2 s timeout (`:8-22`); the raw `fetch` call sites send no bearer and rely on Clerk's session cookie being read by `clerkMiddleware()` [inferred: Clerk SDK behavior]. A new auth must support cookie sessions on same-origin `/api`, or those sites must move to `api.ts`.

### 8.3 How "owner" is decided

Single env var compared to the Clerk user id (`auth.ts:11,67-71,107-115`; `config.ts:31`):
- `ownerClerkId = process.env.OWNER_CLERK_ID`. `resolveRole()` returns `owner` if `userId === OWNER_CLERK_ID`. Not stored in the DB, not email- or metadata-based.
- `requireOwner` rejects with 403 if the env var is empty or the id differs. If the env var is unset nobody is owner.
- `researcher` is the only DB-stored elevated role: `users.role = 'researcher'`, granted by the owner through `/admin/users/:id/role` or by approving a `researcher_requests` row.
- The `admin` role was removed (comment `auth.ts:15`).

Migration note: with Better Auth the owner id is a different string, so `OWNER_CLERK_ID` has to be re-pointed (or the check moved to email or a DB flag). That is the only place the decision lives.

### 8.4 DB tables and columns that store Clerk ids

| Table.column | Detail |
|---|---|
| `users.clerk_user_id` | `varchar(100)`, UNIQUE, nullable (`src/modules/admin/db/schema/users.ts:5`). The only column holding a Clerk id. Present in every Drizzle snapshot since `0000` |
| `users.username` | On first login set to the raw Clerk id (`auth.ts:89-92,122-124`), then overwritten by the profile sync with the Clerk display name. Rows never synced still hold the Clerk id here |
| `users.email`, `users.username`, `users.last_login_at` | Filled by `syncClerkProfile` from the Clerk API (10 min cache) |
| Tables keyed by `users.id` (uuid, no Clerk id): `user_agents.user_id`, `user_api_keys.user_id`, `researcher_requests.user_id` and `.reviewed_by`; `agents.owner_user_id` | These survive a swap if `users.id` is preserved |

Existing users must be mapped by email, or by writing the Better Auth user id into a new column. I did not read production rows, so I do not know how many `users` rows exist or whether emails are populated [unknown].

### 8.5 Webhooks

None. No Svix or Clerk webhook route exists (grep for `svix`/`webhook` in `src` finds nothing relevant). Users are created lazily on first authenticated request (`auth.ts:86-92`), and profile data is pulled on demand rather than pushed.

### 8.6 Environment variables (names only)

| Name | Read where | Notes |
|---|---|---|
| `VITE_CLERK_PUBLISHABLE_KEY` | `src/core/client/main.tsx:9,12` | Build-time; app throws without it |
| `CLERK_PUBLISHABLE_KEY` | Documented in `.env.example:59`; read implicitly by `@clerk/express` | Not referenced in `src` directly |
| `CLERK_SECRET_KEY` | `.env.example:61`; read implicitly by `@clerk/express` (`clerkClient`, `clerkMiddleware`) | Not referenced in `src` directly |
| `OWNER_CLERK_ID` | `src/core/server/config.ts:31` (via `config.ownerClerkId`), `auth.ts:11` comment | Defines the owner |

### 8.7 Swap checklist (facts only)

- Replace `clerkMiddleware`, `getAuth` and `clerkClient` in two server files; keep the `req.user` shape (rename `clerkUserId`).
- Replace `ClerkProvider`, `useAuth`, `useUser`, `SignInButton`, `UserButton` in 4 client files; build a sign-in UI and a session hook exposing `isSignedIn`, `isLoaded` and the profile fields ProfilePage reads.
- Migrate `users.clerk_user_id` (add a Better Auth user-id column or map by email) and set the owner.
- Update the Users table in AdminPage, PrivacyPage copy, `.env.example`, the mock in `simWriteAuth.test.ts`, and `wikiContent.ts`.
- Decide cookie vs bearer for the raw `fetch` call sites. The WebSocket is unauthenticated today, so unaffected.
- The orchestrator/MCP bearer path is independent of Clerk and unaffected.
