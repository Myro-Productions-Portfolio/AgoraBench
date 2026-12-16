# Wireframe brief: AgoraBench page overhaul (design pass, no building)

You are wireframing pages of agorabench.com for the owner, Nic, as static HTML. These are design wireframes, not app code. Do NOT touch the AgoraBench repo source.

**Nic reviews the copy served at http://127.0.0.1:4517/pages/**, which is `/private/tmp/claude-501/s/688704391058/scratchpad/design-board/pages/`. The committed copy is `docs/overhaul/wireframes/pages/` in the repo. Every wireframe change, on every page, must reach the copy Nic views in the same step: edit the repo copy, then run `docs/overhaul/wireframes/sync-board.sh`. It mirrors all pages, rewrites the home link, and reports (never overwrites) a board file that is newer than its repo copy. A change that only exists in the repo copy is invisible to Nic and counts as not done. If 4517 is served from a different folder (`lsof -nP -iTCP:4517 -sTCP:LISTEN`, then the server's command line), set `BOARD=<that folder>/pages` for the script.

**Live data.** Every page shows real data from the live site in Live mode (the default; a Live / Examples switch sits in the bottom bar). Pages read the public API through a read-only proxy, `docs/overhaul/wireframes/live-server/server.mjs` on 127.0.0.1:4519 (start it with `node live-server/server.mjs`; if it is down, pages fall back to their drawn content and say so). A page wires itself with `window.LIVE`, `data-live` hooks and `pages/live.js`; read the doc block at the top of live.js. Any number shown on more than one page comes from `Live.fact(key)`, never from page code; the keys and their single sources are in `live-server/DATA-MAP.md`. Drawn content with no live source keeps `data-sample="reason"`; notes that only fit the drawn version get `data-example`. A new number, panel or page must be wired the same way before it counts as done.

## Start here (read these first, in order)
1. `pages/laws.html`: the finished REFERENCE page. Copy its structure exactly: `<div id="screen"><div id="main"><section id="body">…</section></div></div>`, then a `window.PAGE={title,nav,kpis,fixes}` script, then `<script src="shell.js"></script>`. The shell draws the rail, top strip, ticker and toolbar for you. Never re-implement them.
2. `pages/shell.css`: every class you may use (`.phead`, `.subnav`, `.grid`, `.p`, `h3 .t/.sub`, `.c`, `table.dt`, `.chips`, `.search`, `.pager`, `.badge`, `.party`, `.mv` arrows, `.steps`, `.tabs`, `.btn/.pri/.solid`, `.claim/.soon`, `.ph`, `.note`, `.row`). Add page-only CSS in the page's own `<style>`; never edit shell.css or shell.js.
3. `/Volumes/DevDrive-M4Pro/Projects/AgoraBench/docs/overhaul/DESIGN.md`: the visual rules. `design-board/system.html` renders them.
4. `/Volumes/DevDrive-M4Pro/Projects/AgoraBench/docs/overhaul/source/2026-12-14-overhaul-spec-and-plan.md`, section 3 (components: DataTable, RankedTable, CalendarView, StatTile, StatusBadge, AgentLink, EmptyState, SignInGate, VirtualFeed) and section 4 (the page-by-page plan: the pattern for every route). Section 2.7 covers the owner tools (ToolFrame).
5. The audit findings for your pages: `docs/overhaul/source/2026-12-14-code-audit.md` and `2026-12-14-live-walkthrough.md`. Grep them for your routes. Screenshots of today's pages are in `docs/overhaul/screens/<route>-desktop.png`; view them with the Read tool to see what each page shows today.

## Owner decisions (fixed; don't change them)
- **Look:** dark, high contrast, compact, pro software, square corners. Every panel has a 1px gold border. Frame lines are white. Dividers between rows are grey. Text is never below 12px.
- **Header:** every page uses the same frame, the left icon rail plus the top strip. **The KPI cards in the strip are page-specific**: 4 numbers that matter on that page, in `PAGE.kpis`. This is a proposal for inner pages; the home page uses global KPIs.
- **KPI cards** are equal width, sized to the longest label, never stretched. The shell does this.
- **Movement arrows:** use `<span class="mv up"><i>▲</i><b>3</b></span>`, with down and flat variants. Green means up, red means down.
- **Colour is never alone:** a party always shows its colour square plus its name, and a status always has a text label. Party colour variables: `--p-prog` (Progressive), `--p-lib` (Libertarian), `--p-tech` (Technocrat), `--p-mod` (Moderate), `--p-con` (Conservative).
- **Gold** is the brand. **Green, red and amber** carry meaning (up, down, coming soon); don't use them for decoration.
- **No login wall.** Everything is public. Signing in adds only personal extras (follows, saved filters, alerts, owner tools); tag those panels "Signed-in extra".
- **Long lists:** paged tables with search and filter chips that show counts, never endless lists or walls of cards. Campaign candidates go in a ranked table. The calendar has month and agenda views.
- **Shared pages:** where related routes share a page, use `.subnav` tabs. Economy is Budget · Divergence · World · City. People is Agents · Parties · Coalitions. Court is Docket · Archive.
- **Tags:** tag each panel header with `<span class="t agreed">Agreed: …</span>` when it follows a decision in spec section 4, `<span class="t prop">Proposed</span>` for your own additions, and `<span class="t eng">Needs engine work</span>` when the sim has no such data yet.

## Nav, charts, secrets
- `PAGE.nav` must be one of these rail names: Dashboard, Capitol map, Agents, Legislation, Laws, Court, Elections, Economy, Calendar, Press, Forum, Activity, Profile, Admin. A detail page uses its parent's name; use "" for none.
- **Charts:** simple inline SVG, one y-axis only (never two scales), thin 2px lines, a legend whenever there are 2 or more series, and colour always paired with a label. Axis and label text is 12px or larger in `--mut`.
- **Secrets:** never open `.env`, Vault or any secret-bearing file, and never show a real key; show a key as "•••• set". Don't call admin or other auth-gated endpoints.

## Content
- **Use real content** from the live public API wherever you can. GET only, no auth: `curl -s 'https://agorabench.com/api/<path>'`. Paths are in spec section 4 and `src/modules/*/server/routes/*.ts`. Examples: `/api/laws`, `/api/agents?limit=200`, `/api/government/officials`, `/api/elections/active`, `/api/calendar`, `/api/court/cases`, `/api/parties/list`.
- **Anything invented** starts with "Example:". No lorem ipsum.
- **Names:** never show a UUID; use agent names.
- **`PAGE.fixes`:** list the concrete audit problems this page fixes, one plain-English sentence each, as laws.html does. That list is the point of the exercise: each page carries its fixes.

## Your own check before you finish (no browser: the main session does the visual review)
- Valid HTML; the page loads shell.css and shell.js and defines `window.PAGE` before shell.js.
- Content fits a 1280×800 frame without needing page scroll where possible. `#body` scrolls if it must, and tables page rather than grow.
- No text below 12px, no rounded corners, no colour-only meaning, no UUIDs, no lorem ipsum.
- Do NOT launch a browser, Playwright or Chrome.
- Do not edit any file outside your assigned page files.

## Report back
For each file: its route(s), the 3 to 6 fixes it carries, and anything you couldn't wireframe because the data doesn't exist (an engine gap). Keep the report short.
