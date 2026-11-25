# Reliable Workshop Implementation Plan

> **Historical snapshot:** This document records the 2026-11-02 work and checkout. Its implementation status, architecture, dependencies, checks, and instructions may no longer describe the current branch. Consult current source and verification before relying on them; this document is not a current execution plan.

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development. Steps use checkbox syntax for tracking. The user has requested execution with GPT-6.1-Terra agents and subagents; continue within the approved direction without another plan-approval checkpoint.

**Goal:** Deliver a credible reproducible teaching simulator and a local reviewed-case/practice workshop, with an honest manual experiment kit.

**Architecture:** Extend `spiral-engine.ts` with a pure seeded whole-run orchestrator, then connect a render-only canvas to it. Build an independent local workshop domain module and client form. Keep external infrastructure and AI conditional.

**Tech Stack:** Existing pinned Next.js 16.4.3, React 19.3.1, TypeScript 5.9.3, Vitest 5.0.5; add compatible pinned Playwright and Chromium browser checks.

**Spec:** `docs/superpowers/specs/2026-11-02-reliable-workshop-design.md`; approved direction `research/product-review-2026-11-02.md`.

## Global Constraints

- All npm commands in `web/`; read `web/AGENTS.md`, `CLAUDE.md` and installed Next documentation. Preserve existing research and unrelated edits.
- Counts remain 0–12; other levers 0–1. Reuse config validation and existing tests. No backend, actual model calls, customer data, outreach, commits or deployment.
- All workers use GPT-6.1-Terra. Main agent orchestrates/reviews. Simulator lead delegates pure engine work to one nested Terra subagent with disjoint ownership; root reviews completed deliverables independently.
- Use regression tests before changes, then targeted tests and typecheck/lint/build. Add browser tests for real UI behavior rather than arithmetic smoke tests. Do not run multiple builds against the same `.next` directory concurrently.
- Preserve existing visual tokens and responsive structure; native labeled controls, visible focus and reduced motion. Japanese wording is provisional until fluent review.

## Review Focus

1. Pause/reset/resize leave a visible, accurate frozen drawing and counts (Task 1).
2. Same seed/configuration/model ticks reproduce outcomes independently of frame rate or viewport (Task 1).
3. Stale import completions cannot override later explicit actions; malformed data never replaces a draft (Tasks 1–2).
4. Reload does not persist workshop information unless explicitly saved; clear and unavailable storage behave honestly (Task 2).
5. Editing a reviewed case invalidates its review; practice and follow-up are observations rather than proof of skill or operational approval (Tasks 2–3).

### Task 1: Reproducible and accessible simulator

**Files:** modify `web/src/lib/spiral-engine.ts`, `web/src/components/SpiralSimulator.tsx`, `web/src/components/ConfigControls.tsx`, `web/src/app/simulator/page.tsx`; create `web/src/lib/simulation-run.ts` and tests; add `web/playwright.config.ts`, browser tests under `web/tests/e2e/`; modify `web/package.json`, lockfile and only needed CSS/CI browser check configuration.

**Interfaces:** Engine child owns only `spiral-engine.ts`, `simulation-run.ts` and their tests. Export `ENGINE_VERSION`, `TICKS_PER_SECOND`, `createRun(params: SimParams, seed: number): SimulationRun`, `stepRun(run: SimulationRun, steps: number): SimulationRun`. Run has params, seed, rngState, tick, particles in normalized coordinates, cycles, transfers, score, failures and bounded timestamped events. Lead consumes this contract and owns all UI/harness work. Child announces final contract before lead integration.

- [x] Write and run regressions for zero-human repair, corrupt end-of-cycle scoring, deterministic runs, chunked stepping, input immutability, invalid input and empty populations; retain existing cases for intermediate corruption and transfer refusal.
- [x] Add a seeded fixed-tick run around the existing engine. Distinguish full cycles and transfers in the run summary; document legacy outcome interpretation without silently changing existing configuration format.
- [x] Add compatible Playwright to existing tooling. Browser regressions: named controls; pause freezes visible canvas and tick; resize/reset redraw; reduced motion does not auto-advance; seed reset repeats; preset/import/slider changes freshen counters; old delayed import cannot overwrite newer intent; model limits stay visible.
- [x] Connect canvas to whole-run state; add seed/version, explicit step, text summary and metadata export. Whole-configuration edits start fresh. Rendering consumes no model RNG. Fixed-step accumulator must not advance the model when paused and must cap work per frame.
- [x] Run all unit tests and targeted browser checks, typecheck, lint and build. Write report with actual results, model policy changes and any remaining limits. Independent review precedes Task 2 integration.

