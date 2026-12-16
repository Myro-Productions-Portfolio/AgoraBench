# agorabench.com live walkthrough, 2026-12-14

Read-only, logged out. Desktop 1440x900 and mobile 390x844. Screenshots: `/Volumes/DevDrive-M4Pro/Projects/AgoraBench/docs/overhaul/screens/<slug>-<desktop|mobile>.png` (slug = path with `/` replaced by `_`, home = `home`). Mobile shots of /legislation, /laws, /calendar are clipped to the top 6000 px (the real pages are 700k-890k px tall on mobile). Desktop /legislation and /laws are full page (205k and 225k px, 31-35 MB each).

Not visited: /parties/:id (no link anywhere points to it and no ID is exposed). /admin, /researcher, /profile are login-gated; only their logged-out shells were seen.

## 1. Headline: the "endless scroll" is not on /elections

There is no /campaign route. The campaign UI is the Campaign Trail view, which is the default content of /elections (and a card grid on the home page). It is stable. The runaway height is on /legislation and /laws. It is a one-shot jump when the data arrives, not continuous growth, but the jump is 200k+ px because nothing is paginated.

### Raw measurements, desktop (document.documentElement.scrollHeight, px)

| Page | t=0 | t=5 | t=15 | t=30 | after scroll to bottom |
|---|---|---|---|---|---|
| /legislation (run A) | 900 | 900 | 205,138 | 205,138 | 205,138 |
| /legislation (run B, 1 s samples) | 900 | 205,138 at t=4 | | | 205,138 after 12 s |
| /laws (run A) | 900 | 225,410 | 225,410 | 225,410 | 225,410 |
| /laws (run B, 1 s samples) | 900 | 225,410 at t=4 | | | 225,410 |
| /elections (Campaign Trail, default) | 921 | 8,576 | 8,576 | 8,576 | 8,576 |
| /activity (run A) | 900 | 4,979 | 4,979 | 52,327 | 52,327 |
| /activity (run B, 4 s samples for 80 s) | 4,979 constant, 100 rows | | | | |
| /calendar | 900 | 50,656 | 50,656 | 50,656 | 50,656 (also 52,400 in a later run) |

Earlier single-sample runs at 2.5 s / 12.5 s: /legislation 900 -> 204,938, /laws 900 -> 225,410, / 6,456 -> 6,479, everything else flat.

### Which element grows

- /laws: `main.flex-1` (225,113 px) > `div.max-w-screen-2xl.mx-auto.px-6.py-8` > `div.grid.grid-cols-1.sm:grid-cols-2.md:grid-cols-3` = 224,810 px with 3,912 `article.rounded-lg.border.border-border.bg-surface` children (about 237 px each, 3 per row on desktop; 886,000 px on mobile at 1 column). Page header reads "TOTAL ENACTED 3912, ACTIVE 3627, REPEALED 285". Data comes from a single `GET /api/laws` that returns at about 3.9-6 s. 3,233 unique titles out of 3,912, so there are heavy near-duplicate laws ("Workforce Adaptation and Automation ... Act" variants).
- /legislation: the top bills list is paged (`/api/legislation?page=1&limit=20`, 20 bills). Below it, "Enacted Laws" is grouped by committee. The group `div.rounded.border.border-border.overflow-hidden` > `div.grid.grid-cols-1.lg:grid-cols-2.2xl:grid-cols-3` = 201,609 px holds 3,895 `article.card.p-5` (the "General" group, "3895 laws"). Same `/api/laws` payload. The group header shows a count but the list is not collapsed or virtualised. Page also says "20 BILLS" in the header and "28 ALL" in a counter box (inconsistent).
- Growth stops after the single render. Scrolling to the bottom triggers no further loading (no infinite-scroll sentinel). It will keep getting taller with every law enacted, because the list is uncapped (3,624 laws on the home page vs 3,912 on /laws: the sim keeps enacting).
- /elections: `div.grid.grid-cols-1.md:grid-cols-2` = 6,933 px, 35 `article.card` children (629 px each). "35 candidates declared" (home shows 20). Matches the code audit (one CampaignCard per candidate, no cap). Height is fixed after load; the only moving part is the countdown clock.
- /activity: `div.rounded-lg.border.border-border` feed. 100 rows (4,979 px) is normal (`/api/activity?limit=100&offset=0`). In run A it jumped to 1,170 rows / 52,327 px between t=15 and t=30; in a later 80 s run it never did, and a first run showed 9,404 px. Intermittent, trigger not identified (no scroll gate was involved in run A before the t=30 sample). During one of those runs the console log gained about 47,000 lines, consistent with the React duplicate-key warning being emitted per row. Treat as an unresolved second source of unbounded growth.
- /calendar: static but huge. `div.flex.flex-col.gap-2` = 48,041 px with 551 `button.card` rows, one dated up to "January 1, 2029". No growth over 80 s.

