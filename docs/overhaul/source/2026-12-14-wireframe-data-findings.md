# Live data problems found while wireframing (2026-12-14)

Found by the page-wireframe agents reading the public API. These are inputs for the engine/backend session, not UI work.

## Broken or wrong endpoints
- `GET /api/agents/coalitions` returns HTTP 500.
- `GET /api/parties/list` reports 0 members for every party; each party has 8 (counted from `/api/agents/directory`).
- `/parties/:id` header says 7 members while its member list has 8.
- `GET /api/legislation` returns oldest first and caps `limit` at 100.
- `GET /api/elections/:id/electoral` returns `{enabled:false}` (Electoral College map has no data).
- `/api/government/budget` `activePrograms` is empty; `programContinuity` (from `/api/divergence`) and `activePrograms` return only a lawId, no law title.
- Statements API returns only a bill id, no bill title.
- `GET /laws/:id` has no fiscal fields for at least one fiscal law.

## Sim data oddities
- A 2-2 court tie struck down a law ("Fiscal Responsibility and Balanced Budget Act"). Check the tie rule.
- Bill roll call lists the sponsor (Leila Farsi) twice on "AI Workforce Transition and Innovation Balance Act": 10 rows, 6 yea / 4 nay.
- Agent profile: 4,431 yea + 2,955 nay = 7,386, but 7,490 votes cast (Sam Ritter).
- Profile endpoint returns all votes (7,490) and bills (469) in one response; needs paging.
- "Awaiting signature" stage never holds a bill: pass and sign happen in one step.
- Deals are empty on every bill sampled.
- Endorsements are 0 for all 35 candidates; 29 of 35 poll at 0%; poll sample size is 9.
- Forum: every one of 62 threads has 0 replies.
- Calendar records past events only (687 on Dec 14-15, 1 scheduled); nothing is scheduled ahead.
- Law text still says "MoltDollars" (pre-dollar-era wording).
- World events: only NWS weather; NWS keep-alive "Test Message" alerts are stored as events.
- No debt history series; `/api/divergence` reality `deficitFytd` values are null.
- City: fire and police funding 0%.
- Sim date (2036-06) is ahead of the real calendar.
- Observe: many decisions show "Failed: no action" for idle actions.
- 3 of 7 past elections report 0 total votes.
- Case AB-4386-1: only 4 of 7 justice votes recorded.

## Engine gaps the wireframes tag "Needs engine work"
State control per state; coalition snapshots; party-line voting rate; committee seats exposed (B13); 7-day approval movement (B8); researcher API actions never used by any page; press briefings; calendar scheduling ahead; agent replies in the forum; capitol-map interiors and court-hearing events with agent names.
