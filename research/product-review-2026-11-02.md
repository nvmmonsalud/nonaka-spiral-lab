# Knowledge Spiral Lab: code, plans and product direction

> **Historical snapshot:** This document records the 2026-11-02 work and checkout. Its implementation status, architecture, dependencies, checks, and instructions may no longer describe the current branch. Consult current source and verification before relying on them; this document is not a current execution plan.

Review date: 2026-11-02. Checkout: `75cf355`. This is a research and review deliverable, not an approved implementation specification. Production code, dependencies and hosting were not changed.

## Decision

The repository has several plans, but no reliable consolidated delivery status. The current product is an educational simulator and research site. A Japanese knowledge-transfer workflow is proposed, not implemented or customer-validated. Improve the simulator's credibility and workshop usefulness first; test the workflow manually before committing to a private SaaS platform.

Two strategies coexist: `GROWTH-PLAN.md:202` explicitly describes a non-monetized portfolio/community project; the October 29 research memo and October 30 implementation plan propose testing a manufacturing knowledge-transfer product. Neither source establishes approval of a commercial pivot. Preserve the educational product while testing demand for the second direction separately.

## Is there a milestone or implementation plan?

| Document | Purpose | What current files establish |
|---|---|---|
| `PLAN.md` | Original research phases 0–4 and paper deliverables | Status boxes are all unchecked, but theory brief, capability matrix, cases and paper exist in `results/`. Standalone `agentic-frontier.md` and `synthesis.md` were not found; related content may be incorporated into the paper. This is not a current software execution plan. |
| `GROWTH-PLAN.md` | Community strategy, month-based roadmap and contribution targets | Contains milestones in the broad roadmap sense, but its unchecked sharing/export items are already implemented. Its star/contributor numbers are historical planning assumptions, not verified current metrics. |
| `docs/superpowers/plans/2026-10-11-spiral-lab-engine-hardening.md` | Detailed engine extraction, correctness and test tasks | Substantial delivery is visible: pure engine, Vitest tests, preset guards and CI test step. Unchecked boxes do not mean these features are absent. Completion of every historical acceptance check was not established. |
| `docs/superpowers/plans/2026-10-11-share-urls-and-json-export.md` | Detailed configuration codec and sharing/import/export tasks | Current `sim-config.ts`, `ConfigControls.tsx`, import sequencing and tests establish substantial implementation. Browser acceptance receipts were not verified. |
| `docs/superpowers/plans/2026-10-30-knowledge-transfer-product.md` | Project A workshop/manual pilot; later B private workspace and C optional AI | Most useful future direction, explicitly marked a proposal. Workshop route, persistence, bilingual UI and private/AI services are absent. Needs reconciliation before execution. |
| `research/japan-scale-product-architecture-report.md` | Japan use cases, proposed architecture and pilot | Research input, not a validated market study or approved spec. Existing conclusions should be strengthened with discovery rather than treated as requirements. |

GitHub-hosted milestones/project boards were not verified: web fetches of their public URLs failed. Their absence from this report does not establish that no hosted milestone exists.

### Correct the October 30 plan before implementing it

1. **Reuse the existing test harness.** Task A1 assumes `npm test` does not exist, but Vitest and five unit-test files already exist. Add meaningful browser tests; remove the arithmetic smoke test and the instruction to expect a missing test script.
2. **Extend the existing engine deliberately.** `spiral-engine.ts` already contains extracted rules and injectable RNG. Deterministic whole-run orchestration remains missing because arrival, random motion and timing remain in the component. Avoid leaving two competing engines or incompatible domain types.
3. **Preserve the configuration contract.** Task A2 proposes population limits 1–20; the codec, sliders and presets currently use 0–12. A changed bound needs an explicit compatibility decision and migration, not an accidental refactor.
4. **Refresh dependency and environment facts.** Plan versions are Next 16.3.0 / React 19.2.8; the checkout pins 16.4.3 / 19.3.1, and CI uses Node 24. Compatibility must be checked against the actual lockfile.
5. **Record delivered, proposed and blocked states separately.** Link each delivered item to code, tests and any acceptance receipt. Do not infer completion from a file's presence or infer absence from an unchecked box.

