# Skills audit for the AgoraBench website overhaul

Date: 2026-12-14. Read-only audit. Nothing was installed, edited, deleted or committed.
Intended home: `/Volumes/DevDrive-M4Pro/Projects/AgoraBench/docs/overhaul/2026-12-14-skills-audit.md`. The write there was blocked by the on-main guard hook, so this copy is in the scratchpad.

Evidence tags: **(read)** = I opened the file. **(ran)** = I ran the command. **(inferred)** = my conclusion, not directly observed.

Target stack: React rebuilt on shadcn/ui with Base UI, Tailwind, Better Auth replacing Clerk, backend unchanged.
Current repo (read, `package.json`): React 18.3, Tailwind 3.4.17, `@clerk/clerk-react` + `@clerk/express`, Vite 6, Vitest. No Playwright, no axe, no chart library (only `d3-geo`). `tests/` holds unit tests only. The project has no `.claude/skills/` and its `.claude/commands/` is empty; its only project asset is `.claude/agents/agora-dev-god.md`.

---

## 0. Where skills live on this Mac

| Location | What is there | Evidence |
|---|---|---|
| `~/.claude/skills/` | 16 user skills (some symlinks into `~/.agents/skills/`) plus 2 loose `.md` files that are not skills | (read) |
| `~/.claude/skills/synced/` | 21 Anthropic-synced skills (docx, pdf, pptx, xlsx, canvas-design, ...) | (read) |
| `~/.claude/commands/` | 6 slash commands: handoff, healthcheck, mail, memory-audit, network-audit, vaultunseal. Commands, not skills, though CLAUDE.md calls them skills | (read) |
| `~/.claude/plugins/` | 14 installed, 9 enabled | (read) settings.json |
| `~/.claude/plugins/synced/` | Account uploads: `deploying-safely`, `bobspark-apis-ref`, Engineering plugin, `cowork-plugin-management` | (read) manifest.json |
| Claude app `rpm/` folder | `block-world-builds` (`plugin-authoring` not located on disk) | (ran) find |
| `.trash/` under skills and plugins | 3 and 6 trashed items, incl. two old `deploying-safely` copies | (read) |
| Project `.claude/skills/` | Does not exist | (ran) |

---

## 1. Inventory

State: **fine**, **stale** (names a gone host/path/tool), **overlapping**, **broken** (would fail or contradicts CLAUDE.md). Large plugin families are grouped to one row each (deviation from one row per skill, to stay short).

### 1a. User skills in `~/.claude/skills/`

| Name | What it does | State | Why |
|---|---|---|---|
| visual-brief | Spec/plan/report as a dark boxed table page | fine | Matches CLAUDE.md section 5; edited 2026-12-01 (read) |
| working-in-blender | Blender MCP/bpy procedure, exports, render-and-look | fine | Has evals and scripts (read) |
| five-axis-audit | Five-axis architecture audit | fine | Light overlap with engineering:architecture and `security-review` (inferred) |
| graphify | Knowledge graph of a codebase | misfires | Description says "any question about a codebase"; CLAUDE.md says trigger on `/graphify` only. See R1 |
| grill-me | Interviews you on a plan, one question at a time | overlapping | Overlaps superpowers:brainstorming; clashes with CLAUDE.md section 2 (ask only on a YES) (inferred) |
| code-generate-persona | Loads anti-bloat generate prompt | fine | Target file exists (ran ls) |
| code-review-persona | Loads cleanup-review prompt | overlapping | Six review options exist (1e) |
| find-skills | Registry discovery/install | fine | Symlink (read) |
| ez-unifi | UniFi management | fine | Unrelated to overhaul |
| teaching-mode | Explain-as-you-go | fine | Unrelated |
| app-dev | Phased app checklist | **broken** | POSTs to `10.0.0.172:3001` and uses Gitea `10.0.0.223:3000`; both listed decommissioned 2026-05-11 in `commands/memory-audit.md` lines 35-36 (read) |
| web-dev | Phased website checklist (HTML/CSS/JS phases) | **broken** | Same dead dashboard and Gitea; steers to plain HTML/CSS/JS, contradicting a React + shadcn rebuild; its triggers ("build a website", "set up a frontend project") fit this overhaul (read) |
| ai-train | LoRA/fine-tune guide | **broken** | MCP names `dgx1-ssh`/`dgx2-ssh` (current: `bspark1-ssh`/`bspark2-ssh`), `ssh mini2` (old alias per memory-audit), dead dashboard, Gitea |
| aws-bedrock | Bedrock fine-tune guide | **broken** | Dead dashboard URL on every step |
| aws-deploy | AWS deployment guide | **broken** | Dead dashboard and Gitea; AgoraBench is not on AWS (CLAUDE.md section 10) |
| home-auto | Home Assistant/ESPHome guide | **broken** | Says HA and Frigate run on "Windows PC 10.0.0.10"; section 10: 10.0.0.10 is the Linux desktop, HA is on ha-laptop (offline on purpose), Frigate decommissioned |
| aws-cdk-development, aws-serverless, aws-solution-architect, ecs | AWS references | fine / unused | Symlinks. `aws-serverless` is `risk: unknown`, description cut mid-word. Irrelevant here |
| mercury.md | Mercury bank API notes | not a skill | No frontmatter, never triggers. Finance operations: leave that way unless intended |
| update-dashboard.md | NemoClaw dashboard updater | not a skill, stale | No frontmatter; points at `dgx-openclaw`; OpenClaw is gone from the Linux host |

