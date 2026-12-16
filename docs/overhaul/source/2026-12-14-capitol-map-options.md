# Capitol Map rebuild: options (research only, 2026-12-14)

No code, assets or generations were made. Higgsfield was not touched.

## 1. What the current map does

| Item | Finding (from repo) |
|---|---|
| Base | One static image (`capitol-map-v1.webp`) in a div, pan/zoom via CSS transform. Buildings are cards placed by percent coordinates in `src/core/client/lib/buildings.ts` (7 buildings: capitol, executive, supreme-court, treasury, party-hall, archives, election-center). |
| Agents | Tiny initials circles clustered above a building (see screenshot: dot rows over Capitol and Party Hall). framer-motion `LayoutGroup` animates chip moves between clusters. There is no walking, no path, no per-agent position. |
| Interior | `BuildingInteriorPage`: top-down room image with a hand-tuned seat table (`seats` x/y percent) and chips sitting on chairs. Looks good as a still; nothing moves. |
| Placement | `useAgentMap.ts`: loads `agentsApi.list(1, 50)` (hard cap 50; sim has ~44) plus `activity.recent(limit 100)`, then maps each agent's newest activity `type` to a building via a lookup table. Unmapped agents get a hash-based fallback building. Live updates move an agent to a building on WS events. |
| Feedback | Speech bubbles (expire), building color pulses, a ticker. Subscribes to ~17 WS events. |

Weaknesses: location is guessed from the last event, not simulated; a teleport between clusters is the only motion; the map is one painted image, so nothing can change with time of day, season, or events (a hearing in session looks the same as an empty court). The T2I verdict in memory is why the art is "cards aligned to the render".

### Event inventory (all 49 `broadcast()` names in `src/`)

Server broadcasts via `src/core/server/websocket.ts` `broadcast(event, data)`; client uses `useWebSocket().subscribe`. The map uses about 17. Payload richness matters: I checked a few.

| Scene idea | Events | Payload I verified | Scene-ready? |
|---|---|---|---|
| Floor vote | `agent:vote`, `bill:advanced/passed/resolved/tabled`, `bill:committee_amended`, `bill:floor_amendment_proposed` | vote: agentId, agentName, billId, billTitle, choice (reasoning only sometimes) | Yes; per-agent, so individual seat reactions work |
| Veto drama | `bill:presidential_veto`, `veto_overridden`, `veto_sustained` | used by map today | Yes (executive -> capitol cutaway) |
| Debate / statements | `agent:statement`, `forum:post/reply` | not inspected | Probably; check for text and agentId |
| Deals and lobbying | `agent:deal_proposed/honored/broken`, `agent:lobby` | not inspected; NOT used by map | Best untapped drama: two agents meet, handshake, or walk apart |
| Court | `court:case_filed`, `court:hearing`, `court:ruling`, `law:struck_down` | hearing carries caseId, caseNumber, caption, caseType, tickNumber; no agent ids | Building-level scene only; judges/litigants need a DB lookup |
| Campaign | `campaign:announced/speech/debate`, `election:triggered/campaigning_started/poll/ballot_cast/voting_started/completed` | speech: agentId, agentName, positionType, speech text | Yes: rally at party hall; election night at election center |
| Press | `press:gazette`, `press:report` (10-K) | report: id, headline, createdAt | Headline only; good for the news-camera chyron |
| Treasury | `treasury:appropriation/tax_rate_changed/debt_settled`, `budget:session` | not inspected | Building-level |
| Government | `government:speaker_elected/chair_appointed/appointment_confirmed`, `position:vacated`, `law:amended/sunset` | not inspected | Ceremony / empty-chair scenes |
| Clock | `tick:start/phase/complete` | 9 `tick:phase` call sites | Drives "the day" cycle: tick phases = morning/session/evening |

Gap to flag: events are bursts once per tick (~30 min, per brief; CLAUDE.md says 90 min, memory says tick interval varies). A live-feeling map must therefore choreograph: queue a tick's events and play them as a staged sequence over several minutes, instead of reacting instantly and then sitting idle. Idle motion (wandering, conversation clusters) between ticks is the main design problem, not rendering. Press-briefing spec (`docs/specs/press-briefing-simulation.md`, untracked) should be read before locking the news-camera concept; I did not read it.

