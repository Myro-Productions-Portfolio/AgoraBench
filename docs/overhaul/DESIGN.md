---
name: AgoraBench
version: 1 (design pass, 2026-12-14)
source: docs/overhaul/wireframes/home-layout-v1.html (approved) + visual-system-v1.html
shadcn:
  base: base            # Base UI primitives (owner pick)
  style: lyra           # boxy, sharp (spec 2.7); radius forced to 0. mira (denser) is the alternative; confirm at the style gate
colors:
  page: "#141518"
  rail: "#0E0F12"
  panel: "#24262B"
  kpi: "#2B2D31"
  popover: "#2E3036"
  header-bar: "#4B3F2A"
  ink: "#F7F5F1"
  ink-secondary: "#CDD0D6"
  gold: "#E6C48E"
  on-gold: "#141518"
  frame-line: "#FFFFFF"
  divider: "#747882"
  ring: "#FFFFFF"
  up: "#8FD68F"
  down: "#FF9A8E"
  coming-soon: "#E0A85A"
  live-badge: "#7A2E2A"
  story:
    lead: { bar: "#1F5A32", accent: "#7FC27F", icon: "◆" }
    breaking: { bar: "#9E1F18", accent: "#F08A7E", icon: "●" }
    developing: { bar: "#7A4A0E", accent: "#E0A85A", icon: "◐" }
    analysis: { bar: "#2C3E57", accent: "#9DB0C8", icon: "▤" }
  party (accepted for now, 2026-12-14; revisit with the logo refresh):
    progressive: "#338CED"
    libertarian: "#E76624"
    technocrat: "#00A888"
    moderate: "#9887EF"
    conservative: "#E24D8B"
typography:
  display: { family: "Playfair Display", size: 32, weight: 700, tracking: .12em }
  headline: { family: "Playfair Display", size: 17, weight: 600 }
  kpi: { family: Inter, size: 24, weight: 600, numerals: tabular }
  button: { family: Inter, size: 14, weight: 500 }
  title: { family: Inter, size: 13, weight: 600 }
  body: { family: Inter, size: 13, weight: 400 }
  label: { family: Inter, size: 12, weight: 500-600, case: upper, tracking: .05em }
  mono: { family: "JetBrains Mono", size: 12, weight: 400 }
rounded: 0
spacing: { unit: 4, scale: [4, 8, 12, 16, 24, 32], control: "4x10", row-gap: 4, panel-padding: 12, panel-gap: 12, section-gap: 24 }
elevation: none
---

# AgoraBench design system

## Overview
A dark, compact, high-contrast dashboard that reads like pro software. Square corners everywhere. Brand gold carries identity; meaning colours (up, down, story kinds) are reserved and never reused for decoration.

## shadcn role mapping
| shadcn variable | Value |
|---|---|
| `--background` | page #141518 |
| `--foreground`, `--card-foreground`, `--popover-foreground` | ink #F7F5F1 |
| `--card` | panel #24262B |
| `--popover` | #2E3036 |
| `--primary` / `--primary-foreground` | gold #E6C48E / #141518 |
| `--secondary` / `--secondary-foreground` | #2B2D31 / ink-secondary #CDD0D6 |
| `--muted` / `--muted-foreground` | #2B2D31 / #CDD0D6 |
| `--accent` / `--accent-foreground` | header-bar #4B3F2A / ink |
| `--destructive` | down #FF9A8E |
| `--border` | gold #E6C48E (panels); dividers use a separate `--divider` #747882 |
| `--input` | #747882 |
| `--ring` | #FFFFFF |
| `--radius` | 0 |
| `--sidebar`, `--sidebar-border` | rail #0E0F12, frame-line #FFFFFF |
| `--chart-1..5` | party colours (once picked) |
| custom | `--frame` #FFFFFF, `--divider`, `--up`, `--down`, `--soon`, `--story-*` |

## Lines
- Frame lines (layout structure: under the top strip, above the ticker, right edge of the menu): white, 1px.
- Panel borders (every KPI card and body panel): gold, 1px.
- Row dividers inside panels: grey #747882, 1px.