### 1b. Slash commands CLAUDE.md calls "skills"

| Name | What it does | State | Why |
|---|---|---|---|
| /handoff | Briefs `handoff-writer` agent to write `docs/handoffs/<project>/...md` | fine | Only one handoff variant exists (ran find) |
| /healthcheck | Parallel host sweep | stale | Labels bobclaw "nicolasmac" (section 10 says never). Bobclaw block checks cloudflared and smbd only, not the `com.agentmesh.agorabench-*` LaunchDaemons although bobclaw is AgoraBench production since 2026-10-19. All 8 SSH MCP servers failed to connect this session (system notice) |
| /memory-audit | Finds stale memory entries | **broken for this project** | Hardcodes `~/.claude/projects/-Users-myro-pro/memory` (lines 7, 62); CLAUDE.md section 4 says never hardcode. From AgoraBench it audits the wrong folder |
| /mail | Draft, confirm, send Outlook email | stale | Signs off "— Andy" (lines 21, 69); owner is Nic. Script paths exist (ran ls) |
| /network-audit | Pi-hole + UniFi audit | fine | Needs `pi3-ssh` MCP, down this session |
| /vaultunseal | 3-of-5 unseal | fine | Verified note dated 2026-09-14; uses "nicolasmac" as a label only |

### 1c. Plugins

| Plugin (enabled?) | Skills | State | Notes |
|---|---|---|---|
| frontend-design 1.1.1 (on) | frontend-design | fine, wrong default | Pushes "distinctive, non-default" design; fights a shadcn kit. R4 |
| superpowers 7.0.2 (on) | 15 (brainstorming, writing-plans, executing-plans, subagent-driven-development, TDD, systematic-debugging, verification-before-completion, code-review pair, finishing-branch, worktrees, parallel-agents, writing-skills, diagnosing, using-superpowers) | overlapping | `brainstorming`/`using-superpowers` demand skill use or questions before acting; CLAUDE.md says act first, ask only on a YES (inferred) |
| vercel 0.56.0 (on) | 40 | overlapping, mostly off-target | AgoraBench is Express + Cloudflare tunnel, not Vercel. Useful: `react-best-practices`; `auth` mentions Better Auth but is Next.js-oriented (per its description) |
| feature-dev 1.0.1 (on) | feature-dev + 3 agents | fine | Overlaps `Plan`/`coder` agents |
| playwright (on) | none (MCP only) | fine, bloated | 13 cached versions (ran ls); no visual-regression guidance |
| security-guidance 2.0.25 (on) | hooks | fine | 12 MB, largest cache entry |
| pyright/lua/rust/swift LSP (on) | none | fine | Irrelevant to React/TS (inferred); no TypeScript LSP enabled |
| plugin-dev, stripe, supabase, voice-vocab (off) | 7, 10, 2, 0 | fine | Disabled |

### 1d. Synced and account plugins

| Name | What it does | State | Notes |
|---|---|---|---|
| deploying-safely | Pre-deploy gate: scope, visual regression vs live, Nic's yes, live check | fine, see R2 | Reads repo `## Deploy`. AgoraBench's section (line 110, titled "Deployment") still describes the old Linux-box deploy, not bobclaw (read; memory `local-deployment.md`). The gate expects e2e and visual regression; repo has unit tests only |
| bobspark-apis-ref | BobSpark API reference | fine | Unrelated |
| Engineering plugin (10) | architecture, code-review, debug, deploy-checklist, documentation, incident-response, standup, system-design, tech-debt, testing-strategy | overlapping | Duplicates code-review, debug, deploy-checklist; its MCP servers need sign-in (system notice) |
| cowork-plugin-management (2) | Plugin creator/customizer | fine | Unrelated |
| Anthropic synced (21) | docx, pdf, pptx, xlsx, canvas-design, theme-factory, brand-guidelines, web-artifacts-builder, deep-research, ... | fine | `brand-guidelines` is Anthropic's brand, not AgoraBench's |
| block-world-builds | three.js Block World | fine | Unrelated |
| dataviz, plugin-authoring, run, init, security-review, code-review, simplify, loop, schedule | Harness-provided | fine | Not on disk under `~/.claude`; source unknown (inferred built-in) |

