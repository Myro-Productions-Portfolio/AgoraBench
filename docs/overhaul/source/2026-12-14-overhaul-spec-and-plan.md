# AgoraBench website overhaul: spec and implementation plan

**Date:** 2026-12-14. **Repo:** `/Volumes/DevDrive-M4Pro/Projects/AgoraBench`, main at `c528cbf`. **Status:** plan only; nothing has been built. This is the detailed working copy; Nic sees a summary page.

**Labels:** [S#] marks a source from the list at the end; [measured] means I computed or ran it today; [inferred] is my own reasoning, not checked; [verify] means check it while building.

**Inputs:** in the scratchpad: `2026-12-14-code-audit.md`, `-live-walkthrough.md`, `-skills-audit.md` and `-capitol-map-options.md`; memory: `ui-overhaul.md` and `local-deployment.md`; the project skills: shadcn, the two better-auth skills, create-auth and accessibility; the screenshots in `docs/overhaul/screens/`.

## 1. Goals and non-goals

| # | Goal | Done when |
|---|---|---|
| G1 | No runaway pages | /laws (225,410 px today), /legislation (205,138), /calendar (50,132), /elections (8,576) and /activity (52k) each fit a height budget, and the height holds steady for 10 s |
| G2 | Readable contrast | Every text/background pair meets WCAG AA: 4.5:1 for text, 3:1 for large text and UI parts. Today `text.muted`, `text.secondary`, `gold`, `slate.judicial` and `danger.text` all fail on cards [measured] |
| G3 | One page frame | One header, nav, page header and footer on every public route; the 3 shells become 2 (`AppFrame` for the public site, `ToolFrame` for owner tools) |
| G4 | Mobile works | No horizontal overflow at 375 or 390 px (today scrollWidth is 984 at a 382 px viewport); the nav collapses into a drawer |
| G5 | Lists become tables | Candidates in a ranked table; laws and bills in a searchable table paged on the server; the calendar as a month view and an agenda view |
| G6 | The owner console is a pro tool | Admin, Researcher and Observe are compact, with square corners, icon buttons with tooltips, and settings in pop-out cards |
| G7 | Better Auth replaces Clerk | The 5 Google users sign in through Better Auth; the owner is identified by internal id; Clerk is removed |
| G8 | Correct HTTP status codes | Unknown routes return 404; unknown `/api/*` paths return a JSON 404 |

**Non-goals:**
- engine work: tick phases, prompts, new sim systems (the press-briefing sim, committee hearings) and the sim-inference target; backend work beyond what section 5 lists; upgrading Drizzle (0.39 to 0.45), moving to Express 5 or Vite 8, or switching the router to data mode; the security audit itself (the pre-launch gate stays in place; see 6.5); building the Capitol map before its style samples are approved (Nic picked A + C with D fallback on 2026-12-14; see the map track in section 9).

## 2. Architecture

### 2.1 Stack changes

| Package | Now | Target | Why / source |
|---|---|---|---|
| tailwindcss + `@tailwindcss/vite` | 3.4.19 (PostCSS) | 4.3.x | shadcn starts new projects on Tailwind v4 and React 19, and older apps keep working [S2]. Upgrade path: `npx @tailwindcss/upgrade` (Node 20+), the JS config loaded via `@config`, and `tw-animate-css` [S6]. `@tailwindcss/vite` 4.3.5 accepts Vite 5.2 to 8, so **Vite 6 stays** [S15] |
| shadcn CLI + `@base-ui/react` | none | latest CLI with `--base base`; Base UI 1.9.x | Base UI has been shadcn's default since July 2026 [S4]. Vite needs the `@/*` alias in both tsconfig and `vite.config.ts` [S1]. Base UI's peer range is React 17, 18 or 19 [S15] |
| react, react-dom, @types/react | 18.3.1 | **`~19.3.1`, pinned below 19.4** | shadcn supports React 19 but does not require it [S3]. `@react-three/fiber` 9.8.2 needs react `>=19 <19.4` [S15]. Use the official codemods [S7]. Clerk 5.61.x supports `~19.3.0` [S15], so React can move before the auth swap |
| @vitejs/plugin-react | 4.x | stays on 4.x | Version 6.x needs Vite 8 [S15] |
| react-router-dom | 7.13 | stays on 7.x, declarative mode | Add `React.lazy` per route to split the single 1.34 MB bundle |
| @tanstack/react-query | none | 5.x | New pages only: caching, `keepPreviousData` paging, and invalidation driven by WebSocket events [S11] |
| @tanstack/react-table | none | 9.x | Version 9 is what the shadcn Base UI data-table guide uses [S5]; server paging uses `manualPagination` + `rowCount` [S10] |
| @tanstack/react-virtual | none | 3.x | Activity feed only |
| date-fns, recharts, lucide-react, react-day-picker | none | latest majors | date-fns 4 for the calendar; Recharts for shadcn Chart; lucide as shadcn's `iconLibrary`; react-day-picker 10 only for the date picker |
| better-auth | none | 1.7.x | Uses its built-in Postgres path (a pg Pool), **not** the Drizzle adapter, which wants `drizzle-orm ^0.45.2` as an optional peer [S15]. `pg` 8 is already installed |
| @clerk/clerk-react, @clerk/express | 5.60 / 1.7 | removed in S13 | Removed once Better Auth has run for 7 days |
| @playwright/test, @axe-core/playwright | none | 1.66 / 4.14 (dev dependencies) | axe needs Node 22.12 or later; the local machine has 22.22.3 [measured] |

### 2.2 How old and new pages coexist

There is one app, one router and one build, with two shells: the old `Layout`, and the new `AppFrame` / `ToolFrame`.

**Route manifest.** `src/core/shared/routes.ts` lists every route as `{ id, path, title, navGroup, shell }`. That one list feeds the router, the nav, Cmd+K, the server's 404 matcher (B16) and the test harness.

**Flags.** A new RuntimeConfig field: `uiFlags = { frame: 'old'|'new', pages: { [routeId]: 'old'|'new' } }`.
- Project rule #1 applies, all in one commit: a `POST /admin/config` branch that accepts only known route ids and the two values; an Admin control (in the old AdminPage until S12); the client-side interface; a check that the value persists.
- Rule #6 applies: merge into the stored object, never overwrite it; `GET /api/ui-flags` is public and cached for 30 s; `main.tsx` waits for it (1.5 s timeout) before the first render, falling back to the build defaults, which are all `old`.

**Owner preview.** `?ui=new` stores `agora.ui=preview` in localStorage; `?ui=old` clears it. Preview renders the new frame and every new page built so far, with a "Preview" badge in the header. This is safe: the new public pages are read-only, and owner pages still need a session.

**Switch-over.** After Nic says yes, a page's flag is flipped in Admin and every visitor gets the new page on their next load. No deploy is needed.

**Rollback**, fastest first:
1. Flip the flag back.
2. If Admin itself is broken, run one `UPDATE runtime_config` through psql and restart the app. The server has to be restarted after a direct runtime_config write.
3. `git revert` and redeploy.

**End state (S13).** Once every route has been on `new` for 7 days with no rollback, the old code goes.

Delete: the old pages, `Layout` and `uiFlags`.

### 2.3 Folder structure

```
src/core/shared/routes.ts   route manifest (client + server)
src/web/                    new UI root; alias @/ -> src/web (tsconfig + vite) [S1]
  components/ui/            shadcn-generated (CLI-owned)
  components/frame/         AppFrame, SiteHeader, MobileNav, SiteFooter, PageHeader, CommandMenu, LiveStrip, WikiSheet
  components/tool/          ToolFrame, ToolSidebar, ToolToolbar, SettingsPopover
  components/data/          DataTable, RankedTable, TableToolbar, TablePager, VirtualFeed
  components/display/       StatTile, StatusBadge, ScoreCard, AgentLink, RelTime, EmptyState, SignInGate
  components/calendar/      MonthGrid, AgendaList, CalendarView
  pages/<route-id>/         one folder per route
  lib/                      utils (cn), api, query-keys, ws-bridge, format, status, auth-client
  styles/globals.css        @import "tailwindcss"; tokens; @config for legacy tokens until S13
src/modules/*/client/pages  old pages, untouched until S13
tests/e2e/                  Playwright specs, config, helpers
```

New pages live outside `src/modules`. That keeps the S13 deletion clean and makes the old/new boundary obvious. The cost is that domain code is split across two trees during the rebuild [inferred].

### 2.4 Design tokens and contrast

Each contrast column gives four ratios: against background / card / popover / muted [measured].

| Token (shadcn name) | Value | Use | Contrast |
|---|---|---|---|
| `--background` | #232428 | Page background; one step darker than today's #2B2D31, to leave headroom | |
| `--card` | #2B2D31 | Panels; replaces `bg-surface`, `bg-capitol-card` and `bg-white/5` | |
| `--popover` / `--muted` | #35373C / #303237 | Menus, dialogs, sheets / table header, subtle fills | |
| `--foreground` | #ECEAE6 | Body text | 12.9 / 11.5 / 9.9 / 10.7 |
| `--muted-foreground` | #A9ACB3 | Secondary text; the old #72767D measures 2.2 to 3.8 and fails | 6.8 / 6.1 / 5.2 / 5.6 |
| `--primary` / `-foreground` | #C9A46F / #1A1B1E | Gold buttons; text on gold measures 7.4 | Gold as text: 6.7 / 5.9 / 5.1 / 5.5 |
| `--gold-text` | #D2B07E | Links and small gold text; the old #B8956A measures 3.7 to 4.3 on cards | 7.6 / 6.7 / 5.8 / 6.3 |
| `--ring` | #E0B97A | Focus ring | 8.4 / 7.5 / 6.5 / 7.0 |
| `--input` | #7C808A | Form-control borders (WCAG 1.4.11 asks for 3:1) | 3.9 / 3.5 / 3.0 / 3.2 |
| `--border` | #4A4D55 | Decorative dividers only, which are exempt | 1.8 / 1.6 / 1.4 / 1.5 |
| `--success` / `--destructive` / `--warning` / `--info` | #7FC27F / #EC9C94 / #E0A85A / #9DB0C8 | Status text and badges | All at least 6.2 on card and 5.4 on popover |
| `--judicial` / `--stone` | #A3B0C0 / #C9B99B | Court and institutional accents | At least 6.2 on card |
| `--chart-1..5` | gold, info, success, warning, destructive | Chart marks (3:1 against card required) | At least 5.9 on card |

**Badges** put the tone's text on a 14% tint of the same tone; every pair measures at least 4.77 [measured].

**Corner radius** is 0.25rem on the public site and 0 under `.tool`.

**Hue.** The measured surface hue is 220° at 6.5% saturation: a cool charcoal rather than a true navy [measured]. The plan keeps it. A bluer look only means changing the 4 surface variables.

**Drift rules** (from the shadcn styling rules):
- New code uses semantic tokens only: no raw hex, no `bg-white/5`, no default palette colours, no `text-[...]`, and `gap-*` instead of `space-*`.
- `bg-surface` never appears in `src/web`. Old pages keep it undefined, so they look the same, and it disappears in S13.
- Where old and new class names collide (for example `border-border`), S1a points the old name at the new variable [verify the list with a grep].
- `pnpm lint:tokens` fails the build on any of these patterns in `src/web`. `/_design` is a preview-only page showing every token pair and every component.

### 2.5 Typography

**Fonts.** The three fonts already load in `index.html`:
- Playfair Display (serif) for page and section titles only; Inter for body text and UI; JetBrains Mono for ids and tick numbers.

**Scale tokens in `@theme`** (size/line height in px): xs 12/16 captions; sm 14/20 tables (13/18 under `.tool`); base 16/24 body; lg 18/28 lead; xl 20/28 serif card title; 2xl 24/32 serif section title; 3xl 30/36 serif page title; display 40/48 home hero.

**Rules.** Numbers use `tabular-nums`, prose is capped at 72ch, and there are no arbitrary sizes.

### 2.6 Page frame and mobile nav

**AppFrame, from top to bottom:**
1. A skip link to `#main`.
2. A sticky 56 px SiteHeader: the wordmark; 6 nav groups as dropdowns; search (Cmd+K, via CommandDialog); a live pill showing the tick and the time to the next tick; the account menu.
3. An optional LiveStrip (today's ticker). It has a pause button, stops under reduced motion and uses `aria-live="off"` (WCAG 2.2.2).
4. `<main id="main" tabIndex={-1}>`, holding a PageHeader (eyebrow, serif title, one-line description, actions) and then the content.
5. The SiteFooter.

**Layout rules:**
- Content is at most 90rem wide, with 16, 24 or 32 px gutters; `scroll-padding-top` equals the header height, so focus is never hidden under it (WCAG 2.4.11); `scroll-behavior: smooth` is dropped from `html`.

**Below 768 px:**
- A 44 by 44 px hamburger opens a left Sheet (with a SheetTitle) holding the 6 groups in an Accordion, with the current route marked. The Sheet closes on navigation and returns focus to the hamburger. Search stays in the header.
- Tables keep their priority columns and scroll sideways inside their own container, never the page.

**Carried over from the old layout:**
- the wiki drawer, re-hosted in a Sheet; Cmd+K and the `g`+key shortcuts; toasts, via Base UI's `toast.add()`; the cookie consent banner, which declines non-essential cookies by default.

### 2.7 Owner tools: the pro-tool look

**ToolFrame** serves /admin, /researcher and /observe. It has:
- a collapsible icon-rail Sidebar; one consolidated toolbar per section; a `.tool` scope that sets `--radius: 0`, 13 px text and 28 to 32 px controls (`size="sm"`).

**Controls:**
- Icon buttons always carry a Tooltip and an `aria-label`. Small settings open in a Popover card; large forms open in a right-hand Sheet.
- The whole site uses one shadcn kit; the tool look comes only from the scoped variables and size variants.

**Admin split.** The 5,400-line `AdminPage` becomes `/admin/:section`, with about 8 groups: Sim control, Config, Inference and providers, Agents, Users, Elections, Health and logs, and Orchestrator.
- Config's 176 fields become FieldGroups, each saved through the **existing** `POST /admin/config` whitelist. The logs drawer becomes a bottom panel. No new admin endpoints.

**Style.** Use the `lyra` style (boxy, 0 to 4 px radius) for the whole site [verify the preset list at init]. Nic confirms it at the style gate.

### 2.8 Data layer

- **`lib/api.ts`:** a typed `get()` and `send()` over same-origin fetch, using cookies rather than a bearer token once auth is swapped. It unwraps `{ success, data, meta }`, and turns a 401 into a signed-out state instead of a toast.
- **TanStack Query:** each resource has its own query keys, and paging uses `placeholderData: keepPreviousData`. Queries that need a session set `enabled: !!session`, which ends the 401 storms on the admin, researcher and profile pages when signed out.
- **`ws-bridge.ts`:** turns the existing WebSocket events into `invalidateQueries` calls, at most once every 2 s per key.
- **Tables:** their state (page, search, sort, filters) lives in the URL.

## 3. Component inventory

**From shadcn (Base UI)**, added with `pnpm dlx shadcn@latest add`:
- Button, Badge, Card, Separator, Skeleton, Tabs; Sheet, Dialog, Popover, Tooltip, DropdownMenu, Command, Sidebar, ScrollArea, Accordion; Table, Pagination, Input, Select, ToggleGroup, Field/FieldGroup, Label, Switch; Empty, Alert, Toast; Chart (Recharts), and Calendar (for the date picker only).

**Every coder brief carries these rules** (from the shadcn skill's `rules/base-vs-radix.md` and its styling and composition rules):
- use `render=` instead of `asChild`, adding `nativeButton={false}` when the element is not a button; Select needs `items`; ToggleGroup and Accordion take array values and `multiple`; every Dialog, Sheet and Drawer has a Title; no manual `z-index` on overlays; run `npx shadcn@latest info --json` first.

**Custom components:**

| Component | What it does |
|---|---|
| `DataTable` + `TableToolbar` + `TablePager` | TanStack Table v9 with `manualPagination`, `manualSorting` and `manualFiltering`, and `rowCount = total` [S10]. Table state lives in the URL. Search waits 300 ms after typing stops. Facet chips show counts. The pager shows "x to y of N", with page sizes of 25, 50 or 100. Sort headers carry `aria-sort`, and the header row is sticky. Skeleton rows have a fixed height so nothing shifts. Empty, filtered-to-zero and error states are separate |
| `RankedTable` | Candidates: rank (gold for the top 3), avatar and name, party, poll bar and sparkline, raised, spent, endorsements and status. On mobile: rank, name and poll, with the rest in a details Sheet |
| `CalendarView` (`MonthGrid` + `AgendaList`) | Read-only, built on date-fns. A month cell shows 3 events plus a "+N more" Popover. The agenda shows the next 30 days, grouped by day. Event types get a colour **and** a label. The view and month live in the URL, and mobile defaults to the agenda. Not adopted: the ReUI event-calendar, a Base UI variant with month through agenda views [S12], because its licence page names no licence type; and FullCalendar's shadcn registry, which is heavier and needs a key for its premium views [S13] |
| `StatTile` | A muted label, a tabular value, a signed delta with an arrow and words ("+2.1 pts vs real"), an optional sparkline, and `data-live` |
| `ScoreCard` | The divergence scoreboard card, kept and restyled on the tokens |
| `StatusBadge` | One map in `lib/status.ts` covers bills, laws, cases, elections and agents, replacing 3 badge systems. It always shows a text label, never colour alone |
| `AgentLink` | Shows the agent's name, never a UUID. With no id it renders plain text, which fixes `/agents/undefined` |
| `RelTime` | One relative-time formatter, replacing 26 copies, with `data-live` |
| `EmptyState` | Four variants: no data yet; filtered to zero; system switched off in the sim; error with a retry |
| `SignInGate` | A "Sign in with Google" card on /profile, /researcher and /admin when signed out. No API calls fire behind it |
| `VirtualFeed` | A TanStack Virtual list. New events show as an "N new events" pill instead of being inserted at the top; older events load by cursor |

## 4. Page-by-page plan

**Priority:** P1 is a runaway page or part of the first slice; P2 is high traffic or needs auth; P3 is everything else. The Slice column refers to section 9.

| Route | New pattern | Endpoints | Backend | Pri | Slice |
|---|---|---|---|---|---|
| `/` | Dashboard: hero StatTiles, divergence ScoreCards, a "now" strip (election phase, next tick), 5 bills on the floor, 5 newest laws, 10 activity rows, 5 agenda items. **Remove** Campaign Trail and the bill carousel | government/overview, divergence/scoreboard, legislation, laws, activity, calendar | B1, B2, B6, B7 params | P2 | S8 |
| `/legislation` | Searchable, paged DataTable; pipeline stages become status chips with counts; the embedded laws block is removed | `GET /legislation` | B2 | P1 | S3 |
| `/legislation/:id` | Header + Tabs (summary, votes, amendments, lobbying, deals, statements, judicial reviews); the 6 raw fetches move to `api.ts` | the existing sub-endpoints + the unused `/:id/judicial-reviews` | none | P1 | S3 |
| `/laws` | Searchable, paged DataTable: title, enacted, category, fiscal effect, court status, source bill | `GET /laws` | B1 | P1 | S1b |
| `/laws/:id` | Detail page in the frame; shared sections and StatTiles | laws/:id | none | P1 | S3 |
| `/court` | Stats tiles + docket table + an Archive tab that takes over `/court/records` | court/stats, cases, archive | B10 | P2 | S10 |
| `/court/records` | Redirects to `/court?tab=archive` | | none | P2 | S10 |
| `/court/cases/:id` | Header, votes table, transcript replay with play/pause, constitution in a Sheet | court/cases/:id | none | P2 | S10 |
| `/elections` | Phase banner + RankedTable + Electoral College map panel + past elections as a paged table | elections/active, :id, past; campaigns/active | B3, B4, B5, B11 | P1 | S4 |
| `/elections/:id` | Race summary + ranked results + a paged roll call | elections/:id, ballots | B3 | P1 | S4 |
| `/parties`, `/parties/:id` | List table (name, members, seats, alignment); detail header + members table | parties/list, parties/:id | none | P3 | S9 |
| `/agents` | Directory DataTable (name, office, party, approval, balance) + a Coalitions tab | agents/directory, coalitions | B8 | P2 | S9 |
| `/agents/:id` | Dossier header + Tabs: Career, Votes, Finances, Relationships, Memory, Deals, Statements, Approval | the profile sub-endpoints | B12, B13 | P2 | S9 |
| `/capitol-map`, `/:buildingId` | Interim: the old page inside the new frame, with `useAgentMap`'s 50-agent cap lifted; then the map track | agents, activity | none | P2/P3 | S2, map |
| `/budget` | StatTiles + charts + a programmes table | government/budget | none | P2 | S11 |
| `/divergence` | ScoreCards kept; charts; a programmes table; the 10-K link | divergence, scoreboard | none | P2 | S11 |
| `/world` | The choropleth stays; an events table; a macro panel from the unused `/world/macro` (EmptyState when its flag is off) | world/events, state-summary, macro | none | P3 | S11 |
| `/admin` | ToolFrame console at `/admin/:section` (see 2.7) | the existing admin, god, providers and health endpoints | none | P2 | S12 |
| `/calendar` | CalendarView with month and agenda views | `GET /calendar?from&to` | B6 | P1 | S5 |
| `/press` | Tabs kept: Statements (paged), Gazette, Reports. The Briefing art stays as it is; simulating briefings is engine work | press, gazette, reports | none | P3 | S11 |
| `/city` | StatTiles; the canvas in a fixed aspect-ratio box instead of `h-[65vh]`; a history sparkline from the unused `city/history` | city/state, history | none | P3 | S11 |
| `/activity` | VirtualFeed with type filters | `GET /activity?before&limit` | B7 | P2 | S8 |
| `/profile` | SignInGate; account, agents, API keys and researcher request sections | profile/* | auth swap | P2 | S7 |
| `/forum`, `/forum/:threadId` | Paged thread table; paged posts | forum/threads, posts | B9 | P3 | S11 |
| `/researcher` | ToolFrame + SignInGate + role check | researcher/* | none | P3 | S12 |
| `/observe` | ToolFrame (a public log viewer) | decisions, ticks | none | P3 | S12 |
| `/privacy`, `/terms` | Prose pages; privacy drops Clerk as a processor and names Google sign-in | | none | P2/P3 | S7 / S11 |
| `*` | NotFound page in the frame, with a real 404 status | | B16 | P1 | S1b |

## 5. Backend changes the UI needs

**Response envelope:** `{ success, data, meta: { page, limit, total } }`.
- **Paging is opt-in.** Only requests that send `page` get the envelope; everything else keeps today's response shape, so the old pages work until S13.
- **Public lists** cap `limit` at 100 through a new `publicPageSchema`. The shared `paginationSchema`, with its max of 500, is not touched.
- **Search** is `ILIKE` on titles. About 3.9k rows don't need an index [inferred]; add a trigram index only if p95 goes past 100 ms.

| # | Endpoint | Change | Slice |
|---|---|---|---|
| B1 | `GET /laws` | Adds page, limit, q, status, court status, sort and total. **Replaces the N+1 query pattern:** today it runs 2 queries per law, about 7.8k per request (`legislation.ts:393-480`), which explains the 4 to 6 s response. One joined query serves both the old and new paths | S1b |
| B2 | `GET /legislation` | Stable order (newest first); total; q, status and committee filters; status facet counts; sponsor display names, so bylines stop showing UUIDs | S3 |
| B3 | `GET /elections/:id` + new `GET /elections/:id/ballots` | Candidates ranked on the server; the roll call moves to its own paged endpoint | S4 |
| B4 / B5 | `GET /elections/past`; `GET /campaigns/active` | Page and total; remove the fixed cap of 20, so every candidate gets an endorsement count | S4 |
| B6 | `GET /calendar` | `from`/`to` ISO dates (range capped at 62 days) and a type filter | S5 |
| B7 | `GET /activity` | Cursor (`before`), limit and a type filter | S8 |
| B8 | `GET /agents/directory` | Page, q, party, office and total | S9 |
| B9 / B10 | forum threads and posts; `court/cases` and `court/archive` | Page and total, keeping the existing filters | S11 / S10 |
| B11 | **New** `GET /campaigns/:electionId/finance` | Read-only donation totals, top donors and endorsements, from the existing `campaign_donations` and `campaign_endorsements` tables (these only fill when the finance flags are on) | S4 |
| B12 | **New** `GET /agents/:id/approval-events` | A paged public subset of the existing `approval_events`, which record why an agent's approval moved | S9 |
| B13 | **New** `GET /agents/:id/committees` | Reads the existing `committee_memberships`; shown on the dossier and used as a legislation filter | S9 |
| B14 | Unused endpoints, wired in with no change | `/legislation/:id/judicial-reviews`, `/world/macro`, `/city/history` | S3, S11 |
| B15 | **New** `GET /ui-flags` and the `uiFlags` field | Rule #1, all four parts (see 2.2) | S1b |
| B16 | 404 status | A JSON 404 for any unmatched `/api/*`, right after `app.use('/api', apiRouter)`. The SPA catch-all in `src/core/server/index.ts` checks the route manifest with a small `:param` matcher and returns **404 for unknown paths**, while still serving `index.html`. Today every unknown path returns 200. A known pattern with a bad id stays at 200 and shows a not-found state on the client | S1b |
| B17 | `JOBS_DISABLED=1` env guard | Skips every repeating job (ticks, AGGE, fetchers) at boot, on local test servers only. Without it, a local server running on a restored snapshot would fire about 44 inference calls at spark1 alongside production | S0b |

## 6. Better Auth swap

The swap touches 6 files, `users.clerk_user_id` and `OWNER_CLERK_ID`; there are no webhooks (code audit §8). `websocket.ts` does no auth [measured]. Researcher API keys and `BOB_ORCHESTRATOR_KEY` use separate paths and are unaffected [verify the API-key path].

### 6.1 Server

**`src/core/server/auth/auth.ts`** calls `betterAuth({...})` [S8, plus the security skill]:
- **Storage:** `database` is a pg `Pool` on `DATABASE_URL`, with the tables in a Postgres schema named `auth` [verify the option name].
- **Identity:** `baseURL` comes from `BETTER_AUTH_URL`; `secret` comes from `BETTER_AUTH_SECRET` (32+ characters, kept in Vault and `.env`, never in git).
- **Sign-in:** `socialProviders.google { clientId, clientSecret, prompt: "select_account" }`, redirecting to `/api/auth/callback/google`. Email/password stays off, so no email sender is needed.
- **Trust:** `trustedOrigins` lists agorabench.com and www (moltgovernment only issues 301 redirects).
- **Rate limits:** `rateLimit: { enabled: true, storage: "database" }`, plus a stricter rule for sign-in.
- **Hardening:** `advanced.ipAddress.ipAddressHeaders: ["cf-connecting-ip"]`; `useSecureCookies: true`; `account.encryptOAuthTokens: true`; `databaseHooks` write an audit line on user and session create; CSRF protection stays on.

**Express mounting.** `app.all("/api/auth/*", toNodeHandler(auth))` must come **before** `express.json()` [S8; create-auth skill]. `index.ts` currently runs `express.json()` before `clerkMiddleware()`, so this order changes on purpose.

**Middleware** (`src/core/server/middleware/auth.ts`):
- `requireAuth`, `requireOwner` and `requireResearcher` call `auth.api.getSession({ headers: fromNodeHeaders(req.headers) })` [S8]. `req.user` keeps its shape, with `clerkUserId` renamed `authUserId`.
- The user is matched by `users.auth_user_id`; else **by verified Google email** (requires `emailVerified`, provider google, and `auth_user_id IS NULL`); else a new row is inserted, as today.

**New `requireSameOrigin`.** It rejects a mutating `/api/*` call that carries a session cookie when `Origin` / `Sec-Fetch-Site` shows another site. This is defence in depth on top of SameSite=Lax; bearer-key routes are exempt.

**Bind to 127.0.0.1 in production.** `server.listen(port)` binds every interface today, so a machine on the LAN could fake `cf-connecting-ip` and get round the rate limits [inferred]. First confirm cloudflared and the health job connect over localhost [verify].

**Migration `0038_better_auth.sql`:**
- the CLI-generated SQL for schema `auth` (`generate`, Kysely adapter [S8]); `ALTER TABLE users ADD COLUMN auth_user_id text UNIQUE`, nullable; applied by psql after a fresh pg_dump; deploy does not run migrations.

### 6.2 Client

- `src/web/lib/auth-client.ts` uses `createAuthClient()` from `better-auth/react`. `main.tsx` drops `ClerkProvider`; `App.tsx` drops `setTokenProvider`, since cookies replace bearer tokens.
- Sign-in uses `authClient.signIn.social({ provider: "google", callbackURL })`; sign-out uses `authClient.signOut()`. `<SignedIn>`, `<SignedOut>` and `<UserButton>` give way to AccountMenu and SignInGate; `ProfilePage` stops using `useUser`.

### 6.3 Users, owner and sessions

**Pre-check (read-only, on production).** List the 5 `users` rows: id, whether an email is set, and role. A row with no email has its `auth_user_id` set by hand after that person's first sign-in.

**Owner.** `OWNER_CLERK_ID` becomes `OWNER_USER_ID`: the internal `users.id` of today's owner row, which doesn't depend on any provider. `resolveRole` compares against it.

**No CSV import.** The Clerk guide's CSV + API + `forceAllowId` path [S9] is built for large user bases; claiming by email fits 5 Google-only users.

**Sessions:**
- Cookies are HttpOnly, Secure and SameSite=Lax, with the `__Secure-` prefix (the security skill's defaults). Sessions last 7 days and refresh daily, with a 5-minute `compact` cookie cache [verify the 1.7 defaults].
- There's no secondary storage, so sessions stay in Postgres where they can be revoked.
- Every existing Clerk session ends at cutover ("This migration will invalidate all active sessions" [S9]), so each of the 5 users signs in once.

### 6.4 Cutover and rollback

1. **Ship dark.** `AUTH_PROVIDER=clerk|better-auth` is read at boot, and the client learns the provider from `/api/ui-flags`. Both paths ship.
2. **Google OAuth client.** Vault holds `Secrets/auth/google-oauth`, but it isn't recorded whether that's the client Clerk uses. Either way, `https://agorabench.com/api/auth/callback/google` must be added as a redirect URI in the Google Cloud console. **That is an account change: Nic does it, or gives an explicit yes.**
3. **Cut over.** Take a pg_dump, apply 0038, set the env var, `launchctl kickstart` the app, then Nic signs in.
4. **Check:** the owner reaches /admin; a non-owner gets 403 on `/api/admin/*`; the cookie flags are right; a 4th sign-in within 10 s gets 429; signing out clears the session; `GET /api/auth/ok` returns 200.
5. **Rollback.** Set the env var back to `clerk` and kickstart the app. Clerk data is untouched, because claiming a user only fills the new column.
6. **Cleanup** comes in S13, 7 or more days later, after a backup, in its own migration.

   Remove: the `@clerk/*` packages and the Clerk env vars.

   Drop: the `users.clerk_user_id` column.

   Only if the swap is abandoned:

   Drop: the `auth` schema.

### 6.5 Security gate

- The owner decision stands: no public announcement until a full adversarial security audit passes. The auth swap is part of what that audit covers, and the security skill's checklist goes into the S7 PR.
- **The repo is public.** Owner decision 2026-12-14: "Public is fine"; it stays public. The audit's scan of secrets and git history covers it.
- `docker-compose.yml` has a dev Postgres password committed. Confirm production doesn't reuse it [verify; I haven't printed the value].

## 7. Testing and verification

### 7.1 Playwright harness (`tests/e2e/`, S0b)

**Browsers:** Chromium only, in two Playwright projects: `desktop` (1440x900) and `mobile` (390x844, touch).

**Targets:**
- `live`: https://agorabench.com, as the "before" evidence.
- `local`: a production build on :3001, running against a **frozen snapshot**. That is the latest bobclaw pg_dump, restored into the docker-compose Postgres on :5435, with `JOBS_DISABLED=1`.

**Baselines.** The existing `docs/overhaul/screens/` (95 MB) are **not committed**: some are 30 to 34 MB full-page PNGs up to 50,000 px tall, one shows the admin page, and the repo is public [measured]. They go in `.gitignore` and stay on disk. The harness takes new captures, clipped to the first 2 viewports of each route in each project.

**Checks on all 32 routes (taken from the manifest):**
- no horizontal overflow; `scrollHeight` within budget (4 viewports for lists, 8 for detail pages) and unchanged after 10 s; page loads at scrollY 0; zero console errors and zero failed requests; `/no-such-page` returns 404, and `/api/nope` returns a JSON 404.

**Visual diffs:**
- In S1a, old pages must match main's build on the same snapshot, at `maxDiffPixelRatio: 0.01`.
- For rebuilt pages, the screenshot Nic approves becomes the `toHaveScreenshot` baseline. Anything marked `[data-live]` is masked, and animations are disabled [S14].

### 7.2 New project skill: `overhaul-visual-check` (skills audit R6)

**Trigger:** "Use before every overhaul PR and deploy."

**Steps:** (1) restore the snapshot if it's stale; (2) build, then start the server with `JOBS_DISABLED=1`, saving the PID; (3) run `pnpm test:e2e` for both projects; (4) write a live-vs-local contact sheet for every route and viewport to `test-results/overhaul/`; (5) stop the server by its saved PID and close the browsers. Browser launches run with the Bash sandbox disabled (user rule).

**Committing it.** `.claude/` is gitignored, and git can't re-include a file whose parent directory is excluded [S16]. The ignore rule changes to `.claude/*`, with negations for `.claude/skills/overhaul-visual-check/`. `skills-lock.json` is committed at the repo root.

### 7.3 Accessibility

**Automated:** axe with `AxeBuilder.withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa'])` [S14], plus `wcag22aa` [verify that tag name]. Every route, in both projects, must show zero serious or critical issues.

**Keyboard specs:**
- the skip link is the first tab stop; the mobile nav opens with Enter, closes with Esc, and returns focus; sort headers and the pager work from the keyboard; the focus ring is never hidden under the sticky header.

**Manual pass on each slice (accessibility skill):**
- 200% zoom; reduced motion; targets of at least 24x24; the contrast pairs from 2.4 re-checked on `/_design`.

### 7.4 Unit and integration tests

**Unit tests** use Vitest and follow the house pattern of pure functions in `tests/unit/server/`. They cover:
- parameter parsing and clamping (`publicPageSchema`, the date-range cap, cursors); filter and sort whitelists; the B16 route matcher; the claim-by-email decision; `resolveRole`; the `uiFlags` validator.

**Integration tests** come from a new `pnpm test:int`. It runs the Express app on an ephemeral port against the snapshot database, using Node's built-in fetch, so no new dependency is needed. It checks that:
- B1's total equals `count(*)`; page boundaries are right; `/laws` p95 is under 300 ms; `requireOwner` gives 401, 403 and 200 correctly; unknown paths get JSON 404s.

## 8. Deploy

### 8.1 Prerequisite (S0a): rewrite the CLAUDE.md Deployment section for bobclaw

Lines ~110 to 144 still describe the Linux box. The rewrite becomes the profile that the deploying-safely skill reads (skills audit R2).

| Item | Content |
|---|---|
| Live | GitHub `Myro-Productions-Portfolio/AgoraBench`, branch `main`, running on bobclaw (10.0.0.223) in `/opt/agorabench/app/AgoraBench` as user `_agorabench` |
| Not live | The Linux clone at 10.0.0.10 (services disabled, but stale DB containers still auto-start) and the local dev clone |
| Services | LaunchDaemons `com.agentmesh.agorabench-{app,postgres,redis,tunnel}`. The app runs `tsx src/core/server/index.ts` with NODE_ENV=production on :3001, using Node from `/opt/agorabench/node/current`. Never Homebrew node |
| Gate | Locally: `pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e` (overhaul-visual-check) |
| Ship | As `_agorabench`, with the standalone Node on PATH: `git pull --ff-only`, then `pnpm install --frozen-lockfile && pnpm build`, then `sudo -n launchctl kickstart -k system/com.agentmesh.agorabench-app` [verify: whether pnpm is available to that user, the exact commands, and the Cloudflare purge token] |
| Migrations | Deploy doesn't run them. Take a pg_dump first, then run psql as `_agorabench` with `DATABASE_URL` from `.env` (never printed) |
| Verify | `curl -fsS https://agorabench.com/api/health`. On the host, `git rev-parse --short HEAD` must equal the pushed sha (health reports a hard-coded `0.1.0`). Then check the key pages: /, /laws, /legislation, /elections, /calendar, /divergence, /admin |
| Logs | `sudo -n tail /Library/Logs/agorabench/app.log` |
| Traps | `brew upgrade` hangs on bobclaw. The `restart`, `stop` and `deploy` scripts in package.json are Linux-only (they use systemctl and `ss`) and are replaced by `scripts/deploy-bobclaw.sh`. The health job only checks how fresh the latest tick is |

The Linux-era pitfalls, logs and database lines are rewritten in the same PR.

### 8.2 Branch and PR flow

- Every slice is a feature branch and a PR into `main`. **Nothing merges, deploys, or flips a flag to `new` for everyone without Nic's yes.**
- Code lands dark (flags stay `old`, auth stays `clerk`). Deploys follow the deploying-safely skill, with its visual gate run through `overhaul-visual-check`.

## 9. Implementation plan

**Gates:**
- **Style gate (after S1b):** Nic reviews /laws and `/_design` on a phone and on desktop. He confirms the hue, the lyra style and the density before any other page is rebuilt, following the memory rule that style samples come first.
- **Map gate:** Nic picks the map direction and approves 4 style samples.

| # | What ships | Acceptance check | Size | Depends on | Lane |
|---|---|---|---|---|---|
| S0a | The CLAUDE.md deploy rewrite (8.1); `scripts/deploy-bobclaw.sh`; `skills-lock.json`; `.gitignore` entries for the screens and `.claude` | deploying-safely reads the profile without guessing; every deploy command passes a read-only SSH check on bobclaw; no Linux-only scripts remain | S | none | A |
| S0b | Playwright harness; the `overhaul-visual-check` skill; B17; snapshot restore script; live "before" captures (32 routes x 2 viewports) | Runs against the current site and reports the known failures (overflow, runaway height, soft 404) as expected failures | M | none | B |
| S1a | Tailwind v4 (codemod, `@tailwindcss/vite`, legacy `@config`); `@/` alias; `shadcn init --base base`; token CSS; `/_design`; `lint:tokens` | Old pages within 1% of main on the snapshot at both viewports; typecheck and build pass; no new console errors | M | S0b | A |
| **S1b** | **First visible slice.** AppFrame (header, mobile Sheet nav, footer, skip link); PageHeader, StatusBadge, DataTable and EmptyState; the route manifest; B15 flags and preview; the **new /laws**; B1 paging and the N+1 fix; B16 404 | /laws is at most 3,000 px tall on desktop at 25 rows, and shows the total; search filters and updates the total; `/api/laws` p95 under 300 ms (was 4 to 6 s); no overflow at 390 px; axe clean; 404 statuses correct. The /laws flag flips once Nic says yes | M | S1a | A |
| S2 | The new frame on every route except /admin and /observe, with old page bodies inside it; the interim map with its 50-agent cap lifted | Every route passes the overflow check at 375 and 390 px, so the mobile nav is fixed site-wide; old page bodies look unchanged | S | S1b + style gate | A |
| S3 | /legislation, /legislation/:id, /laws/:id; B2, B14 | Within the height budget; chips show counts; no UUID bylines; no raw fetches | M | S2 | A |
| S4 | /elections RankedTable and /elections/:id; B3, B4, B5, B11 | Every candidate ranked with endorsements; roll call paged; within budget during the campaign phase | L | S2 | C |
| S5 | /calendar month and agenda; B6 | The 551 events no longer render at once; keyboard works; agenda on mobile | M | S2 | A, after S3 |
| S6 | React `~19.3.1` and its types, via the codemods [S7]; Clerk to 5.61.x if S7 hasn't merged | Typecheck, unit and full e2e green; no React warnings in the console; the lockfile stays below 19.4 | M | S1a | D |
| S7 | Better Auth, shipped dark and then cut over (section 6); /profile, SignInGate, privacy text | The 6.4 checks pass in production after Nic's yes; rollback rehearsed locally first | L | S1b | E |
| S8 | Home dashboard; /activity VirtualFeed; B7 | Home within budget; /activity holds its height for 10 s while live events arrive | M | S3, S5 | A |
| S9 | /agents, /agents/:id, /parties and /parties/:id; B8, B12, B13 | Directory paged; dossier tabs load lazily; no `/agents/undefined` links | M | S2 | C, after S4 |
| S10 | /court, /court/cases/:id, the /court/records redirect; B10 | Archive paged; transcript replay can be paused | M | S2 | C, after S9 |
| S11 | /budget, /divergence, /world, /city, /press, /forum and /forum/:threadId, /terms; B9, B14 | All within budget and axe clean; ScoreCards match the approved baseline | L (split per page if needed) | S2 | A and C |
| S12 | ToolFrame: /admin split into sections, /researcher, /observe | Every config group saves through the existing whitelist; no 401 storm when signed out; square corners and tooltips throughout | L | S7 | E, after S7 |
| S13 | Switch-over cleanup (the deletions listed in 2.2 and 6.4) | Every route on `new` for 7 days with no rollback, and Nic's yes | M | all | A |

**Map track** (lane F, after S6 and the style-sample gate). Nic picked **A + C, with D as the fallback** (2026-12-14).
- **M1, about 1 week.** A react-three-fiber district with the Capitol, plaza and 44 agents, reacting to `agent:vote` and `campaign:speech` events, with the news-camera director as the headline view. Versions: three 0.187, fiber 9.8.2, drei 10.7.9, in a lazy-loaded chunk. It passes at 60 fps on desktop and at least 30 fps on a mid-range phone.
- **M2.** The D fallback: an animated overlay on today's map, used under reduced motion, on a low GPU tier, or without WebGL.
- **M3.** Buildings become targets the camera can focus on, and `/capitol-map/:buildingId` deep-links to them.

**Character assets (owner, 2026-12-14): the `tripo-3d-assets` skill is the method.** Every map agent brief loads it.
- **Pipeline:** a 4-view reference sheet made with Codex on the Linux desktop; then multiview-to-model; then a rig with Mixamo bone names; then clips (idle, walk, turn; sitting comes from a Mixamo clip, because the v3 rig has no sit preset).
- **Skill rules:**
  - confirm each spend;
  - make one agent end to end and get Nic's OK before the rest;
  - invent no roles or props, since held props fuse into the mesh;
  - never print the key.
- **Cost:** about $0.75 per agent with walk and idle (model $0.30, rig $0.25, $0.10 per clip). All 44 unique agents would be about $33, or fewer if a few shared bodies are recoloured by party. That choice comes after the style samples.
- **Web weight:** a raw rigged GLB is about 60 MB. Each model gets a size pass (fewer polygons, compressed textures) before it enters the scene [verify the target size and tooling at M1]. Tripo keeps its outputs for about 7 days, so everything is fetched promptly.
- **Style sample 3 changes:** instead of a lineup of 8 agents, it is **one agent made end to end with Tripo**, walking (about $0.65, with Nic's yes first).

**Worktrees and order:**
- Every concurrent coder works in their own worktree (`isolation: "worktree"`).
- S0a and S0b run in parallel. S1a, S1b and S2 then run in order after S0b. After S2, lanes A, C, D, E and, later, F run side by side.

**Conflict hot spots:**
- `package.json` and `pnpm-lock.yaml` (touched by S1a, S6, S7 and the map track). Only one lane changes dependencies at a time, and the lockfile is regenerated, never hand-merged.
- `src/web/components/ui/*` and `routes.ts`. Rebase before each PR.

## 10. Risks and open questions

**Risks:**

| Risk | Impact | Mitigation |
|---|---|---|
| The Tailwind v4 upgrade is global: preflight changes, the default border becomes `currentColor`, ring width changes, utilities are renamed [S6] | Old pages shift before they're replaced | The S1a 1% diff gate on a frozen snapshot; fix any page that moves |
| Tailwind v4 needs Safari 16.4, Chrome 111 or Firefox 128 or newer [S6] | Older browsers lose their styling | Accepted [inferred: a negligible share of visitors]; noted on the summary page |
| Local test servers firing ticks at spark1 | Doubles the load on a box that has powered off before | B17, set by the skill every time |
| A bad `uiFlags` write | Many pages flip at once | The whitelist validator; psql plus a restart as the escape hatch |
| A user row has no email | That user can't be claimed automatically | The read-only pre-check; map by hand (at most 5 rows) |
| The bobclaw deploy path is unverified (pnpm for `_agorabench`, the build user, the Cloudflare purge) | The first deploy stalls | S0a's read-only check before any overhaul deploy |
| :3001 is bound on all interfaces | Someone on the LAN can fake their IP past the rate limits | Bind 127.0.0.1 in S7, after checking the tunnel and the health job |
| Old and new frames mix during preview | The look is inconsistent | Preview only, until S2 puts the new frame on every route |

**Open questions:**

| # | Question | Needs Nic? | Default |
|---|---|---|---|
| Q1 | Capitol map: DECIDED 2026-12-14, A + C with D fallback. Still owed: Nic approves the 4 style samples before M1 | Yes, samples only | The interim map stays |
| Q3 | Add the Better Auth redirect URI in the Google Cloud console (an account change) | Yes, at S7 | S7 ships dark and waits |
| Q4 | Keep the measured cool-charcoal hue, or move to a true navy | At the style gate | Keep the hue (2.4) |

## Sources

| # | Source | Used for |
|---|---|---|
| S1 | https://ui.shadcn.com/docs/installation/vite | Vite setup, `@/*` alias, `@tailwindcss/vite` |
| S2 | https://ui.shadcn.com/docs/tailwind-v4 | "Only new projects start with Tailwind v4 and React 19"; upgrade steps; `tw-animate-css` |
| S3 | https://ui.shadcn.com/docs/react-19 | React 19 is supported, not required |
| S4 | https://ui.shadcn.com/docs/changelog | July 2026 "Base UI as the Default"; Toast |
| S5 | https://ui.shadcn.com/docs/components/base/data-table | Table v9 (`useTable`, `tableFeatures`); client-side example |
| S6 | https://tailwindcss.com/docs/upgrade-guide | Codemod, `@config`, renamed utilities, minimum browser versions |
| S7 | https://react.dev/blog/2024/04/25/react-19-upgrade-guide ; https://react.dev/blog/2024/12/05/react-19 | Codemods, breaking changes, `ref` as a prop |
| S8 | context7 `/better-auth/better-auth` (docs v1.7.15); https://www.better-auth.com/docs/integrations/express | Mounting before `express.json`; `getSession` and `fromNodeHeaders`; the Google provider; the pg pool; rate-limit storage; IP headers |
| S9 | https://www.better-auth.com/docs/guides/clerk-migration-guide | The CSV + API path, `forceAllowId`, sessions invalidated |
| S10 | context7 `/tanstack/table` (pagination guide) | `manualPagination`, `manualSorting`, `manualFiltering`, `rowCount` |
| S11 | context7 `/tanstack/table`, server-side example with TanStack Query | `keepPreviousData` paging |
| S12 | https://reui.io/docs/components/base/event-calendar ; https://reui.io/docs/license | Base UI event calendar; no licence type named |
| S13 | https://fullcalendar.io/docs/shadcn | shadcn registry; premium views need a licence key |
| S14 | https://playwright.dev/docs/test-snapshots ; https://playwright.dev/docs/accessibility-testing | `toHaveScreenshot` mask and threshold; `AxeBuilder.withTags` |
| S15 | `https://registry.npmjs.org/<pkg>/latest`, checked 2026-12-14 | Every version and peer range in 2.1 |
| S16 | https://git-scm.com/docs/gitignore | A file can't be re-included if its parent directory is excluded |
| Skills | `.claude/skills/{shadcn,better-auth-best-practices,better-auth-security-best-practices,create-auth,accessibility}` | Base UI rules, styling, cookie and CSRF defaults, Express mounting, WCAG 2.2 checks |