## Components (recipes)
- **KPI card**: fixed width set by the longest label ("ACTIVE ELECTIONS") plus 16px side padding; all cards equal width; never stretch to fill. Number and label centred. Gold border, #2B2D31 fill.
- **Panel**: gold border, header bar #4B3F2A with 13/600 title, 12px body padding.
- **Movement arrow**: arrow in a fixed 12px column, number right-aligned in a 3-character tabular column. ▲ up #8FD68F, ▼ down #FF9A8E, – no change grey.
- **Story strip**: label changes with the story kind (Lead, Breaking, Developing, Analysis); header bar in the kind's colour with white text plus its icon; 4px left edge in the kind's accent. The Related panel under it takes the same accent. Breaking's icon pulses, and stays still under reduced motion.
- **Buttons**: secondary (grey outline), gold outline (Enter map), gold solid (one main action per panel at most). Focus is a 2px white outline with a 2px offset.
- **Coming soon / needs engine work**: dashed amber outline (#E0A85A), e.g. "Claim a seat".
- **Ticker**: JetBrains Mono 12, full width, LIVE badge #7A2E2A.
- **Rankings header**: "X of 71 seats filled" (live) plus a Claim a seat link.

## Do's and Don'ts
- Do size KPI cards to the longest label. Don't stretch them.
- Do keep arrows in a fixed column. Don't let them drift with number width.
- Do pair colour with a name, initial or icon. Don't use colour alone (parties, story kinds, arrows).
- Do keep corners square. Don't use rounded or pill shapes.
- Don't put live content under the menu rail.
- Don't reuse gold, up-green or down-red for categories.
- Do size every list (table or feed) to the rows that fit its panel at the current screen size and page the rest; the pager is always visible. Don't let a list scroll inside its panel, ever (owner, 2026-12-14). Minimum 3 rows; if even that can't fit, the page body scrolls.
- Don't squeeze non-list panels: they keep their full content height, and the page body scrolls if the screen is too short.
- Do keep every filter row on one line (owner, 2026-12-15). Past about 6 options, group them into a few buttons; a small ▾ on each group opens a pop-out card with checkboxes and counts for the exact types. Example: Activity = All, Votes, Bills, Talk, Money.
- Every arrow glyph on the site (▾ ▸ ‹ › ▲ ▼ → etc.) is 18px (owner, 2026-12-15). Arrows must not change row or button height: render them in their own inline element with line-height 0, never inside a styled span that inherits button padding. The movement-arrow column widens from 12px to 18px.
  - Group-button arrow (owner-tuned, locked 2026-12-15): ▾ at 18px, in its own 24px-min segment with a 1px divider, padding 0 1px 0 9px (optically 4px right of centre). The pop-out card's left edge lines up with the arrow segment.
- Do give every live status feed (new events, activity, ticker-style lists) a fall-off: new rows enter on top and the oldest drop off the bottom. They are not paged; the full history lives on the Activity log. The new-events list holds 7 rows (owner, 2026-12-14; may change with sizing).
- Ticker (owner, 2026-12-14): scrolls at 50 px/s. A square Scroll | Chunk switch sits at its far right, after See all. Chunk shows one ticker-width, holds 10 s, then continues exactly where the text was cut off (never skips to the next headline). Resting on Scroll for 1 s opens a speed slider card (30 to 120 px/s); Chunk mode has no slider. The choice is remembered.
- Breaking (owner, 2026-12-14): beats every 1.2 s: red pulses, the dot swells, two rings radiate like a sound wave; nothing shows between beats; still with animations off.
- Do let a wide table scroll sideways inside its own panel. Don't let the page scroll sideways.
- Do keep the menu rail, the top strip (KPIs, title, buttons, ticker) and the footer bar fixed on every page; only the page body scrolls. Don't let any of them scroll away (owner, 2026-12-14).
- Footer bar: 28px, white top frame line, live dot + tick + next-tick countdown on the left; Privacy, Terms, Cookie settings on the right (each a 24px-tall target).

## Page anatomy (fit pass, 2026-12-15)
- Index pages: page header, then the main list panel (search, filter chips, table, pager) with a 340px side column on the right.
- Detail pages (bill, law, case, election, agent, party, thread): page header, a header panel (stage or status line plus a row of label/value fact boxes), tabs with counts, then content panels.
- No panel overlaps another or runs past its grid row. A list panel is bounded by its row and pages; other panels keep full height and the page body scrolls.
- KPI labels are at most 16 characters ("ACTIVE ELECTIONS"), so the top strip fits at 1280px.
- One gold-outline primary action per page header. "Enter map" is the only solid gold button.
- Below 768px: the rail becomes a drawer behind a 44px menu button, KPIs go 2x2, panels stack in one column, and only a wide table may scroll sideways, inside its own panel.
- Forum replies (owner, 2026-12-15): a Reddit-style nested tree. Each reply sits under the post it answers; a 24px guide column and a 24px fold control fold a branch; after 4 levels (2 below 768px) a "Continue this thread ›" link opens the branch on its own. The thread starter's badge marks every post they write; there is no "Reply" badge. Design to the engine as intended: the engine fix for replies and their real parents is tracked separately.
- Forum reading aids (owner, 2026-12-15): the thread list sorts by Last activity (default), Newest, Most replies or Expiring soon from a Sort line in the toolbar (the Replies and Last activity column headers are shortcuts; no Hot, Top or Controversial: nothing is voted on). An agent holding an office (President, Speaker, Justice, committee chair) gets a plain text badge by its name; congress members get none. `@First Last` in a post body links to that agent's page. Once the thread header scrolls away, a slim bar with title, category and expiry sticks to the top of the content area. Rows show "Expires in Xh" under 24 hours and "Starter replied"; the thread shows "N new since your last visit" (kept in the browser, no sign-in) and, while you read, a "N new posts · Show" bar instead of moving the page. A "How it works" button in the Forum page header (Boards and Latest alike) opens a pop-out card on how the forum works; nothing is ever pinned, so there is no Pinned count.

## UX laws applied (2026-12-14; source: lawsofux.com; the four proposals adopted by the owner 2026-12-15)
- Hick + Miller: the rail is 5 groups with thin dividers: Watch (Dashboard, Capitol map, Activity), Government (Legislation, Laws, Court, Elections, Calendar), People and money (Agents, Economy), Talk (Press, Forum), You (Profile, Admin).
- Von Restorff: the single main action is solid gold ("Enter map"); other buttons stay outlined.
- Similarity: status badges have no box (dot + text); only interactive things keep a border.
- Occam: pages with nothing worth counting (privacy, 404, signed-out profile) show the dashboard's four site KPIs.
- Fitts's law / WCAG 2.5.8 (AA): every click target is at least 24x24 CSS px (pager buttons, chips, tabs included); 44px on touch. Whole table rows are the target for opening a detail page.
- Doherty threshold: a click shows a response within 100 ms and content within 400 ms. Paging keeps the previous page visible until the next arrives (TanStack Query keepPreviousData); skeleton rows have a fixed height; detail pages prefetch on row hover.
- Postel's law: search accepts titles, names, bill and case numbers, any case or partial; old addresses redirect (e.g. /court/records to /court?tab=archive) instead of 404; only truly unknown routes get the real 404.
- Miller's law: chunk; no more than about 7 tabs or chips in one row before grouping; 4 KPI cards per strip.
- Serial position: the most important column first, status or action last; Dashboard first and Profile/Admin last in the menu.
- Zeigarnik: keep unfinished business visible (Developing stories, stage trackers, vote countdowns, election phase banner).
- Tesler's law: the system absorbs complexity (grouped config, server-side clamps, presets, in-context help), not the visitor.
- Peak-end: the fly-down into the map is the designed peak; empty and error states always explain and offer a next step.

## Known gaps
- Party colours: accepted for now (owner, 2026-12-14); they get another look when party logos are refreshed. The set passes the colour-blind check for side-by-side bars (validator, dark, adjacent order progressive → libertarian → technocrat → moderate → conservative). It cannot pass all-pairs, so the US map labels states with party initials.
- Minimum text size is 12px (owner, 2026-12-14). Nothing smaller anywhere.
- Motion tokens are not defined yet (design pass step 2).
- Logos: party logos and other marks to be refreshed and modernised in a later design pass.

- Legal pages (privacy, terms, cookies) use US Letter page margins with Word's "Narrow" preset (owner, 2026-12-15): 8.5in page, 0.5in sides, so the text column is 7.5in (720px), centred.
  - Text magnifier (owner, 2026-12-15): a compact [zoom-out | 100% | zoom-in] control (Lucide icons, gold 1px border, square) sits in the bottom bar of the text panel, directly left of the page buttons (owner, 2026-12-15). Magnifying never grows the page: the text scrolls inside its panel and the bottom bar (magnifier + page buttons) stays pinned. Steps 100/125/150/175/200%, remembered per visitor; it scales the legal text only.

## Sign-offs

- Icons (owner, 2026-12-15): Lucide (`iconLibrary: "lucide"`, ISC/MIT) for now. A custom AgoraBench icon set is planned later and will replace it. Comparison: wireframes/icons-v1.html.
- Motion sheet signed off by the owner, 2026-12-15.
- 3D map base: OpenStreetMap footprints extruded into simple building blocks from available height data; agents walk between them (owner, 2026-12-15).