### 1e. Overlap clusters

| Job | Competing options | Suggested pick |
|---|---|---|
| Code review | built-in `code-review`, `engineering:code-review`, `code-review-persona`, `superpowers:requesting-code-review`, agents `reviewer`, `feature-dev:code-reviewer` | Built-in `code-review` + `code-review-persona` |
| Debugging | `superpowers:systematic-debugging`, `engineering:debug`, agent `debugger`, `vercel:verification` | `systematic-debugging` |
| Frontend design | `frontend-design`, `web-dev`, `canvas-design`, `theme-factory`, `web-artifacts-builder`, `vercel:react-best-practices` | Add a shadcn skill, demote `web-dev` |
| Pre-deploy gates | `deploying-safely`, `engineering:deploy-checklist`, `vercel:verification`, `superpowers:verification-before-completion` | `deploying-safely` as gate |
| Planning/spec | `superpowers:brainstorming`, `grill-me`, `engineering:architecture`, `five-axis-audit`, plan mode | Plan mode (CLAUDE.md section 2) |
| Handoff | `/handoff` + `handoff-writer` | No duplicates |

---

## 2. Gaps for the overhaul

Searches via `npx skills find` (ran). Install counts from that output; repo dates and licences from `gh api` (ran). Nothing installed.

| Job | Covered today? | Best candidate | Verdict |
|---|---|---|---|
| shadcn/ui + Base UI components | No skill. A `Shadcn_UI` MCP tool set exists this session | `shadcn-ui/ui@shadcn`, `shadcn-ui/ui@migrate-radix-to-base` | Install |
| Tailwind v4 tokens/theming | No. Repo is on Tailwind 3.4, so v3 to v4 is part of the job | `secondsky/claude-skills@tailwind-v4-shadcn` | Optional; the official shadcn skill covers semantic tokens and presets (inferred) |
| Better Auth migration | Partly: `vercel:auth` (Next.js-oriented) | `better-auth/skills` best-practices + create-auth | Install; no Clerk-migration skill worth trusting |
| Page rebuild + visual regression | No. Playwright enabled, no skill; repo has no visual tests | None credible (top hits have 2 to 33 installs) | Write a project skill (R6) |
| Accessibility | No | `addyosmani/web-quality-skills@accessibility` (81.2K installs) | Install |
| Charts / data-viz | Yes: harness `dataviz` skill | `andy-spike/skills@recharts` (1.2K) | `dataviz` is enough |
| UI art and icon generation with style calibration | No procedure, though ComfyUI, Higgsfield, Blender MCP exist. Memory `feedback-art-style-calibration.md` requires 3-4 approved samples before bulk | Nothing credible (hits are logo/brand marketing) | Write in-house skill (R7) |

### Candidate details (read online)

| Candidate | Repo | Covers | Maintained? | Red flags |
|---|---|---|---|---|
| shadcn (official) | `shadcn-ui/ui`, `skills/shadcn` | Compose/style rules, semantic colors, `FieldGroup` forms, `render` vs `asChild` by `base` field (Base UI vs Radix), presets, registries, CLI, MCP | Yes: pushed 2026-12-10, 130.6K stars, MIT | Loading it runs `npx shadcn@latest info --json` (dynamic context line) and allows `npx shadcn@latest *`; the project's own CLI but a package fetch on load. `user-invocable: false` |
| migrate-radix-to-base | same repo | Radix to `@base-ui/react` mapping tables; one commit per component | Same | Needs clean tree, installs `@base-ui/react`. Only relevant if the starting kit is Radix (inferred) |
| better-auth-best-practices, create-auth | `better-auth/skills` (vendor) | Server/client config, DB adapters (Drizzle/Postgres coverage improved July), sessions, plugins, version-aware docs | Moderate: pushed 2026-10-19, 235 stars | No scripts or install hooks (grepped curl/wget/eval, read). No Clerk migration path or Express-specific guidance (inferred) |
| accessibility | `addyosmani/web-quality-skills` | WCAG 2.2 audit workflow, Lighthouse-led, keyboard checks | Reasonable: pushed 2026-08-24, 3.3K stars, MIT | None seen. Assumes Chrome DevTools MCP (not installed); Playwright MCP is (inferred) |
| tailwind-v4-shadcn | `secondsky/claude-skills` | Tailwind v4 + shadcn + Vite, `@theme inline`, dark mode, v3 to v4 | Active: pushed 2026-12-14, 260 stars, MIT | Only `templates/utils.ts` and `vite.config.ts`, no shell scripts (ran tree) |