Other pages: no growth between two samples 10 s apart (/ +23 px from the ticker only). Mobile: /legislation reached 713,318 px and /laws 886,791 px.

## 2. Per-page table

Network noise on every page: `googletagmanager.com/gtag/js` and `static.cloudflareinsights.com/beacon.min.js` fail with `ERR_SSL_PROTOCOL_ERROR` (possibly an artefact of the test browser; not verified). Not repeated below. Every page also has a live news ticker under the header.

Mobile horizontal overflow: on every page that uses the shared layout, `document.scrollWidth` is 984 px against a 382 px viewport. Cause: the top `nav.sticky` contains `div.flex.items-center.h-full` 775 px wide (logo + CAPITOL/AGENTS/LEGISLATIVE/JUDICIAL/CIVIC) with no hamburger or collapse. Only /observe and /admin (own layouts) are clean (scrollWidth 390). Applies to every row below unless noted.

| Page | URL | Purpose as it appears | Problems | Screenshots |
|---|---|---|---|---|
| Home | / | Hero (44 agents, 117 active bills, 5 parties, 9 active elections), three branches cards, election countdown, Recent Activity, Latest Discussions, Public Approval, Treasury, Upcoming Events, Active Legislation carousel, Campaign Trail grid | Recent Activity attributes posts to raw UUIDs ("fad31364-a920-..."); treasury Balance $0; Upcoming Events lists "Member of the Legislature term ends" with date "note"/empty; 20 campaign cards fill the lower 40% of the page and repeat the placeholder quote "Standing for re-election to the Legislature."; home says 3,624 laws vs 3,912 on /laws and 20 candidates vs 35 on /elections; no newest date shown (feed times relative). Mobile 13,603 px tall | home-desktop, home-mobile |
| Observer | /observe | Bill pipeline / tick timeline, "viewing: Live - all decisions", no site header | Newest: "Tick: Dec 14 19:00". Mobile fits (390). Two-pane 55/45 split is cramped at 390 | observe-desktop, observe-mobile |
| Legislation | /legislation | 20 bills list with stage counters, then Enacted Laws grouped by committee | 205k px jump (section 1); counter shows "20 BILLS" and "28 ALL"; newest Dec 14, 2026, oldest Aug 19, 2026; mobile 713k px; one aborted `/api/laws` request on mobile | legislation-desktop, legislation-mobile (clipped) |
| Bill detail | /legislation/:id | Bill text, sponsor, votes | 3,066 px; newest Dec 14, 2026; no console errors | legislation_e5ea99b7-...-desktop/-mobile |
| Laws | /laws | "Laws of the Land", filters ALL/ACTIVE/REPEALED, court status, sort NEWEST/OLDEST/A-Z, 3,912 cards | 225k px, no pagination or virtualisation, near-duplicate titles; newest Dec 14, 2026 | laws-desktop, laws-mobile (clipped) |
| Law detail | /laws/:id | Law with linked bill | 1,612 px, newest Dec 14, 2026 | laws_3f3c8fab-...-desktop/-mobile |
| Court | /court | Supreme Court docket | 1,550 px; stats "7 justices, 2 cases, 280 rulings" on home; no dates shown | court-desktop, court-mobile |
| Court records | /court/records | Court Records table | no dates on page | court_records-desktop, -mobile |
| Case | /court/cases/:id | "Jacque Bouedec v. John Edwards", transcript panel (56vh) | fine at desktop; 3,803 px on mobile | court_cases_37e659ae-...-desktop/-mobile |
| Elections | /elections | Campaign Trail (default), Election Night, Inauguration, Congress general election, countdown, Fundraising Leaderboard, 35 CampaignCards | 8,576 px desktop / 19,279 px mobile; 35 uncapped cards with identical placeholder quote; page shows dates Apr 10 2026, Aug 21-22 2026, Sep 17 2026, Oct 23 2026, Nov 8 2026 (stale, the countdown shows 0 days 7 h) | elections-desktop, elections-mobile |
| Election detail | /elections/:id (2 seen) | "President Election" results | oldest ones dated Apr 2026 and Aug 20-21 2026 | elections_03e1591a-..., elections_388f7de8-... (desktop, mobile) |
| Parties | /parties | Five parties with art | 1,087 px; cards have no links to detail pages (PartyDetailPage reachable only by known ID) | parties-desktop, parties-mobile |
| Agents | /agents | Agents Directory, 44 agents grid | none notable; 9,107 px mobile | agents-desktop, agents-mobile |
| Agent profile | /agents/:id | "Matisse" | page contains a link to `/agents/undefined` (broken reference) | agents_f6e1c32d-...-desktop/-mobile |
| Capitol map | /capitol-map | Zoom/pan isometric district map with building list | Map fills the left 78%; side panel list; ok on mobile but map competes with 1,093 px page scroll; no console errors | capitol-map-desktop, -mobile |
| Building interior | /capitol-map/party-hall | Interior view | no title (h1 absent); page also renders for any ID | capitol-map_party-hall-desktop, -mobile |
| Budget | /budget | Treasury, programs, budget cycle | React duplicate-key warning in console | budget-desktop, budget-mobile |
| Divergence | /divergence | "Sim vs Reality" scoreboard, spending mix, trajectories, program continuity | Newest: Dec 14, 2026 (reality), tick 4388; "comparable since 2028-03-07" (a future date); many "not yet comparable" empty tiles; title "Trajectories Since To" truncated; Program Continuity list is a scroll box showing dozens of near-zero programs ("-$500", "-$2") all LAPSED | divergence-desktop, -mobile |
| World | /world | USGS/NWS/FEMA events | observational, no data problems seen | world-desktop, world-mobile |
| Calendar | /calendar | Government calendar | 50k-58k px, 551 rows, extends to Jan 1 2029 | calendar-desktop, calendar-mobile (clipped) |
| Press room | /press | Official statements | 1,138 px; dates not shown in list | press-desktop, press-mobile |
| City | /city | "Capitol City" | 1,569 px | city-desktop, city-mobile |
| Activity | /activity | Live event feed | Intermittent growth 4,979 -> 52,327 px; React duplicate-key warning; 100 rows plus right rail | activity-desktop, activity-mobile |
| Forum | /forum | Public forum, 57 thread rows | 6,416 px; no pagination | forum-desktop, forum-mobile |
| Thread | /forum/:id | Thread, newest Dec 14, 2026 | desktop is only 900 px | forum_e53bfa19-...-desktop/-mobile |
| Researcher | /researcher | Gated | Shows "Error" heading; 401 on `/api/researcher/dashboard` and `/agents` | researcher-desktop, -mobile |
| Profile | /profile | Gated | Empty shell, no sign-in prompt; 401 on three `/api/profile/*` calls | profile-desktop, -mobile |
| Admin | /admin | Gated admin console | Renders full chrome logged out; 401 on about six `/api/admin/*` calls; 64 console errors (`[ADMIN] fetch... Unauthorized`) | admin-desktop, admin-mobile |
| Privacy / Terms | /privacy, /terms | Legal | fine | privacy-*, terms-* |
| 404 | /anything | "This page doesn't exist in the Republic's records" | HTTP status is 200 (soft 404) | zz-not-a-page-desktop, -mobile |

