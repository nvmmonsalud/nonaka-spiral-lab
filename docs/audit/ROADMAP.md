# Roadmap

**Provisional.** The product goal was not stated in the brief. This roadmap assumes: a free, public, bilingual teaching tool, with "done this quarter" meaning one real facilitated session run and recorded. If the goal is instead community growth (`GROWTH-PLAN.md`) or a commercial knowledge-transfer pilot (`research/japan-scale-product-architecture-report.md`), Milestones 3 and 4 change; Milestones 1 and 2 do not.

IDs refer to `AUDIT.md` (F-) and `BACKLOG.md` (B-).

## Now — fix before any feature

### Milestone 1 · Close the process gaps (half a day)

- **Scope:** enable private vulnerability reporting (F-05) and Dependabot alerts and security updates (F-08); one docs pass for the drift table (F-10); delete dead code (F-09). Tickets B-01, B-02, B-08, B-09.
- **Exit criteria:** the "Report a vulnerability" button is visible on the repo; the alerts API no longer returns "disabled"; `README.md`, `web/README.md` and `CONTRIBUTING.md` describe four routes and five checks; `ConfigControls` has one import path; CI green.
- **Dependencies:** repo admin access for the two settings.
- **Risks:** none worth naming. The dead-code removal touches a tested component, and the browser tests cover it.

### Milestone 2 · Make the numbers mean what the labels say (2–4 days)

- **Scope:** separate machine transfers from full cycles (F-02); stop level metrics saturating in the first minute (F-01); bump `ENGINE_VERSION`; re-tune the six presets so each shows the behaviour its description promises over a five-minute run; update `README.md:37` and the on-page rule text. Tickets B-04, B-05.
- **Exit criteria:** a unit test asserts that a machine transfer does not increment the cycle count; a preset test asserts that at 300 simulated seconds across three seeds the six presets do not share one mean level, and that `siloed` and `green-milk` rank below `notco`; old replay files are rejected with a message that names the engine version (F-11, B-10).
- **Dependencies:** a decision on what "level" should teach. This is a model-design choice, not a bug fix, and it should be written down in `results/theory-brief.md` terms before code changes.
- **Risks:** every existing share link and replay file produces different results afterwards. That is already the documented contract, but anyone who has circulated a link will see new behaviour. Re-tuning presets by feel can drift from the cases in `research/expansion-research.md`.

## Next

### Milestone 3 · Run one real session (2–3 weeks elapsed, about 3 days of work)

- **Scope:** recruit one facilitator and a small group; run the guided workshop and the manual capture form with synthetic or sanitized material; fill in `docs/pilot/discovery-and-results.md`; get a fluent Japanese review of the simulator and workshop copy. Product work is limited to what the session needs: guided notes exported together with seed and levers, a leave warning on the workshop form (F-07, B-07), language carried in share links and kept across reloads (F-04, B-06).
- **Exit criteria:** one completed results record with real participants and denominators; a list of what the facilitator could not do without help; Japanese copy signed off by a named fluent reviewer; a go, change or stop decision for the workshop written into `docs/milestones.md`.
- **Dependencies:** Milestone 2, since a session run on saturating metrics teaches the wrong lesson. A facilitator and participants, which no amount of engineering supplies.
- **Risks:** this is the milestone most likely to slip, because it depends on other people's calendars. The session may show the manual workshop form is not wanted; treat that as a result.

### Milestone 4 · Know who uses it and let them find it (2–3 days)

- **Scope:** decide and implement a measurement policy (F-03, B-03); share and search metadata (F-13, B-11); source links on the research page (F-06, B-12); a scheduled production check (F-15, B-13).
- **Exit criteria:** a week of page-view data exists, or a written decision not to collect any; the workshop page's privacy statement is still literally true and its browser tests still pass; every figure on `/research` links to a source; a failing production header check opens an issue.
- **Dependencies:** the measurement decision is the owner's, not an engineering call. Milestone 1 for the docs pass.
- **Risks:** adding analytics carelessly breaks the "no network upload" promise that the workshop page, the CSP comment and three browser tests all assert. If analytics is added, exclude `/workshop` or change the copy and tests in the same PR.

## Later

### Milestone 5 · Private workspace or AI drafting — only on evidence

- **Scope:** whatever Milestone 3 shows is repeatedly needed. This is `docs/milestones.md` M4 and M5.
- **Exit criteria to start:** a sponsor commitment and repeat-use evidence from Milestone 3; a written data classification, hosting region and budget.
- **Dependencies:** Milestone 3 outcome. A new security review from scratch (see the last section of `SECURITY.md`).
- **Risks:** this is where the stack in the audit brief (Supabase, Claude API) would arrive. It turns a zero-liability static site into a system holding other organizations' knowledge. Do not start it to have something to build.

## What to cut or leave alone

- **`PLAN.md` and `GROWTH-PLAN.md` as live plans.** Thirty-four unchecked boxes, several for shipped work. Archive them or mark them historical like `docs/milestones.md` already is.
- **Dark mode (issue 12) and more presets (issue 15).** Fine as community contributions. Neither moves the goal, and new presets tuned against the current engine will need re-tuning after Milestone 2.
- **The star and contributor targets in `GROWTH-PLAN.md`.** Four and a half months in, the repo has 0 stars and 0 forks. Outreach before Milestones 2 and 4 would send people to a tool whose headline number flatlines and whose traffic cannot be measured.
- **Accounts, a simulation API, plugins, vector search.** `research/product-review-2026-11-02.md` already deferred these. Nothing found here changes that.
- **CSP nonce work.** The cost is losing prerendering; the benefit is nil while there is no injection sink.