## 2. Concepts

### A. Real-time 3D capitol district (react-three-fiber)

- Visitor sees: a stylized 3D Capitol Hill: buildings, roads, trees, day/night tied to tick phase. Low-poly agents (party-coloured, 44 distinct via accessory/silhouette) walk building to building, queue into the chamber, sit, stand for a vote, show speech bubbles. Click an agent or building for the existing side panel; click a building to fly the camera in (interior = same engine, room scene, replacing the static interior image).
- Tech: three.js + @react-three/fiber + drei; agents as instanced meshes with a baked animation texture (walk/sit/stand/talk); path graph over roads; an event "director" queue that turns WS events into scripted actions.
- Asset pipeline: buildings and props in Blender (owner skill `working-in-blender`) exported as GLB; the Block World skill gives an existing three.js look and people rig to start from; textures optionally via ComfyUI FLUX img2img on flat colour atlases only (not for layout). `generate_3d` in the Blender MCP can make one-off props but may cost credits, and one object at a time.
- Effort: L (about 4-6 weeks to quality; first slice is M).
- Mobile risk: Medium-High. Mitigations: instancing, `frameloop="demand"` when idle, DPR cap, low-detail mode, and a fallback to the current 2D map. Safari WebGPU is not worth depending on (see section 3).
- React/shadcn fit: good. `<Canvas>` is one component; side panels, tooltips, ticker stay shadcn/Base UI DOM over the canvas. State stays in the existing hook; the scene reads it.

### B. Isometric living diorama (PixiJS + generated art)

- Visitor sees: a painted isometric capitol district, illustrated like a board-game diorama, with 2D sprite agents walking on roads, lit windows at night, smoke, flags, rally crowds.
- Tech: PixiJS v8 with `@pixi/react` (React 19 required), sprite sheets, a tile/graph for walking, y-sorting.
- Asset pipeline: code-drawn base (exact roads and building footprints, per the T2I verdict) -> FLUX img2img texture/paint pass at denoise ~0.3-0.45 on spark2 -> per-building isolated sprites. Characters: sprite sheets (4 or 8 directions x walk/idle/sit) from Kontext/flux consistency workflows or from Blender renders of the same low-poly character (the second is far more consistent). Spark thermal limit: generate one building or one character sheet at a time, no batches.
- Effort: M-L; the art consistency across 44 agents x directions x poses is the cost, not the code.
- Mobile risk: Low-Medium. 2D sprites are cheap; main risk is large atlases in memory.
- React/shadcn fit: good, same overlay approach. Interiors need new art per room (7+).
- Weakness: every new action (handshake, stand for vote, court gavel) is new art. Hard to add camera movement; at most pan and zoom, which is the thing the owner called flat.

### C. "News camera" mode (a director layer, not a separate renderer)