Registry hygiene (ran): results hosted on `*.surge.sh` (for example `shadcn-tokens-ui.surge.sh`, `playwright-e2e-pro.surge.sh`) imitate vendors. One serves a one-line page titled "52 Verified Agent Skills". Do not install anything from `*.surge.sh`.

---

## 3. Refinements

| ID | File | Problem | Change |
|---|---|---|---|
| R1 | `~/.claude/skills/graphify/SKILL.md` line 3 | Description fires on any codebase question; 32 KB; installs from PyPI at run time | Narrow to "only on /graphify, or when `graphify-out/` exists and the question is architecture" |
| R2 | deploying-safely SKILL + AgoraBench `CLAUDE.md` line 110 | Deploy profile describes Linux box; production moved to bobclaw 2026-10-19 | Done in S0a: the CLAUDE.md `## Deploy` section now describes production on bobclaw (repo, branch, build/test commands, health URL, key pages), deployed by `scripts/deploy-bobclaw.sh` |
| R3 | `~/.claude/skills/web-dev/SKILL.md` | Vanilla HTML/CSS/JS plus dead dashboard/Gitea; triggers on "build a website" | Remove dead calls, or add "Not for React/shadcn projects" to the description |
| R4 | frontend-design plugin SKILL (cache) | "Avoid defaults" opposes a shadcn rebuild; plugin cache edits get overwritten | Do not edit; add an AgoraBench CLAUDE.md rule that the overhaul uses shadcn tokens and direction comes from `docs/overhaul/` |
| R5 | `~/.claude/commands/memory-audit.md` lines 7, 62 | Hardcoded memory path | Derive from the session's auto-memory dir |
| R6 | New project skill | Playwright enabled, no screenshot/baseline procedure | `overhaul-visual-check`: desktop/mobile screenshots compared with `docs/overhaul/screens/` (already holds `*-desktop.png`, ran ls) |
| R7 | New user skill | No UI art/icon procedure | Encode `feedback-art-style-calibration.md`: samples first, then bulk, then art-director review (CLAUDE.md section 3) |
| R8 | `~/.claude/skills/{app-dev,ai-train,aws-bedrock,aws-deploy,home-auto}/SKILL.md` | Dead dashboard, Gitea, old MCP names, wrong HA host | Archive them (5 of 16 user skills) or fix against section 10; archiving is cheaper (inferred) |
| R9 | `~/.claude/commands/healthcheck.md` | Calls bobclaw `nicolasmac`; no AgoraBench check | Rename label; add `launchctl print system/com.agentmesh.agorabench-app` and a health-endpoint curl |
| R10 | `~/.claude/commands/mail.md` lines 21, 69 | Sign-off "— Andy" | Use the owner's real sign-off or none |
| R11 | `~/.claude/skills/.trash/`, `~/.claude/plugins/.trash/` | Trashed SKILL.md copies remain; loader behavior untested | Empty when convenient (inferred risk: duplicate triggers) |
| R12 | `.claude/agents/agora-dev-god.md` | Calls AgoraBench a "parody website where Molt AIs..."; dated Jul 1 | Update framing to the current simulation before it leads overhaul work (inferred stale) |

---

## 4. Recommendation: top 5 actions

| # | Action | Why |
|---|---|---|
| 1 | Install `shadcn-ui/ui@shadcn` (plus `migrate-radix-to-base` only if the base kit is Radix); use the `Shadcn_UI` MCP alongside | Biggest gap, strongest source, carries the Base UI `render` rules |
| 2 | Install `better-auth/skills` best-practices and create-auth; spec the Clerk removal separately | Auth is the riskiest swap; backend is Express so `vercel:auth` will mislead |
| 3 | Fix R2 (bobclaw Deploy section) and add the screenshot skill (R6) | `deploying-safely` has no target and nothing to run without them |
| 4 | Install `addyosmani/web-quality-skills@accessibility`; keep `dataviz` for charts; add the Tailwind v4 skill only if the shadcn one falls short | Accessibility is a clear gap; the rest is partly covered |
| 5 | Clean up: archive 5 dead user skills (R8), narrow graphify (R1), demote web-dev (R3), fix memory-audit (R5) | Stops stale or overlapping skills claiming the overhaul |

Not recommended: any `*.surge.sh` skill, Playwright visual-regression skills under 40 installs.

Decision for you: approve installs 1, 2 and 4 (five skills, all from official or vendor repos)?

---

## 5. Not checked

- Whether the loader scans `.trash/` (R11).
- Whether `dataviz`, `plugin-authoring`, `block-world-builds` match their descriptions; not on disk under `~/.claude`.
- Full bodies of the Vercel (40), superpowers (15) and Engineering (10) skills; only frontmatter plus auth, frontend-design and react-best-practices headers.
- shadcn `rules/*.md` and Better Auth `commands/`; only main SKILL.md files read.
