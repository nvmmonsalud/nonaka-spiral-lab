# Reliable simulator and knowledge-transfer workshop

> **Historical snapshot:** This document records the 2026-11-02 work and checkout. Its implementation status, architecture, dependencies, checks, and instructions may no longer describe the current branch. Consult current source and verification before relying on them; this document is not a current execution plan.

The user approved the direction and milestones in `research/product-review-2026-11-02.md` and requested Terra agents/subagents, with the main agent orchestrating and reviewing. This document records implementation decisions within that approval, not a new commercial commitment.

## Intended result

Keep the free educational simulator and make it credible, reproducible and usable in a facilitated session. Add a local manual workflow to capture an expert's conditional decision, record review, and document practice and follow-up. Prepare an honest manual experiment; do not invent participants, demand, results or a passing commercial gate.

## Constraints and decisions

- Preserve the existing Next.js/React app, palette tokens, pure engine, Vitest suite, preset IDs and strict configuration codec. Counts remain integers 0–12 and the other six parameters remain 0–1. Existing configuration URLs/JSON remain valid.
- Run code in the existing isolated feature worktree. Assign disjoint file ownership to a simulator lead and its engine subagent; then a workshop worker; independent reviewers follow each deliverable. Use GPT-6.1-Terra for all workers. Do not commit, push, merge, deploy or contact participants in this task.
- Use the installed Next.js documentation before Next-specific edits. Add Playwright for meaningful Chromium browser regressions; reuse Vitest. Browser tests use a local loopback server and synthetic fixtures.
- The simulator is illustrative: no real AI, no measured business performance, no validated assessment. Show this near its controls. Explain cycle/transfer/score separately.
- Feedback may repair corruption only when humans > 0. Corruption may move through intermediate stages (existing test contract), but cannot gain level/score at a completed cycle until repaired. Transfers already reject corruption. Explain this rule; it is an educational policy, not a claim that software ensures truth.
- A pure whole-run module owns seeded random state, normalized movement, fixed model ticks, events and counters. Canvas dimensions and render speed never enter model rules. Same configuration, seed, engine version and number of ticks produce identical state. Bound stepping requests and validate seed/parameters. Rendering reads model state without consuming model randomness. Event timestamps derive only from model tick/time, never wall-clock time; equality tests include events.
- A preset, import or parameter/seed change starts a fresh run. State clearly that changing a parameter starts again; continuing interventions can be a later feature. Reset repeats the current seed/configuration. Keep a frozen drawing when paused and redraw on resize/reset. Respect reduced motion before automatically advancing; allow explicit start and stepping.
- All controls have accessible names, keyboard interaction and visible focus. Canvas has a text equivalent describing current synthetic state. Export run metadata (engine version, seed, configuration, tick and summary) separately from existing configuration export; label configuration sharing as settings only.
- Workshop supports English and Japanese labels/instructions with an explicit language selector. Translation remains pending fluent/native review before claiming external-session readiness. A guided prediction → experiment → debrief connects the simulator and manual case workflow.
- Workshop artifacts contain version, task, conditions, cues, alternatives, actions, rationale, exceptions, escalation, sources, reviewer, reviewDate, status, prediction, observation, reflection, practiceResult, followUpDate and followUpNotes. All content fields are strings; status is draft/reviewed and practiceResult is not-recorded/needs-practice/completed. Reviewed requires nonblank task, actions, rationale, escalation, sources, reviewer and reviewDate. Date fields are empty or valid YYYY-MM-DD calendar dates; reviewDate is required when reviewed. Marking reviewed records attribution, not authenticated or operational approval. Editing reviewed source/case content returns it to draft.
- Artifacts are plain text, versioned, strictly validated, capped at 100,000 characters, and imported atomically. Invalid/missing/unknown data preserves the existing draft. JSON export/import round trips all fields. No uploads to a service or HTML rendering.
- No persistence by default, including on reload. Explicit save opts into localStorage, after a clear shared-browser privacy explanation. Clear removes local data and the visible draft. Handle denied storage/read/download failures visibly; never claim successful saving when it failed. Cancel stale file reads if the user edits, clears, changes example or selects another file.
- Use synthetic/sanitized examples and no real customer data. Provide an example decision case, not a safety certification. Track practice and follow-up as manual observations, separate from review and from the simulator score.

## Milestones and completion evidence

M0: reconcile plan status; preserve existing tests; fix pause, names, import precedence and model semantics; local tests/typecheck/lint/build pass.

M1: reproducible whole-run model, seed/version/step controls, distinct counters, fresh runs and metadata export; deterministic unit and browser behavior demonstrated.

M2: linked, accessible guided workshop, local bilingual reviewed case and practice workflow, facilitator guide; browser checks for narrow screens, invalid imports, persistence and clearing. External Japanese readiness remains pending fluent copy review.

M3: discovery script, baseline/result templates, matched-task protocol and synthetic rehearsal. Record only checks actually performed. Real transfer effectiveness and sponsor commitment require real participants and cannot be completed by synthetic data.

M4/M5: private workspace and AI remain conditional. Document entry gates rather than building infrastructure or pretending the pilot has passed.
