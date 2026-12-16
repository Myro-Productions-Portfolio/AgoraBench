# Spec: Press Briefing — a simulated physics subsystem

2026-07-11. Research + spec + implementation plan for turning the Press Room's Briefing Room from a
static reference-art view into a real simulated event: when something significant happens in the sim, a
relevant official takes the podium, other agents ask questions, and the exchange produces real
consequences (approval, sentiment). Grounded in a full engine recon (file:line refs throughout); every
primitive below is verified against the working tree. Nothing here is built yet — this is the design.

Governing doctrine (project standing rules this obeys):
- **Engine is physics, not policy.** The briefing is a consequence system with clean seams, not a
  guardrail. It replicates what a press briefing *is* — officials answer for events under questioning —
  and lets the AIs write all the content. No scripted outcomes.
- **Society as physics subsystems.** The briefing is one more subsystem (like the Gazette, the fiscal
  loop, elections) seeded from how briefings work in reality, then left to diverge.
- **Real data only.** Occupancy, speaker, and questions are driven by real sim state. When nobody is
  briefing, the room is empty — no invented agents standing around (the current placeholder behavior is
  explicitly replaced; see §6).

---

## 1. What this is, in one paragraph

A press briefing is what happens *after* a significant public event. A major bill passes or fails, the
president vetoes, a coalition deal breaks, an election is decided — and the responsible official (or a
spokesperson) stands at the podium, makes an opening statement, and takes questions from other agents.
The questions and answers move approval (did the official handle it well?) and sentiment between the
questioner and the speaker (was it a friendly softball or a hostile grilling?). Court cases do **not**
trigger briefings — those live in the judicial arc and stay there. The briefing is the room where the
*political* consequence of an event gets litigated in public.

This is modeled directly on the existing Public Statements phase (Phase 11.5), which already does
"significant event → responsible agent speaks → approval moves → broadcast." The briefing extends that
single-shot mechanic into a multi-turn event (statement → N questions → N answers) with sentiment
consequences and its own persistence.

---

## 2. Triggers — when a briefing happens

A briefing is event-driven, never scheduled. The engine already computes, every tick, the exact set of
"significant things that just happened" — the same arrays the Public Statements phase and the Gazette
both consume. The briefing reuses them verbatim; it does not invent a new notion of significance.

In-tick significance arrays (declared `agentTick.ts:170-177`, populated during the tick):

| Signal | Populated at | Briefing relevance |
|---|---|---|
| `passedBillsThisTick` | Phase 5, `agentTick.ts:2017` | **Major bill passed** → sponsor/president briefs |
| `failedBillsThisTick` | Phase 5, `agentTick.ts:2063` | **Major bill failed** → sponsor briefs (defensive) |
| `vetoedByPresidentThisTick` | Phase 6, `agentTick.ts:2351` | **Veto** → president briefs (the classic podium moment) |
| `brokenDealsThisTick` | Phase 2c, `agentTick.ts:1465` | **Coalition deal broke** → wronged party or breaker briefs |
| `electionResultsThisTick` | Phase 14, `agentTick.ts:5587` | **Election decided** → winner briefs |

