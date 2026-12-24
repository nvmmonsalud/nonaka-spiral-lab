# Codebase audit — 2026-11-02

> **Historical snapshot:** This document records the 2026-11-02 work and checkout. Its implementation status, architecture, dependencies, checks, and instructions may no longer describe the current branch. Consult current source and verification before relying on them; this document is not a current execution plan.

Scope: read-only review of the current application, simulation engine, configuration codecs, tests and CI. Findings are source-verified; browser behavior was not exercised. Severity reflects impact on the current illustrative public app, not a private production system.

## Confirmed findings

### P1 — Pause clears the simulation canvas

`web/src/components/SpiralSimulator.tsx:136` and `:148`–`:152`, `:254`–`:262`: the drawing effect depends on `running`. Clicking Pause cleans up the running effect, then invokes the new effect's `resize()`, which assigns `canvas.width` and `canvas.height` and thus clears the canvas. Because `running` is false, no frame is requested to redraw it. The paused state is blank until Resume. Reset, population changes, and window resize while paused also cannot redraw or refresh level counts (`:244`–`:249`). Separate drawing from simulation advancement and redraw on pause, resize and state changes. No DOM/browser test covers this.

### P1 — Human review is simulated even with no humans, and corrupted knowledge can score

`web/src/lib/spiral-engine.ts:169`–`:179`: after a successful ordinary conversion, feedback repairs any corrupted particle based solely on `feedbackRate`, even when `p.humans === 0`; it emits “a human judgment corrected” despite no human participants. When feedback is zero, a corrupted particle in I still advances to S, earns a cycle and increases score and level. The refusal at `:147`–`:156` applies only when the random machine-transfer branch is taken, so it does not enforce its own claim that corrupted agent knowledge requires human review before propagation. Reproduce deterministically with a corrupted I particle, `feedbackRate: 0`, `machineTransfer: 0`, and successful RNG: `levelUp` executes while corruption remains. With `humans: 0`, `feedbackRate: 1`, a successful conversion clears corruption and emits the human-judgment event. This conflicts with the simulator explanation (`web/src/app/simulator/page.tsx:40`–`:45`) and risks teaching a false safety mechanism. Clarify and enforce the intended review/propagation model. Existing `spiral-engine.test.ts:131` covers transfer refusal only, and `:155` checks corruption persists but not whether it is scored or propagated.

### P1 — All eight simulator sliders lack accessible names

`web/src/components/SpiralSimulator.tsx:353`–`:391`: each `label` is a sibling of its range input without `htmlFor`/matching `id`, and the inputs have no `aria-label`. A screen reader encounters unnamed sliders and cannot reliably identify which parameter it changes. Associate each label programmatically and test accessible names and keyboard interaction. The canvas at `:312` has no accessible description or equivalent state beyond numeric counts, and there are no browser accessibility tests.

### P2 — “Cycles” include transfers that never complete a SECI cycle

`web/src/lib/spiral-engine.ts:146`–`:165`: a successful machine transfer calls `levelUp`, which increments `out.cycles` (`:94`–`:97`) without changing quadrant. `SpiralSimulator.tsx:125`–`:130` adds it to the displayed “Cycles” counter (`:323`), although the page describes a cycle as Socialization → Externalization → Combination → Internalization (`web/src/app/simulator/page.tsx:11`–`:14`). With one agent and high machine transfer, this count can rise before it leaves S. Distinguish transfer count from full SECI cycles or label the metric as including transfers. The engine test explicitly asserts transfer increments cycles (`web/tests/spiral-engine.test.ts:121`–`:127`), but no UI test checks the meaning presented to users.

### P2 — Preset changes retain the previous run's particles and metrics

`web/src/components/SpiralSimulator.tsx:76`–`:90`, `:104`–`:115`: loading a preset adjusts population by retaining existing particles including their levels and corruption; it does not reset score, failure count, or cycles. A user who runs one preset and then chooses another sees prior outcomes attributed visually to the selected preset, which undermines comparing scenarios. The same applies to imported and shared configurations. Make run continuity explicit or start a fresh run on whole-configuration changes; distinguish cumulative metrics if continuity is intended. Existing tests do not cover the component.

### P2 — Pending file import can overwrite a later user selection

`web/src/components/ConfigControls.tsx:37`–`:39`, `:69`–`:80`: the sequence guard only changes for another file selection or unmount, not when the user changes a slider, chooses a preset, or resets while `file.text()` is pending. An older asynchronous import can then apply over the newer choice. `web/src/lib/import-flow.ts:43` confirms only the file ticket is checked before applying. Reproduction needs a deferred file read followed by choosing a preset; resolve the read and observe its values replace the preset. Invalidate pending imports on competing configuration actions or make the operation's precedence explicit. Current import-flow tests cover competing file reads, not parent controls.