## Code review: issues that matter to users

Full findings, references, reasoning and limits are in [the code audit](codebase-audit-2026-11-02.md).

| Priority | Finding | Product consequence |
|---|---|---|
| P1 | Pause reruns canvas initialization, clears its bitmap, and requests no frame | Users cannot inspect a frozen simulation during a workshop. |
| P1 | All eight range controls lack associated accessible names | Screen-reader users cannot identify the controls reliably. |
| P1 | A zero-human run can emit a human-judgment repair | The mechanism teaches something the configured population cannot do. Corrupted normal cycles also score, despite stricter review language in the transfer branch; intended policy needs clarification. |
| P2 | Preset selection retains particles, levels, corruption and counters | A selected scenario inherits the previous run's outcomes, making informal comparisons misleading. |
| P2 | Frame rate, viewport and unseeded randomness affect runs | Shared parameters do not reproduce a result. Rendering and model behavior remain coupled. |
| P2 | Transfer increments the displayed cycle counter without a full SECI traversal | The metric's label and explanation overstate what happened. |
| P2 | A pending import can overwrite a later preset or slider selection | A delayed operation can replace newer user intent. |
| P2 | Scores and model assumptions have insufficient explanation at use | Illustrative mechanics can be mistaken for measured organizational performance. |

Architecture is appropriately small for the current product: three Next.js routes; a client canvas shell; pure transition, configuration and import-flow modules; local presets; no application backend, identity layer or live AI. Existing strict configuration validation and node unit tests are useful foundations. The main missing seam is between rendering and whole-run simulation orchestration, not a missing microservice architecture.

## What the external evidence changes