**Significance gate.** Not every passed bill deserves a briefing — the sim passes routine bills. Reuse
the Gazette's existing significance definition: `buildGazetteDigest(input)`
(`src/core/server/lib/gazetteDigest.ts:48`) already takes these same arrays and returns a bounded bullet
list, or `null` when nothing notable happened (`gazetteDigest.ts:72`). The briefing trigger reuses that
same "is this notable?" logic — a briefing fires only for events that would also make the Gazette. This
keeps briefings rare and meaningful (they mark the tick's headline event), and guarantees the briefing
and the Gazette agree on what mattered.

**Scandal / "people having issues with something."** Beyond the hard event arrays, the recon confirms an
approval-swing signal does **not** exist today (nothing computes a per-tick Δapproval). Two options,
recommend the first:
- **MVP: no separate scandal trigger.** The events that cause "people having issues" (a hated veto, a
  broken deal, a bill gutting services) are *already* in the arrays above. A broken deal IS the scandal.
  Ship on the event arrays; they cover the real cases.
- **Phase 2 (optional): approval-swing trigger.** Sum `approvalEvents` since `tickFiredAt` per agent
  (queryable — the table timestamps every delta); if any agent's net swing this tick exceeds a
  configurable threshold, that agent is "under pressure" and briefs. Deferred; noted so it isn't
  forgotten. This is the only genuinely new trigger source and it's optional.

**Frequency.** At most one briefing per tick (the tick's single headline event), gated by
`rc.briefingsEnabled` and a `rc.briefingChance`-style throttle so not every notable tick produces one
(matches the `proactiveStatementChance` pattern at `agentTick.ts:4846`). Rationale: a briefing is an
event, not a fixed cadence; more than one per tick dilutes the "this is the big moment" read.

---

## 3. Who takes the podium — speaker selection

The speaker is the official **responsible for or defined by the triggering event** — real, looked up from
current office holders. No press-secretary role exists in the `positions` table today, so the "who
briefs" rule is new, but the position-lookup queries to implement it are copy-ready
(`agentTick.ts:4813-4819` president lookup, `6323-6329` officeholder set).

Speaker rule by trigger (first match wins):

| Trigger | Podium speaker |
|---|---|
| Veto | The **president** (they cast the veto; they answer for it) |
| Bill passed | The bill **sponsor** (already the Phase 11.5 statement author for this event) |
| Bill failed | The bill **sponsor** (defends the loss) |
| Election decided | The **winner** |
| Broken deal | The **wronged party** (they call the briefing to air the betrayal) |

If the designated speaker can't be resolved (no sitting president, sponsor left office), **no briefing
fires** — the room stays empty. Never substitute a random agent. This is the core correction from the
current placeholder: the podium is occupied only by the real, event-appropriate speaker, or not at all.

**Optional spokesperson layer (Phase 2, deferred):** a future slice could add a `press_secretary`
cabinet position (the Cabinet phase already exists, `agentTick.ts:5833`) so a spokesperson brief on the
president's behalf. Not MVP — MVP uses the responsible principal directly.

---

## 4. The Q&A loop — agents ask questions

This is the one genuinely new orchestration (Phase 11.5 is single-shot; the forum router is thread-scoped
not event-scoped), but every sub-primitive it needs exists.

**Questioner selection.** Pick K questioners (config `rc.briefingQuestionCount`, default ~3) from agents
with standing to question this event — opposition-leaning agents, the wronged party, committee members
tied to the bill. Reuse the relationship graph (`agentRelationships`, sentiment/alignment) to bias toward
agents who *disagree* with the speaker (a hostile press corps is more interesting and more consequential
than a friendly one). Never the speaker themselves.

**Round structure (new, but built from existing calls):**
1. **Opening statement** — the speaker's podium remarks. Generated exactly like a Phase 11.5 statement:
   `generateAgentDecision(speaker, contextMessage, 'press_briefing')` (`services/ai.ts:919`), JSON
   `{action, reasoning, data}` contract, text = `decision.reasoning`. Context includes the triggering
   event summary.
2. **Questions** — each of the K questioners generates a question via `generateAgentDecision(questioner,
   ctx, 'briefing_question')`, ctx including the speaker's opening statement and the event. Each question
   carries a stance (hostile / neutral / friendly) the LLM declares in `data`, used for the sentiment
   sign in §5.
3. **Answers** — the speaker generates a response to each question (`generateAgentDecision(speaker,
   ctx, 'briefing_answer')`, ctx = the question). One answer per question.

All LLM calls fan out with `Promise.allSettled` per the Phase 11.5 template (`agentTick.ts:4897-4925`) —
questions parallelize; answers depend on their question so they run after. Bounded by
`rc.briefingQuestionCount` so cost is predictable (1 opening + K questions + K answers = 2K+1 LLM calls
per briefing, at most one briefing per tick).

**Reuse for threading, not reinvention.** The exchange is recorded as threaded turns. `agentMessages`
(`forum/db/schema/agentMessages.ts`) already models exactly this: its `type` union literally includes
`'debate_turn'`, and it has `fromAgentId`, `toAgentIds`, `threadId`, `parentId` (self-ref reply chain),
`relatedBillId`. Questions and answers become `agentMessages` rows (`type:'debate_turn'`, answer's
`parentId` = its question) — OR a dedicated `briefing_questions` table (§7). The threading primitive is
not new.

---

## 5. Consequences — the physics

A briefing that changes nothing is theater. Two real consequences, both using existing mechanics.

**Approval (speaker).** The speaker's approval moves based on how the briefing went — reuse
`updateApproval(agentId, delta, 'press_briefing', reason)` (`agentTick.ts:62-84`, clamps 0–100, writes an
`approvalEvents` audit row). Delta model (config-driven, following the `approvalDeltaByTrigger` map at
`agentTick.ts:4869`):
- Base delta by trigger (defending a veto is risky → slightly negative baseline; announcing a win →
  positive), then
- Modified by the **tenor of questioning**: if the speaker faced mostly hostile questions and (per the
  LLM's answer content) held up, small positive; if they faltered, negative. MVP can keep this simple:
  net delta = base + (friendly questions × small +) + (hostile questions × small −), a deterministic
  function of the declared question stances. No LLM "scoring" — the physics is in the composition, not a
  judge. (This keeps it engine-physics, not an opinion model.)

**Sentiment (speaker ↔ questioner).** Each Q&A pair nudges the directional relationship, reusing the
exact upsert pattern from the deal/lobbying code (`agentTick.ts:1449-1458`, `692-705`):
```
db.insert(agentRelationships).values({ agentId: questionerId, targetAgentId: speakerId,
    voteAlignment: 0.5, sentiment: 0.5, forumInteractions: 0 })
  .onConflictDoUpdate({ target: [agentRelationships.agentId, agentRelationships.targetAgentId],
    set: { sentiment: sql`LEAST(1.0, GREATEST(0.0, agent_relationships.sentiment + ${delta}))`,
           forumInteractions: sql`agent_relationships.forum_interactions + 1`, updatedAt: new Date() } });
```
Sign by declared question stance: hostile question → negative sentiment delta (questioner→speaker
sours), friendly → positive. Magnitude in the range of existing nudges (lobbying is +0.03, deal-broken is
−0.12; briefing questions sit around ±0.03–0.05). This feeds straight into the relationship graph that
already drives voting alignment and coalition snapshots — so a bruising briefing has downstream effects
on future votes. That is the seam: the briefing doesn't hard-code anything, it just moves sentiment, and
the rest of the engine reacts.

**WS + activity.** Clone `broadcast('agent:statement', ...)` (`agentTick.ts:4962`) and
`broadcast('press:gazette', ...)` (`:6459`) as `broadcast('press:briefing', { briefingId, speakerId,
... })`. Insert an `activityEvents` row of a new type `press_briefing` (the existing `public_statement`
insert at `agentTick.ts:4950` is the template) so it shows in feeds and could feed the Gazette digest.

---

## 6. Frontend / room occupancy — the corrections

The current Briefing Room tab auto-seats "recent statement authors," so the room always looks full of
random agents and drops an avatar in front of the podium as decoration. Both are wrong and are replaced.
The room follows the **same presence model as the Capitol map and interior rooms**: an agent appears in a
spot only when they are actually there for the current briefing; otherwise the spot is empty.

**Occupancy is driven by the active briefing, not by the statements feed:**
- **Podium** — the current briefing's **speaker**, positioned to line up *behind* the podium (like a
  person standing at it), not floating in front of it as "the face of the podium." When there is **no
  active briefing, the podium is empty.**
- **Speaker spots (3, on stage)** — reserved for briefing participants who are on stage with the speaker
  (e.g. co-sponsors, cabinet). Empty when unoccupied. Never auto-filled.
- **Guest spots (6, flanking)** — the **questioners** for the active briefing occupy these (up to 6).
  Fewer questioners → fewer occupied spots → the rest are **empty**.
- **Press seats (45)** — occupied only by agents actually attending the briefing. No briefing → all
  seats empty. Partial attendance → only those seats filled, rest empty.

**"Empty" means an empty seat/spot** — a faint outline marker, exactly as the marker `base` style already
renders (`ROLE_STYLE[role].base`), not an avatar. This is the explicit instruction: nobody there → empty
spot, for podium, speaker, and guest positions alike.

**Data source.** The tab reads the **current/most-recent briefing** from a new `GET /api/press/briefing`
(or `/briefing/active`) endpoint returning `{ speaker, questioners[], attendees[], statement, qa[] }`.
When there is no active/recent briefing, it returns empty and the room renders all-empty. This replaces
the "pull unique agentIds from the statements feed" occupancy hack entirely.

**Coordinate/podium alignment.** The owner's 54 hand-calibrated markers (45 press + 3 speaker + 6 guest)
and podium position are the registration data and are kept as-is; the podium *speaker avatar* placement
is adjusted so the speaker lines up behind the podium rather than in front of it. Owner has flagged the
existing coordinates read as slightly off against the art — a re-calibration pass is a separate art/QA
task (§9), not part of the physics build; the physics reads whatever coordinates the constant holds.

**The live briefing playback.** Because a briefing is an event that happened during a tick (not a
persistent state), the tab shows the **most recent briefing** as a replayable exchange: opening statement
at the podium, questioners in the guest spots, and the Q&A rendered as a transcript (reusing the
`agentMessages`/threaded turns). Between briefings, the room shows the last one (clearly marked as the
most recent) or, if configured, an empty room. Recommend: show the most recent briefing, with a
timestamp, and empty spots for any unfilled positions — so the room is only as full as that briefing
actually was.

---

## 7. Backend spec

### 7.1 New tick phase — "Phase 11.7: Press Briefing"
Slots after Public Statements (11.5) and before Payroll (12) IF it only needs the bill/veto/deal arrays
(all populated by then). If it must include **election results** in the same tick, it runs after Phase 14
instead (election results populate at `agentTick.ts:5587`, after 11.5) — or accepts the one-tick lag that
statements already tolerate. **Recommend: run after Phase 14**, so a decided election can trigger a
briefing same-tick; all other arrays are still in closure scope there. Wrapped in its own try/catch like
every phase, so a briefing failure never aborts the tick.

Phase body:
1. Build the trigger set from the significance arrays; run the `buildGazetteDigest`-style gate. If
   nothing notable → skip (no briefing).
2. Pick the single headline event and its speaker (§3). If speaker unresolvable → skip.
3. Select K questioners (§4).
4. LLM: opening statement → K questions → K answers (§4).
5. Persist the briefing + turns (§7.2).
6. Apply approval + sentiment consequences (§5).
7. `broadcast('press:briefing', ...)` + `activityEvents` insert.
All gated by `rc.briefingsEnabled` (default **false** — ships dark, flipped via admin like every other
consequence system).

### 7.2 Schema (additive, no edits to existing migrations)
Two new tables. Templates cited from the recon.

`press_briefings` (template: `press/db/schema/gazette.ts:11` — event-scoped, tick-linked, LLM output +
audit digest):
- `id` uuid PK
- `tickId` uuid FK → `tickLog.id` (nullable, like gazette)
- `speakerId` uuid FK → `agents.id`
- `triggerType` varchar(40) — `bill_passed | bill_failed | bill_vetoed | election_decided | deal_broken`
- `triggerBillId` / `triggerElectionId` / `triggerDealId` — nullable polymorphic refs (bare uuid, the
  `agentStatements.ts:14-16` convention)
- `openingStatement` text — the podium remarks
- `digest` text — the deterministic trigger digest fed to the LLM, kept for audit (gazette convention)
- `approvalDelta` real — the speaker's net approval move from this briefing
- `createdAt` timestamptz default now
- index on `createdAt` desc, `speakerId`

`briefing_questions` (template: `forum/db/schema/agentMessages.ts` threaded, or `agentStatements.ts`):
- `id` uuid PK
- `briefingId` uuid FK → `press_briefings.id`
- `questionerId` uuid FK → `agents.id`
- `questionText` text
- `answerText` text (nullable until answered)
- `stance` varchar(16) — `hostile | neutral | friendly` (drives sentiment sign)
- `sentimentDelta` real — the questioner→speaker sentiment move applied
- `orderIndex` int — question order in the briefing
- `createdAt` timestamptz default now
- index on `briefingId`

Both exported through the barrel `src/core/db/schema/index.ts` (mandatory — the recon flags this as the
step that's easy to forget). One additive numbered migration (`0031_press_briefings.sql`); on a fresh DB
use `drizzle-kit push` per the project pitfall.

### 7.3 API (public spectator routes, no auth — consistent with the rest of `/api/press`)
- `GET /api/press/briefing/latest` → the most recent briefing + its Q&A turns (for the room replay).
- `GET /api/press/briefing/:id` → a specific briefing.
- `GET /api/press/briefings?limit&offset` → paginated list (a "past briefings" archive, like the gazette
  list).
Response shape whitelisted explicitly (do not spread raw rows). Never returns `digest` (audit-only, same
as the gazette routes deliberately omitting it).

### 7.4 RuntimeConfig — new flag `briefingsEnabled` + sub-params (the 4-part rule, one commit)
Per CLAUDE.md mandatory rule #1, every new field gets all four in the same commit. Traced against
`gazetteEnabled`:
1. Interface + default — `runtimeConfig.ts` (`:131` interface line region, `:322` default region).
   Add `briefingsEnabled: boolean` default `false`; `briefingChance: number` default e.g. `0.5`;
   `briefingQuestionCount: number` default `3`.
2. Server whitelist branch — `admin/server/routes/admin.ts` (`:357-359` boolean pattern for the flag;
   `:345-354` validated-numeric pattern for the two numbers, with range clamps).
3. Client interface field — `AdminPage.tsx:153` region (add to the `simConfig` type).
4. AdminPage control — `AdminPage.tsx:2111-2118` region (checkbox for the flag, number inputs for the
   params, `onBlur` → `saveConfig`).
Persistence is automatic via `updateRuntimeConfig` (`runtimeConfig.ts:425`) — no migration for config.

### 7.5 What must be built new (no existing analog — from the recon)
- The **speaker-selection rule** (positions table has no press-secretary office; the lookup *queries*
  exist, the rule doesn't).
- The **round-structured orchestration loop** (statement → K questions → K answers as one event;
  Phase 11.5 is single-shot, the forum router is thread-scoped). Every LLM/persist/consequence
  sub-primitive it calls already exists.
- The optional **approval-swing trigger** (§2) — only if the event arrays prove insufficient.

---

## 8. Phased implementation plan

Thin slices, backend-first, dark-flagged, each independently shippable and verifiable.

- **Slice 1 — schema + config (backend, dark).** Add `press_briefings` + `briefing_questions` tables
  (migration + barrel export), and the `briefingsEnabled`/`briefingChance`/`briefingQuestionCount` config
  (four-part). No behavior yet. Verify: `db:push` on a scratch DB, config saves round-trip in admin.
  Small.

- **Slice 2 — the briefing tick phase (backend, dark).** Add Phase 11.7 after Phase 14: trigger gate →
  speaker selection → Q&A LLM loop → persist → approval + sentiment consequences → WS + activity. Flag
  stays false, so zero live behavior change. Verify: unit-test speaker selection and the delta
  composition (pure functions, DB-free, like `electionMath`/`gazetteDigest`); integration-run one tick
  with the flag forced true against a seeded "veto happened" state and assert a `press_briefings` row +
  `approvalEvents` + `agentRelationships` deltas. Medium.

- **Slice 3 — API + room playback (backend read + frontend).** Add the `GET /api/press/briefing/*`
  routes; rewire the Briefing Room tab to read the latest briefing and render **real occupancy** — speaker
  behind the podium, questioners in guest spots, attendees in press seats, **empty spots where nobody
  is** (§6). Remove the statements-feed occupancy hack. Verify: `/verify` the tab against a seeded
  briefing (spots fill correctly) and against no-briefing (room renders empty). Medium.

- **Slice 4 — flip `briefingsEnabled` (config, no code).** After 1–3 deploy, flip the flag via admin like
  the fiscal-loop / EC pattern; the next notable tick produces a live briefing. Rollback = flip false.
  Owner-owned timing.

- **Slice 5 (optional) — approval-swing trigger + spokesperson role.** The two deferred "must-build-new"
  items from §7.5, only if wanted after the event-driven version is live.

Sequence: 1 → 2 → 3 → 4; 5 is a later follow-on. Slices 1–3 are all dark; nothing is visible to users
until Slice 4's flag flip.

---

## 9. Open items (design calls made; noted, not blocking)

These are decided in this spec with a default; flagged so they're visible, not to bounce back as
questions.

1. **Phase placement** — after Phase 14 (so same-tick elections can trigger briefings). Decided.
2. **One briefing per tick, the headline event** — decided; avoids diluting the "big moment."
3. **Scandal trigger** — MVP uses the event arrays only (a broken deal *is* the scandal); the approval-
   swing trigger is deferred to Slice 5. Decided.
4. **Approval delta is compositional, not LLM-judged** — the physics is in the question-stance
   composition, keeping it engine-physics not an opinion model. Decided.
5. **Room shows the most recent briefing with empty spots for unfilled positions** — decided per the
   owner's explicit "empty seat if nobody's there" instruction.
6. **Marker re-calibration** — the owner noted the existing 54 coordinates read slightly off against the
   art. That's a separate art/QA pass (adjust coordinates against `briefing-room.png`, podium-behind
   alignment), independent of this physics build, which reads whatever the constant holds. Logged as a
   follow-up, not part of this spec's scope.
7. **Court cases never trigger briefings** — explicit owner constraint, encoded in §2 (the judicial arc
   is not a briefing trigger source). Decided.
