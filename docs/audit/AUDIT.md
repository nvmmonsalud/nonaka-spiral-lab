# Audit

| | |
| --- | --- |
| **Repo** | `nvmmonsalud/nonaka-spiral-lab` at `4cb95f7` (`main`) |
| **Audit date** | 2026-12-24 |
| **Goal (assumed, not stated)** | A free, public, bilingual (EN/JA) teaching tool for SECI × AI. "Done this quarter" = a facilitator can run a reproducible workshop without developer help, and one real (non-synthetic) session is run and recorded (`docs/milestones.md` M2 → M3). |
| **Stage** | Live at `nonaka-spiral-lab.vercel.app`. Public repo, 0 stars, 0 forks, 1 external contributor. No user data collected. No usage data exists. |
| **Findings** | Critical 0 · High 0 · Med 7 · Low 11 |

The brief's goal line was left as a template placeholder, so the goal above is inferred from `README.md`, `GROWTH-PLAN.md` and `docs/milestones.md`. `ROADMAP.md` is provisional until it is confirmed.

## Executive summary

**The brief's stack does not match this repo.** There is no Supabase, no Claude API, no Tailwind, no shadcn/ui, no auth, no route handlers, no server actions, no middleware, no cron and no webhooks. The app is four prerendered static pages with three runtime dependencies (`next`, `react`, `react-dom`). `PROJECT_CONTEXT.md` does not exist. Most of the Phase 2 checklist therefore has nothing to act on, and that is recorded as "not present", not as "passed".

**Security is in good shape for what this is.** No secrets in the tree or in 105 commits of history. `npm audit` reports 0 advisories with and without dev dependencies. The CSP and other headers in `web/next.config.ts` are present on the live site. `main` requires the `build` check, strictly, admins included. The two real gaps are process gaps: the vulnerability-reporting channel that `SECURITY.md` points to is switched off, and Dependabot alerts are disabled.

**Engineering health is strong.** Lint, typecheck, 272 unit tests, the production build and 31 browser tests all pass on this checkout. There are no `any`, no `@ts-ignore`, and one justified lint suppression. Every P1 from the 2026-11-02 audit is fixed. The debt is small: one dead code path, some unused strings, and docs that still describe a three-route app.

**The risk is product, not code.** Three things stand between the current app and the assumed goal:

1. **The headline metric stops discriminating within a minute.** Four of six presets reach "every particle at level 4" in 28–49 simulated seconds, and five of six show a mean level of exactly 4.00 by five minutes, including the preset built to demonstrate failure (F-01). The "Cycles" counter also includes machine transfers that never complete a SECI cycle: 27% of the count for NotCo and 51% for AI-Native (F-02). A workshop's compare step rests on these numbers.
2. **Nobody knows whether anyone uses it.** Vercel Web Analytics has been enabled on the project since 2026-11-01, but the app never loads the analytics script, so nothing is collected (F-03).
3. **The Japanese path is half-built.** The simulator and workshop are bilingual, but the landing and research pages are English only, the language choice is lost on reload and is not in share links, and the Japanese copy has not had a fluent review (F-04).

No real facilitator, learner or sponsor has used the workshop yet. The pilot kit in `docs/pilot/` is blank templates. More code will not close that gap.

## What was verified

| Check | Result |
| --- | --- |
| `npm ci` (Node 22.24) | Clean install, 0 vulnerabilities |
| `npm run lint` / `npm run typecheck` | Pass, no output |
| `npm test` | 272 passed in 14 files |
| `npm run build` | Pass. `/`, `/research`, `/simulator`, `/workshop` all `○ (Static)` |
| `npm run test:e2e` | 31 passed. Run with the sandbox's Chromium build 1243, not the build 1260 that Playwright 1.66.1 pins, through a temporary config outside the repo |
| `npm audit`, `npm audit --omit=dev` | 0 advisories each |
| Secret scan, tree and all history | Nothing. The only hits are the name `VERCEL_TOKEN` in docs and a deleted `deploy.yml` that referenced `secrets.VERCEL_TOKEN` without a value |
| Live response headers | CSP and the five other headers present on `/workshop`, plus HSTS from Vercel |
| GitHub branch protection | `build` required, `strict`, `enforce_admins` on, force-push and deletion blocked |
| Vercel project | Node 24.x, latest production deployment READY and timed with the last `main` push, no deployment protection |
| Supabase | No project for this repo among the account's five; none was queried |