### P2 — Explanatory status and score lack clear limitations at the point of use

`web/src/app/simulator/page.tsx:11`–`:15`, `:38`–`:46`, `web/src/components/SpiralSimulator.tsx:317`–`:328`: the page calls this a simulation, but presents “Spiral score”, “Cycles” and “Failures” without explaining that these are arbitrary model outputs, not measurements of actual AI, business performance or validated organizational outcomes. The engine uses hand-selected weights and random draws (`web/src/lib/spiral-engine.ts:89`–`:91`, `:101`–`:107`); there is no measurement or AI call. The project’s proposed plan also recognizes this distinction, but is not an approved implementation specification (`docs/superpowers/plans/2026-10-30-knowledge-transfer-product.md`, Global Constraints). Add a concise visible explanation of model limitations and metric semantics near the simulator.

### P2 — Render cadence affects simulation behavior

`web/src/components/SpiralSimulator.tsx:157`–`:159`, `:203`–`:213`: random target jitter is resampled every frame and arrival is sampled once per frame; `dt` is capped at 0.05 seconds, discarding elapsed time at less than 20 frames/s. A slow device or backgrounded tab therefore accumulates less simulated time per wall-clock time and has different opportunities to arrive than a fast display; viewport dimensions also affect the 12-pixel arrival test. This makes scenario comparisons sensitive to display and browser conditions. Separate fixed-step simulation time and seeded random state from rendering, and define comparisons in simulation time. Current pure-engine tests do not exercise the RAF/canvas coupling.

## Further risk / hypotheses

- `ConfigControls.tsx:50`–`:61`: a slow clipboard promise can produce stale success/error feedback after later configuration changes. This is a possible async UX race; frequency and user impact have not been measured.
- `src/app/research/page.tsx:55`–`:61`, `:150`–`:157` states quantitative and general claims without inline sources or uncertainty. Independent research is needed to establish whether each claim is supported and contextualized; citation availability alone does not prove or disprove the claims.
- The app autoplays animated canvas on mount (`SpiralSimulator.tsx:47`, `:254`) with no `prefers-reduced-motion` handling. Check actual accessibility impact with users and browser tooling; provide a reduced-motion mode.

## Architecture and security boundary

Next.js static routes render a client-only React/canvas simulator. `spiral-engine.ts` handles stochastic particle transitions; `sim-config.ts` bounds and validates URL/JSON configuration; `import-flow.ts` sequences asynchronous file reads; `ConfigControls.tsx` exposes share/import/export. Presets are local JSON. No server-side data store, authentication, model calls, or secret-bearing API route was found in the reviewed app. This limits server-side attack surface, but does not constitute a complete security assessment. Imports reject oversized files and malformed/unknown data; React renders messages as text. CI runs lint, typecheck, unit tests and build on PRs and main; production deployment and branch protection were not independently verified.

## Validation and limits

- Reviewed repo guidance in `CLAUDE.md`, `web/AGENTS.md`, `web/CLAUDE.md`, application source, unit test coverage and CI definition.
- Node `v22.22.3`. `web/node_modules` is absent. `npm test` failed with `vitest: command not found`; `npm run typecheck` failed on missing Next, React and Vitest modules. These are environment failures, not evidence that source checks fail with installed dependencies. No dependencies were installed, no browser tests were run, and no production code was modified.
- Tests use Vitest's node environment (`web/vitest.config.ts`); there is no DOM or end-to-end test harness. Important untested paths include actual pause/resume, canvas redraw, accessible names, component state, preset comparisons, configuration import versus other user actions, responsive rendering and reduced motion.
- Findings above follow directly from source paths and specified execution conditions; no claim is made that they were reproduced in a browser. No exploitable security vulnerability was confirmed in this review.

Additional independent validation from the coordinating review: Node 24 native TypeScript import reproduced a corrupted I particle advancing to S at level 2 with score 20 while still corrupted, and a zero-human configuration producing a human-judgment repair. The former is a mismatch with the transfer branch's stated review policy, not proof of an independently approved requirement that all corrupted knowledge must be blocked; the existing zero-feedback test intentionally preserves corruption.

Planning discrepancy: the unapproved future plan's Task 2 proposes head-count bounds 1–20, while the existing configuration contract allows 0–12 (`web/src/lib/sim-config.ts:17`–`:19`). Resolve that mismatch before implementing the plan; it is not a defect in the current codec.