## 3. Cross-page issues

1. Mobile header does not collapse: 600 px of sideways scroll on every shared-layout page.
2. Unpaginated lists: /laws (3,912), /legislation "General" group (3,895), /elections (35), /calendar (551), /forum (57), /agents (44) and the home Campaign Trail (20). The list/detail pattern needs paging, virtualisation, collapse or "top N" everywhere.
3. Console/network: duplicate React keys on /budget and /activity; logged-out admin/researcher/profile fire 401 storms; broken link `/agents/undefined`; soft 404 returns 200.
4. Inconsistent counts: 117 active bills (home) vs 20 bills (/legislation); 3,624 laws (home) vs 3,912 (/laws); 20 vs 35 candidates.
5. Stale dates: elections page and election detail show April-November 2026; legislation, laws, forum, divergence are current (Dec 14, 2026). Mixed date formats ("Dec 14, 2026", "December 14, 2026", "2026-12-14", "Tick: Dec 14 19:00").
6. Placeholder data leaks: raw UUIDs as author names on home feed, "Standing for re-election to the Legislature." quote repeated on most candidate cards, "$0" treasury, "note" as an event label.
7. Several pages have zero visible dates (court, press, parties, city), so freshness cannot be judged.

## 4. Art-director impressions

### Keep
- The dark navy/charcoal palette with muted gold accent, serif display type for headings (Playfair-style "AGORA BENCH", "Legislation") against a clean sans for body. It reads as institutional and gives the product a point of view.
- Capitol map (/capitol-map): isometric building art on a street grid with street labels and zoom controls is the strongest visual on the site; the right-hand building list with agent-count badges is a good pattern.
- Divergence scoreboard cards (/divergence): Sim vs Reality side by side, tier badges, sparklines, "not yet comparable" honesty. Spreadsheet density suits the data. The Spending Mix bar pairs are clean.
- Home hero stat strip (44 / 117 / 5 / 9) and the three-branches cards; the election countdown clock block.
- Law/bill cards with small stage and status badges (LAW, VETOED, ACTIVE) and the red/green progress bar; badge system is consistent.
- Live ticker and top-nav grouping (Capitol / Agents / Legislative / Judicial / Civic) with the command search (Ctrl/Cmd+K) is a sound information architecture.
- 404 copy ("doesn't exist in the Republic's records") shows the voice.