Not verified: Vercel env var list and fork-PR preview settings, GitHub collaborators and secret-scanning alerts (blocked by the session's API scope), real-device and screen-reader behaviour, and the accuracy of the research claims.

## Claims that have drifted from the code

| Claim | Reality |
| --- | --- |
| Brief: Supabase, Tailwind, shadcn/ui, Claude API | None present |
| Brief: read `PROJECT_CONTEXT.md` | File does not exist |
| `CLAUDE.md:45`: `import-flow.ts` holds the ordering rules for file imports | Its `importChosenFile` is unreachable in the shipped UI (F-09). The live path is `importRunFile` in `run-config.ts` plus the generation counter |
| `CLAUDE.md`: a missing Japanese translation fails typecheck | True for the table. But `translate()` takes any string, so a mistyped key at a call site passes typecheck and renders the raw key (F-12) |
| `README.md:133`, `web/README.md:19`: routes are `/`, `/simulator`, `/research` | `/workshop` exists |
| `web/README.md:14`, `CONTRIBUTING.md:21-27`, PR template: CI runs four checks | CI runs five; browser tests are the fifth |
| `CONTRIBUTING.md:31`: `eslint-config-next` 16.4.3 | `web/package.json` pins 16.5.3 |
| `CONTRIBUTING.md:88`: the maintainer may push directly to `main` | Branch protection requires a passing `build` check first, admins included |
| `README.md:126`, `CONTRIBUTING.md:107`, issue template config: join Discussions | Discussions is disabled on the repo |
| `SECURITY.md:26`: use private vulnerability reporting | Disabled on the repo (F-05) |
| `README.md:37`: each full SECI cycle escalates one level | Machine transfers also escalate a level and count as a cycle (F-02) |
| `GROWTH-PLAN.md`, `PLAN.md`: 28 and 6 unchecked boxes | Several items shipped long ago; neither file is a live plan |

The rest of `CLAUDE.md` checked out: route count and prerendering, the static CSP and its rationale, the ref/state split, `resetWith` and the generation counter, `ENGINE_VERSION` gating, `PARAM_SPECS` as the single source of bounds, and the deploy and branch-protection description.

## Findings

Ranked by risk against effort. Confidence: C = Confirmed, L = Likely, U = Unverified. Security detail is in `SECURITY.md`; tickets are in `BACKLOG.md`.

| ID | Finding | Evidence | Conf. | Sev. | Effort | Fix |
| --- | --- | --- | --- | --- | --- | --- |
| F-05 | Vulnerability reports are directed to a channel that is switched off | `SECURITY.md:26-29`; repo API returns `{"enabled":false}` | C | Med | S | Enable private vulnerability reporting in repo settings |
| F-02 | "Cycles" counts machine transfers that never traverse S→E→C→I: 199 of 744 (NotCo) and 388 of 758 (AI-Native) over 600 s at seed 42 | `web/src/lib/spiral-engine.ts:94-98,158`; `web/src/lib/simulator-copy.ts:12`; `README.md:37`; asserted by `web/tests/spiral-engine.test.ts:127` | C | Med | S | Count transfers separately and show both, or relabel. Bump `ENGINE_VERSION` if seeded output changes |
| F-03 | No usage data. Web Analytics is enabled in Vercel but the app ships no analytics script | Vercel project `webAnalytics.enabledAt` = 2026-11-01; no `@vercel/analytics` in `web/package.json`; no `_vercel/insights` reference in live HTML | C | Med | S–M | Decide the measurement policy first: it collides with the "no network upload" copy and three browser tests (see B-03) |
| F-01 | Level metrics saturate. All particles reach level 4 in 28–49 s for four of six presets; mean level is 4.00 for five of six by 300 s, green-milk included | `web/src/lib/spiral-engine.ts:94-98,177-183`; measured with seeds 42, 7 and 1234 against `web/data/presets.json` | C | Med | M | Make escalation harder at higher levels, or report time-to-level as the outcome. Needs an `ENGINE_VERSION` bump and preset re-tuning |
| F-04 | Japanese path is incomplete: language is not persisted or shareable, `<html lang>` is fixed to `en`, landing and research are English only, link-error text is English only, copy unreviewed | `web/src/components/SpiralSimulator.tsx:22,64`; `web/src/app/layout.tsx:31`; `web/src/app/page.tsx`; `web/src/app/research/page.tsx`; `docs/milestones.md:11` | C | Med | M | Add `?lang=` to share links, persist the choice, translate the two pages, get a fluent review |
| F-06 | The research page cites figures (5×, 39%, 6.1%) with no source and never links to the paper or source list | `web/src/app/research/page.tsx:55-61,72-83`; no reference to `results/` or `sources.md` anywhere in `web/src` | C | Med | S–M | Link each claim to its entry in `research/sources.md`; link the paper |
| F-07 | Workshop work is easy to lose and hard to connect: no unsaved-changes warning, one record only, simulator notes live in memory and cannot be exported or attached to a replay | `web/src/components/WorkshopDraft.tsx:31,83-95` (no `beforeunload` anywhere in `web/src`); `web/src/components/GuidedWorkshop.tsx:16` | C | Med | M | Add a leave warning; export guided notes with seed and levers in one file |
| F-08 | Dependabot alerts and security updates are disabled; advisories are only seen when someone reruns `npm audit` | Repo API: alerts 403 "disabled", `dependabot_security_updates: disabled`; `SECURITY.md:58-60` | C | Low | S | Enable both in repo settings |
| F-10 | Docs drift (table above) | See table | C | Low | S | One docs pass; delete or archive `PLAN.md` and `GROWTH-PLAN.md` checklists |
| F-09 | Dead code: legacy import/export branch, eight unused strings in each language, five boilerplate SVGs | `web/src/components/ConfigControls.tsx:29,59,73,92-103` (`getSeed` is always passed at `SpiralSimulator.tsx:142`); `web/src/lib/simulator-copy.ts:15-16`; `web/public/*.svg` | C | Low | S | Delete; make `getSeed` required; keep `ChosenFile` type |
| F-11 | A rejected replay import shows one generic message and discards the validator's specific reason | `web/src/components/ConfigControls.tsx:87`; reasons produced at `web/src/lib/run-config.ts:39-58` | C | Low | S | Map validator results to localized messages |
| F-12 | `translate()` accepts any string and falls back to the key | `web/src/lib/simulator-copy.ts:5,33-36` | C | Low | S | Type the key as `keyof typeof en` |
| F-13 | Share and search metadata is minimal: no `metadataBase`, OG image, sitemap, robots or canonical | `web/src/app/layout.tsx:4-25`; `web/src/app` has no `sitemap`, `robots` or `opengraph-image` | C | Low | S | Add them; all are static and CSP-safe |
| F-14 | The comparison run is stepped every frame even when Compare is off | `web/src/components/SpiralSimulator.tsx:80` | C | Low | S | Skip it while `compare` is false and re-seed on toggle (current toggle already copies run A) |
| F-15 | No check runs against production after a deploy; header tests cover only a local `next start` | `web/playwright.config.ts:8-13`; `DEPLOYMENT.md` "none are configured" | C | Low | S–M | Scheduled workflow that fetches the four routes and asserts status and headers |
| F-16 | Framing is denied on every route, so the simulator cannot be embedded in an LMS, a course page or a blog | `web/next.config.ts:24,31` | C | Low | S | Product decision. If embedding matters, add an `/embed` route with a narrower allow-list |
| F-17 | Long single-line JSX (up to 505 characters) and no formatter make diffs hard to review | `web/src/components/SpiralSimulator.tsx` (9 lines over 200), `web/src/components/WorkshopDraft.tsx` (17) | C | Low | S | Add Prettier in one mechanical commit |
| F-18 | `script-src` and `style-src` allow `'unsafe-inline'` | `web/next.config.ts:15,17` | C | Low | L | Accepted and documented. No injection sink found. Revisit only if user HTML is ever rendered |

## SDLC notes that are not findings

- **Tests.** Unit tests cover the engine, both codecs, presets, CSV, draft parsing and migration, and server render. Browser tests cover share links, import and export, comparison, language switch, the workshop form, storage failure, keyboard access at 375 and 1280 px, and the CSP. Coverage is not measured; there is no coverage tool. The untested area is the `requestAnimationFrame` loop's timing under a throttled tab, which is low risk because simulation time is tick-based.
- **CI/CD.** Actions are pinned to commit SHAs, `permissions: contents: read`, `persist-credentials: false`. Vercel deploys on push without waiting for CI; branch protection is the gate, and the docs say so accurately.
- **Migrations and rollback.** No database. Rollback is "promote the previous Vercel deployment". Workshop storage has a versioned schema with tested migration from two v1 shapes.
- **Error handling.** Codecs return results instead of throwing; UI paths catch and report. Two `console.error` calls for should-not-happen import failures.
- **Observability.** None: no error reporting, no analytics (F-03), no uptime check (F-15).
- **Bus factor.** One maintainer, no required review. The docs are good enough for a second person to take over.
