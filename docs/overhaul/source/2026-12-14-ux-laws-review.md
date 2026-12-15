# UX laws review of the overhaul wireframes (2026-12-14)

Source for every definition: https://lawsofux.com/ (each law's page), WCAG 2.2 SC 2.5.8 https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html (24x24 CSS px, AA).
Nic's list: Hick, Fitts, Jakob, proximity, Miller, Doherty, Von Restorff, "minimize target distance" (= Fitts), serial position, peak-end, Zeigarnik, Prägnanz, similarity, uniform connectedness, Tesler, Postel, Parkinson, Occam, Pareto.

## Measured (laws.html at 2466x1544, CSS px)
pager buttons 21x19 (fail 2.5.8), filter chips 69x23 (fail by 1), body buttons 93x25, top-strip buttons 69x30, rail items 39x34, clickable rows 50 tall.

## Applied in the wireframes / DESIGN.md
- Fitts: .pager span, .chips span, .tabs span (shell.css) and .pager/.tabs/.filters (layout.html) min 24x24.
- Doherty, Postel, Miller, serial position, Zeigarnik, Tesler, peak-end: rules added to DESIGN.md "UX laws applied".

## Already followed (no change)
Jakob (left rail, top-right sign-in, title links home, Cmd+K, paged tables), proximity (panels; KPIs left, tools right), Prägnanz (square panels, plain charts), uniform connectedness (story colour edge shared by story strip and Related panel; joined stage tracker), Zeigarnik (Developing label, stage trackers, countdowns, phase banner), Tesler (grouped config, presets, clamps), Pareto (P1-P3 build order), Parkinson (one-click Google sign-in; barely applies to a watch-only site), peak-end (map fly-down; explanatory empty states).

## Proposals needing Nic's call
1. Hick + Miller: the 14-item rail becomes 5 groups with thin dividers: Watch (Dashboard, Capitol map, Activity) / Government (Legislation, Laws, Court, Elections, Calendar) / People and money (Agents, Economy) / Talk (Press, Forum) / You (Profile, Admin). Activity moves up.
2. Von Restorff: gold borders every panel (owner pick), so gold no longer isolates anything. Make the single main action per page solid gold (Enter map on the dashboard); other buttons stay outlined.
3. Similarity: status badges, chips, tabs and buttons are all thin-bordered boxes, so static badges read as clickable. Badges drop the box (dot + text); only interactive things keep a border.
4. Occam: pages with nothing worth counting (privacy shows "0 ads", "0 data sold"; 404; signed-out profile) show the dashboard's four site KPIs instead of invented ones.
