# Historical milestones (2026-11-02)

> **Historical snapshot:** This document records the 2026-11-02 work and checkout. Its implementation status, architecture, dependencies, checks, and instructions may no longer describe the current branch. Consult current source and verification before relying on them; this document is not a current execution plan.

Status as recorded for the November 2 snapshot, not current main. The associated [implementation plan](superpowers/plans/2026-11-02-reliable-workshop.md) is historical. The public educational tool remains free. Commercial work is conditional on evidence and separate authorization.

| Milestone | Status and evidence boundary |
| --- | --- |
| M0 reliability | Engineering checks cover existing behavior, accessible controls, corruption policy and configuration handling. See local engineering verification below for the checks performed. |
| M1 reproducibility | Seeded fixed-tick runs and metadata export are implemented and tested locally. Simulator counters are illustrative, not measured organizational outcomes. |
| M2 workshop | Local bilingual workflow and facilitator kit implemented. Real facilitator/learner usability and fluent Japanese review remain unverified; Japanese wording is provisional. |
| M3 manual experiment | Discovery, matched-task templates and automated synthetic rehearsal prepared. No real participants recruited, transfer experiment conducted, or sponsor commitment obtained. |
| M4 private workspace | Conditional on repeat-workflow evidence and sponsor commitment, plus approved data classification, hosting/region/budget, identity/roles, tenant isolation, deletion/restore and operational ownership. |
| M5 optional AI | Conditional on M4 and approved inputs, provider/data flow and bounded spend; evaluate against manual work on total effort, unsupported claims and unassisted outcomes, with human approval and abstention. |

No backend, provider or deployment is selected by these milestones. See the [facilitator guide](pilot/manual-pilot-guide.md) and [discovery and results kit](pilot/discovery-and-results.md). The [product review](../research/product-review-2026-11-02.md) records the direction and external gates.

## Local engineering verification, 2026-11-02

From `web/`: `npm test` passed 152 tests in 7 files; `npx playwright test --reporter=line` passed all 15 Chromium tests, including a synthetic home → simulator → workshop round trip and both simulator download-failure paths; `npm run lint`, `npm run typecheck` and `npm run build` exited successfully. The build prerendered all four routes. The browser journey checked keyboard controls, 390px overflow, review and practice import/export, and no external HTTP(S) requests. These local checks are engineering evidence, not a hosted release check or evidence of human transfer. Test duration is automated execution time, not participant labor.

The November 2 coordinating reviewer reported rerunning the full checks in that snapshot after the final export and layout fixes. Independent Terra review and scoped re-review found no remaining material issues in this implementation. Existing Vitest configuration-loader and Next smooth-scroll advisories remain; neither caused a failed check.