### Task 2: Guided local knowledge-transfer workshop

**Files:** create `web/src/lib/workshop/draft.ts`, `web/src/components/WorkshopDraft.tsx`, `web/src/app/workshop/page.tsx`, focused workshop CSS, `web/tests/workshop-draft.test.ts`, `web/tests/e2e/workshop.spec.ts`.

**Interfaces:** `WorkshopDraft` uses exact fields/enums from the spec; export `createDraft(): WorkshopDraft`, `parseDraft(input: string): WorkshopDraft`, `serializeDraft(draft: WorkshopDraft): string`. Parsing throws a user-safe validation error. Route `/workshop` is local and statically renderable. Browser suite from Task 1 is reused, not reconfigured.

- [x] Add failing tests for round trip, version/type/status/size/unknown-key rejection, review requirements and invalid import preserving input.
- [x] Implement pure validation and plain-text serialization, initial empty form and a clearly synthetic example. Include guidance for conditions, cues, alternatives, exceptions and sources. Add prediction/observation/reflection and practice/follow-up fields.
- [x] Add English/Japanese labels and selector, explicit review action and status invalidation on case edits. No claim of authenticated approval or certified ability.
- [x] Add optional local save and clear with shared-device explanation and visible error states; no default persistence. Imports validate before replace; later edits/clear/example selection cancel pending imports. Exports round trip all fields.
- [x] Browser checks: all controls named; review requirements; editing resets status; rejected/stale imports preserve draft; reload forgets unsaved content; saved reload restores it; clear removes storage; denied storage reports error; narrow layout works; both languages show limits. Run unit/browser tests, typecheck/lint/build and report. Independent review follows.

### Task 3: Connected workshop, reconciled milestones and experiment kit

**Files:** modify `README.md`, `PLAN.md`, `GROWTH-PLAN.md`, relevant old plan status headers, home/simulator/research navigation as needed, `CLAUDE.md`; create `docs/pilot/manual-pilot-guide.md`, `docs/pilot/discovery-and-results.md`, `docs/milestones.md` and `web/tests/e2e/journey.spec.ts`.

**Interfaces:** uses working `/simulator` and `/workshop`; links new current plan as canonical. Preserve original historical plan text with a clear status note rather than pretending past acceptance checks ran.

- [x] Write a journey test: home → simulator → workshop; synthetic draft → review → practice notes → export → clear → import. Assert no external application/model requests and accessible navigation/main landmarks.
- [x] Link the workflow and tighten unsupported public copy where it implies validated performance; explain educational model and manual practice outcomes separately.
- [x] Reconcile already-delivered features and current/proposed milestones. Document checks actually run, Japanese review pending, external pilot not run, and M4/M5 entry gates. Update architecture documentation to match actual source.
- [x] Write facilitator instructions, recent-failed-handover discovery questions, baseline matched-task protocol, reviewer/novice rubric, immediate/delayed assessment templates, full labor-time accounting, stop criteria and continuation signals. Include synthetic example/rehearsal; never fabricate human evidence.
- [x] Run full unit/browser/typecheck/lint/build checks, capture one narrow and desktop UI view where feasible, independently review integrated diff and fix material findings. Report M0/M1 engineering evidence, M2 release caveats, M3 kit readiness and actual unmet external gates.

## Execution record, 2026-11-02

All three implementation tasks were completed and independently reviewed in the existing feature worktree. The coordinating reviewer ran 152 unit tests, all 15 Chromium tests, typecheck, lint and a production build after the final fixes; all passed, and home/research/simulator/workshop remained static. See [current milestone evidence](../../milestones.md). Checkboxes record the local engineering work above, not real participant outcomes, fluent Japanese review, hosted deployment, or the conditional M4/M5 projects. Changes remain uncommitted.