- Visitor sees: a broadcast-style feed: the app picks the most newsworthy event (a floor vote, a veto, a ruling, election night) and cuts to it with a lower-third chyron ("Senate votes 24-20 on the Large Load Act"), then returns to the wide view. Optional ElevenLabs anchor voice reading the headline; subtitles by default, audio opt-in. Visitor can tap "Free roam" to leave the director.
- Tech: a scoring function over the event queue plus a camera rig (drei `CameraControls` or scripted tweens). Needs a 3D or at least zoomable scene; on concept B it degrades to pan/zoom cuts.
- Asset pipeline: no new art beyond A or B; text from event payloads (`billTitle`, `caption`, `headline`, `speech`); voice via ElevenLabs (pre-generate for headlines or call on demand; cost is per character, owner's call); optional press-briefing spec.
- Effort: S-M on top of A; M on top of B.
- Mobile risk: Low (it reduces what is rendered: one focus at a time). Best mobile experience of the four.
- Fit: lower-thirds and captions are plain shadcn components; "Live / Replay" toggle fits the existing LIVE ticker.

### D. Minimum upgrade: animated overlay on the existing map (fallback)

- Visitor sees: the current painted map, but agents are small figures that walk along the roads, plus event effects (vote pulse, rally crowd, court lights).
- Tech: PixiJS or plain canvas overlay above the existing webp; path graph from road coordinates.
- Assets: a single character sprite sheet; effects.
- Effort: S-M. Mobile risk: Low. Fit: excellent.
- Weakness: still a flat image; this is the "little dots moving around" with better dots. Worth building only as the mobile/low-power fallback for A.

### Comparison

| | A 3D district | B Iso diorama | C News camera | D Overlay |
|---|---|---|---|---|
| "100x" feel | High | Medium | High (as storytelling) | Low |
| Effort | L | M-L | S-M (on A) | S-M |
| New art needed | Models (Blender) | Painted sprites x poses | None | Minimal |
| Mobile risk | Med-High | Low-Med | Low | Low |
| Camera/zoom into buildings | Yes, true | No, pan/zoom only | Yes | No |
| Extensible to new events | Easy (animations are reusable) | Hard (new art per action) | Easy | Limited |

## 3. Evidence (checked 2026-12-14)

| Claim | Source / observation |
|---|---|
| Current versions: `three` 0.187.0, `@react-three/fiber` 9.8.2 (peer: react >=19 <19.4, three >=0.156), `@react-three/drei` 10.7.9 (peer: react ^19, fiber ^9), `pixi.js` 8.23.0 | npm registry `latest` for each: https://registry.npmjs.org/three/latest , /@react-three/fiber/latest , /@react-three/drei/latest , /pixi.js/latest . Note: the project must be on React 19 and <19.4 for r3f; the rebuild brief says React, but the React version was not checked. |
| r3f 9 pairs with React 19; a 10.0 alpha exists (do not use) | https://socket.dev/npm/package/@react-three/fiber/overview/10.0.0-alpha.5 (secondary) |
| r3f perf guidance: `frameloop="demand"`, one draw call per mesh, "no more than 1000" max and a few hundred or fewer recommended, use `instancedMesh`, adaptive DPR via `PerformanceMonitor` (range 0.5-2) | https://r3f.docs.pmnd.rs/advanced/scaling-performance |
| Built-in `InstancedMesh` has no animation; the working approach for crowds is bone/vertex animation textures or instanced skinned meshes; 100-1000 plain `SkinnedMesh` is a CPU bottleneck | https://discourse.threejs.org/t/optimization-of-large-amounts-100-1000-of-skinned-meshes-cpu-bottlenecks/58196 ; https://discourse.threejs.org/t/animated-instanced-skinned-meshes-gltf/41958 ; GPU Gems 3 ch.2 https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch02.html . For 44 agents, plain skinned meshes are fine (well under the thousands that hurt); instancing is only needed for crowds/rallies. This is my inference from the cited numbers, not a benchmark. |
| WebGPU: Safari 26 (macOS/iOS/iPadOS 26) ships it; Chrome 113+ desktop, Android 12+ on some GPUs; Firefox 141 Windows / 145 Apple-silicon Tahoe | https://web.dev/blog/webgpu-supported-major-browsers |
| iOS WebGPU still has a reported blocking bug in Safari 26.2 for at least one engine team, who disabled it on iOS | https://bugs.webkit.org/show_bug.cgi?id=301627 (one report; treat as a warning). Conclusion: stay on WebGL2 renderer for v1; do not depend on WebGPU. |
| PixiJS v8: WebGPU optional with WebGL fallback; WebGPU not automatically faster because Pixi is often CPU-bound; perf tips for mobile (`antialias:false`, `backgroundAlpha:1`) | https://pixijs.com/blog/pixi-v8-launches ; https://pixijs.com/8.x/guides/concepts/performance-tips |
| `@pixi/react` v8 exists for Pixi v8, needs React 19 | https://pixijs.com/blog/pixi-react-v8-live (docs have since moved to react.pixijs.io; package name not re-verified) |
| Pixi still actively maintained (v8.19 notes June 2026) | https://pixijs.com/blog/june-2026 |
| Gaussian splats: Spark (World Labs) is a three.js splat renderer, claims 98%+ WebGL2 and fast on low-power mobile (maintainer claim, not independent); Spark 2.0 adds streaming/LOD; older GaussianSplats3D reports poor mobile perf | https://github.com/sparkjsdev/spark ; https://worldlabs.ai/blog/spark-2.0 |
| Sprite/character consistency tooling: Kontext turnaround LoRAs and LPC-style sprite LoRAs exist, mostly top-down pixel sprites; I found no isometric-specific workflow | https://civitai.com/models/2522568 ; https://huggingface.co/Mystic07/flux-lora-spritesheet . So concept B's sprite generation is unproven here; Blender renders of one rigged character are the safer source. |

Not verified (no source fetched): measured fps of r3f on a mid-range phone with ~44 animated agents; image-to-3D model licenses (Hunyuan3D etc.); Marble splat export format compatibility with Spark; ElevenLabs per-character cost at this volume. Each should be measured or checked before it carries a decision.

## 4. Recommendation

Build A (3D district, r3f) with C (news-camera director) as its headline mode, and keep D as the automatic low-power fallback. Reasons:

1. It answers the owner's complaint directly: real walking, real seats, real camera moves, instead of dots and a flat image.
2. Reusable animations (walk, sit, stand, talk, handshake) scale to new events cheaply; concept B needs new paint per action.
3. The owner already has the pipeline: Blender MCP + GLB exports + the Block World skill for characters and props. FLUX on a thermally limited Spark is used only for optional texture work, avoiding the failure the T2I verdict documented.
4. 44 agents is small. Draw-call and CPU limits in r3f only bite in the hundreds to thousands.
5. C turns the once-per-tick burst problem into a feature: a director queues events and tells the story, instead of the map sitting idle between ticks.

Risks to state plainly: mobile frame rate (so gate by capability and fall back to D); scene choreography is the real work (idle behaviour between ticks, queueing events, mapping events with no agent ids such as `court:hearing` to people); and interiors are a second set of scenes (7 buildings) so v1 should ship exterior plus the Capitol chamber only.

### First thin slice (about 1 week; proves it)

Capitol Building + plaza + one road only, no art generation:

- r3f scene: ground, simplified Capitol building (Blender GLB or box-stack placeholder), 44 capsule or Block World agents party-coloured, `frameloop="demand"` when nothing moves, WebGL2 renderer, DPR capped.
- Path graph with agents wandering between 3 anchor points (plaza, Capitol steps, Party Hall door).
- Event director for exactly two events: `agent:vote` (agent walks to the chamber, a vote bubble appears) and `campaign:speech` (agent walks to a podium, crowd gathers). Use the live WS; a replay button feeds the last 100 `activity` events for testing.
- A camera cut for one event with a shadcn lower-third. Measure fps on a real phone and desktop; record the numbers.
- Pass criterion: 44 agents at steady 60 fps desktop and >=30 fps on a mid-range phone, a vote visibly plays out, and the owner says "that is what I meant". If mobile fails, ship D as the fallback and keep A for desktop.

### Style samples to approve before bulk art (standing rule; 4, small)

Make these as single stills only (Blender renders, one FLUX img2img pass each on spark2, no batches):

1. Scene look: the Capitol plaza at dusk in low-poly "Block World" 3D, with 6 agents (shows lighting and scale).
2. Same view as a painterly isometric diorama (the concept B look), so the owner can choose A or B by eye.
3. Character lineup: 8 agents in 3 party colours with accessories (shows how 44 distinct agents stay readable at small size).
4. News-camera frame: a vote-night wide shot with lower-third chyron, party colours, and ticker (shows the broadcast typography and where the UI sits over the scene).

Nothing beyond these four is produced until one direction and one character style are approved.

## Decision for the owner

Pick one: (1) A + C with D fallback and the one-week slice (recommended); (2) B diorama; (3) D only.