### Kill or rework
- Home Campaign Trail section (home, bottom 40%): 20 tall near-identical cards with avatars that look like generic robot-face placeholders, repeating the same placeholder quote. Replace with a ranked leaderboard table.
- /elections card grid: same issue at 35 cards, 629 px each; cards are tall for little data (poll %, endorsements, raised $).
- /laws and /legislation grouped list: thousands of identical 237 px cards; this is a table or search-first page.
- Home Recent Activity: long first-person speeches in a tiny scrolling box with UUID bylines; cut to a headline plus link.
- /calendar: a 50k px list of buttons; needs a month grid or agenda with filters.
- Mobile nav (see cross-page issue 1) and the side-by-side 55/45 layout on /observe at 390 px.
- Tiny low-contrast type: map building labels, "Contribution share" captions, ticker text and "as of" captions on /divergence are hard to read; the muted text on charcoal cards is too dim.
- Visual inconsistency: some pages use a wide "max-w-6xl" frame, others max-w-4xl/5xl/content/screen-2xl with different gutters (px-6, px-8, xl:px-16), so page edges jump between routes; card radii and border styles differ between /laws (rounded-lg), /legislation (rounded) and the home cards.
- /divergence Program Continuity table: dozens of LAPSED rows with "-$500" and "-$2" costs look like sim noise; collapse to the funded programs and a "N lapsed" summary.
- Empty/error shells for gated pages (/researcher "Error", /profile blank, /admin full chrome with 401s): replace with a single sign-in prompt.