Tool-assisted output and durable skill must be evaluated separately. The final published customer-support field study reports 5,172 agents and an average 15% productivity increase, with heterogeneous effects and evidence consistent with learning during outages. These are outcomes in one firm's support setting, not a forecast for this product or Japanese manufacturing. Prefer this final paper over quoting the earlier working paper's different sample and estimates. [Brynjolfsson, Li and Raymond, QJE, February 2025](https://academic.oup.com/qje/article/140/2/889/7990658).

A field experiment with nearly 1,000 high-school mathematics students found that unrestricted AI help improved assisted practice but worsened subsequent unassisted performance; a tutor designed with learning safeguards largely mitigated that harm. This supports testing practice design and unassisted performance, while transfer from school mathematics to workplace skill remains an untested assumption. [Bastani et al., PNAS, June 2025, abstract](https://pubmed.ncbi.nlm.nih.gov/40560616/).

**Product inference:** if the product claims to transfer knowledge, its success artifact should be an expert-approved instruction paired with observed practice and an unassisted check. A generated document, chat answer or growing simulation score is insufficient evidence of transfer. Keep the public simulator as an explanatory tool and measure actual outcomes separately.

### Competitive implications

[Teachme Biz](https://biz.teachme.jp/functions/ai/) describes AI support for manual creation, editing, translation and updates; [tebiki](https://www.tebiki.jp/feature/ai) describes AI-assisted video-manual editing. These first-party claims establish that Japanese AI-assisted documentation is an existing category, not independent proof of vendor outcomes. The proposed product needs a sharper reason to exist than generating a Japanese manual. Video-first competitors also have an advantage for visible physical technique; text capture should target conditional decisions, diagnostic cues and exceptions where that format can help.

The testable differentiation is a bounded sequence: capture an expert's decision in context → verify its sources and exceptions → have a novice choose and explain → give approved feedback → check a new case later → revise the artifact. Competitors may support parts of this already. Compare against the customer's existing tools and ordinary OJT, and consider exporting reviewed cases into those tools instead of replacing their document repositories. The simulator remains a teaching entry point, not proof that this workflow works.

## Proposed milestones and exit evidence

These are sequencing recommendations, not schedule promises or customer-approved thresholds. One engineer can own the early slices; add specialist review where actual data/security needs justify it.

| Milestone | Scope | Exit evidence | Dependency |
|---|---|---|---|
| M0 — Reliable baseline and truthful model | Reconcile plans; restore local dependency baseline; fix pause, control labels and operation ordering; define score/cycle/review semantics and visible limitations | Existing checks pass in the intended Node environment; browser tests exercise pause/resize, named controls and competing import actions; documented model policy and regression checks | None |
| M1 — Reproducible teaching session | Seed and engine version; model time independent of display; explicit fresh-run versus continuing-run behavior; short explanation of each lever; textual state and reduced motion | Same seed/configuration/step count yields the same model outcome across rendering rates and viewports; pause preserves display; export identifies whether it represents parameters or replayable run data | M0 |
| M2 — Facilitated workshop | One guided scenario, prediction → intervention → debrief; facilitator notes; bilingual content only if Japanese sessions are the chosen initial use; accessible summary/export | Target facilitators can run a session without developer help; participants explain a mechanism and its limitations before/after; Japanese copy receives fluent review | M0; comparisons use M1 |
| M3 — Manual transfer experiment | One sponsor, one bounded task, expert capture of cues/exceptions, reviewer and novice practice; synthetic/sanitized local artifacts first | Matched baseline; all capture/review/correction time recorded; unsupported instructions tracked; immediate and delayed unassisted task checks; repeat use and a credible commitment to another session | Discovery can start immediately; product workflow follows evidence |
| M4 — Private workspace, conditional | Ownership, access, source versions, review/retirement, export/deletion and minimal deployment | Repeat workflow need and sponsor commitment; approved threat/data model; isolation, restore and deletion checks; operational owner | Successful M3 and deployment/data decisions |
| M5 — AI drafting, conditional | Bounded expert elicitation or draft suggestions with evidence references and abstention; human approval | AI versus manual comparison improves total effort without reducing fidelity or unassisted outcomes; actual costs and error cases reported | M3; private-data use also requires M4's relevant controls |

### The smallest useful discovery experiment

Ask several prospective facilitators and knowledge/training owners to walk through the last handover that failed. Record the task, workarounds, existing tools, expert time, error cost and who owns the budget. Select one repeated problem rather than collecting generic enthusiasm for AI or SECI. No interviews or outreach were conducted in this review.

For one feasible task, compare the team's current handover with a structured artifact containing: when it applies, observed cues, actions and rationale, exceptions, stop/escalation conditions, supporting source, reviewer, version and review date. Follow both with equivalent supervised practice and later unassisted checking. Include expert and reviewer labor in cost. Pre-agree acceptable quality and continuation criteria; small samples establish feasibility, not a generalized causal effect.

Track the proportion of captured items that are approved, used in a relevant practice opportunity, followed by successful unassisted performance, and reused later. Keep the denominator visible at each stage. For the educational path, measure workshop completion, ability to explain the model's limits and facilitator repeat use instead of forcing a commercial conversion metric.

## Defer until evidence warrants them

Accounts merely to save public simulator settings, a simulation HTTP API, plugin frameworks, RL optimization of the hand-set score, vector databases and autonomous multi-agent workflows add scope before the core usefulness is established. Dark mode and more presets can be worthwhile community contributions but should not displace correctness, accessibility, comprehension or evidence of repeat use. Do not interpret optimizing this simulator as optimizing a real organization.

## Verification and limitations

The coordinating review inspected plans, routes, model, UI, package scripts and CI. Node 24's native TypeScript support directly reproduced zero-human repair and corrupted-cycle scoring. The code-audit worker could not establish test/typecheck success because dependencies are absent; its report records those failures. No browser session, clean dependency installation, production check, hosted CI check, customer interview, willingness-to-pay study or live AI evaluation was performed. This report does not claim a passing build or a completed historical milestone.

Research companion reports cover [primary-source product evidence](product-evidence-2026-11-02.md) and [first-party competitors](product-competitors-2026-11-02.md). Vendor feature claims describe available positioning and capabilities, not independently established learning outcomes or proof that buyers will switch. Two Terra agents and a nested Terra subagent contributed code audit, product evidence and competitor research; the coordinating review reconciled the plans and checked the synthesis.
