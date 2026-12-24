# Backlog

Issue-ready tickets from the 2026-12-24 audit, in suggested order. Finding IDs refer to `AUDIT.md`. Estimates: S = under half a day, M = half a day to two days, L = more.

---

## B-01 · Enable private vulnerability reporting

**Finding:** F-05 · **Estimate:** S (5 minutes, settings only)

**Why:** `SECURITY.md:26-29` sends reporters to a button that does not exist because the feature is off. There is currently no private way to report a problem.

**Acceptance criteria**
- The repository's Security tab shows "Report a vulnerability".
- `gh api repos/nvmmonsalud/nonaka-spiral-lab/private-vulnerability-reporting` returns `{"enabled":true}`.

---

## B-02 · Enable Dependabot alerts and security updates

**Finding:** F-08 · **Estimate:** S (5 minutes, settings only)

**Why:** Advisories against pinned versions raise no alert today; they are only seen if someone reruns `npm audit`.

**Acceptance criteria**
- Dependabot alerts and Dependabot security updates are enabled.
- The `SECURITY.md` "Dependencies" section says alerts are on.

---

## B-03 · Decide and implement a usage-measurement policy

**Finding:** F-03 · **Estimate:** S to decide, M to implement

**Why:** Vercel Web Analytics has been enabled on the project since 2026-11-01, but the app loads no analytics script, so there is no data on whether anyone uses the simulator or the workshop. The workshop page promises "No account, AI service or network upload", and browser tests fail on any non-GET request.

**Acceptance criteria**
- A written decision in `SECURITY.md` or `README.md`: collect page views, or do not.
- If collecting: the script is same-origin (the CSP is unchanged), `/workshop` sends nothing or its copy and tests are updated in the same PR, and `integration.spec.ts`, `workshop-integration.spec.ts` and `workshop.spec.ts` still pass.
- If not collecting: Web Analytics is turned off in the Vercel project so the setting matches reality.

---

## B-04 · Count machine transfers separately from SECI cycles

**Finding:** F-02 · **Estimate:** S–M

**Why:** `levelUp` increments `cycles` for a machine transfer that never leaves its quadrant (`web/src/lib/spiral-engine.ts:94-98,158`). Over 600 simulated seconds at seed 42, 27% of NotCo's "cycles" and 51% of AI-Native's are transfers. The label, the README and the workshop prompts all describe a cycle as a full S→E→C→I traversal. This was raised on 2026-11-02 and is still open.

**Acceptance criteria**
- The engine reports transfers and completed cycles as separate counts; the simulator shows both, in English and Japanese.
- The history chart and CSV carry a `transfers` column.
- `web/tests/spiral-engine.test.ts:127` is changed to assert that a transfer does not increment cycles.
- `ENGINE_VERSION` is bumped if any seeded output changes, and `README.md:37` is corrected.

---

## B-05 · Stop level metrics saturating in the first minute

**Finding:** F-01 · **Estimate:** M

**Why:** With seeds 42, 7 and 1234, every particle reaches level 4 in 28–33 s for `notco`, 41–48 s for `matsushita`, 33–43 s for `ai-native` and 47–49 s for `khanmigo`. By 300 s, five of six presets show mean level 4.00, including `green-milk`, the preset meant to demonstrate failure. The workshop's compare step then shows identical level panels.

**Acceptance criteria**
- A short design note states what "level" should teach and how escalation slows with level (for example, a success chance that falls as level rises, or a required number of clean cycles per level).
- A preset test runs each preset for 300 simulated seconds across three seeds and asserts the six do not share one mean level, and that `siloed` and `green-milk` rank below `notco`.
- Presets are re-tuned against the cases in `research/expansion-research.md`, and the Japanese preset copy is updated to match.
- `ENGINE_VERSION` is bumped. Depends on B-04 landing first so the version is bumped once.

---

## B-06 · Carry the language through reloads and share links

**Finding:** F-04 · **Estimate:** M

**Why:** The language is React state only (`web/src/components/SpiralSimulator.tsx:22`). A Japanese facilitator's shared link opens in English for every participant, and a reload resets it. `<html lang>` is always `en` (`web/src/app/layout.tsx:31`). Link-error messages are English in both locales (`SpiralSimulator.tsx:64`).

**Acceptance criteria**
- "Copy link" includes `lang=ja` when Japanese is selected; opening that link starts in Japanese.
- The choice survives a reload.
- Routes stay `○ (Static)` in the build table; the language is read in the existing mount effect, not with `useSearchParams`.
- Link and seed errors are shown in the selected language.
- `simulator.spec.ts` covers the round trip.
- Follow-up, tracked separately: Japanese versions of `/` and `/research`, and a fluent review of all Japanese copy.

---

## B-07 · Protect and connect workshop work

**Finding:** F-07 · **Estimate:** M

**Why:** The workshop form saves only on an explicit click and has no leave warning, so a stray reload discards a session's capture. The simulator's guided notes live in component state (`web/src/components/GuidedWorkshop.tsx:16`) and cannot be exported, and nothing ties a prediction to the seed and levers that were observed.

**Acceptance criteria**
- Leaving or reloading `/workshop` with unsaved changes prompts the browser's standard confirmation.
- The guided workshop offers one download containing the three notes plus seed, levers and engine version.
- Nothing is written to storage or sent over the network without an explicit action; existing privacy tests still pass.

---

## B-08 · Remove the dead import/export path and unused assets

**Finding:** F-09 · **Estimate:** S

**Why:** `SpiralSimulator.tsx:142` always passes `getSeed`, so the lever-only branch in `ConfigControls.tsx` (lines 29, 59, 73, 92-103) never runs. `CLAUDE.md:45` still points maintainers at `import-flow.ts` as the place the ordering rules live. Eight strings per language and five SVGs are unused.

**Acceptance criteria**
- `getSeed`, `getGeneration` and `onApplyReplay` are required props; the legacy branch and `EXPORT_FILENAME` are gone.
- `importChosenFile` is deleted or `CLAUDE.md` says it is test-only; the `ChosenFile` type remains.
- Unused keys (`clipboardFailed`, `importFailed`, `historyTick`, `historyWindow`, `selectRun`, `population`, `clean`, `pending`) are removed from both tables; `file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg` are removed from `web/public`.
- Legacy lever-only files still import through `importReplay`; all tests pass.

---

## B-09 · Bring the docs back in line with the code

**Finding:** F-10 · **Estimate:** S

**Why:** Several docs describe a three-route app with four CI checks and point at a disabled Discussions tab.

**Acceptance criteria**
- `README.md` and `web/README.md` list `/workshop` and the current component and lib files.
- `web/README.md`, `CONTRIBUTING.md` and the PR template name five checks, including `npm run test:e2e`.
- `CONTRIBUTING.md` no longer says the maintainer may push directly to `main`, and cites the current `eslint-config-next` version or none.
- Discussions is either enabled or its three links are removed.
- `PLAN.md` and `GROWTH-PLAN.md` carry the same "historical snapshot" banner as `docs/milestones.md`, or are deleted.

---

## B-10 · Tell users why a replay import was rejected

**Finding:** F-11 · **Estimate:** S

**Why:** `importReplay` returns a specific reason (wrong engine version, unknown field, bad seed), but `ConfigControls.tsx:87` replaces it with one generic sentence. After B-04 and B-05 bump the engine version, every older file will hit this message.

**Acceptance criteria**
- The validator returns a reason code; the UI maps it to an English and a Japanese message.
- An engine-version mismatch says so and names both versions.
- `simulator.spec.ts` asserts the version-mismatch message.

---

## B-11 · Add share and search metadata

**Finding:** F-13 · **Estimate:** S

**Why:** Links pasted into Slack, LINE, X or LinkedIn show no image, and there is no sitemap. For a tool that spreads by shared links this is cheap reach.

**Acceptance criteria**
- `metadataBase`, a static Open Graph image, `sitemap.ts` and `robots.ts` exist; each route has a canonical URL.
- All four routes remain `○ (Static)`; no CSP change.

---

## B-12 · Source the research page

**Finding:** F-06 · **Estimate:** S–M

**Why:** `/research` states "5× accuracy", "39% of rules" and "6.1% next-item gain" (`web/src/app/research/page.tsx:55-61`) without a citation, and nothing in the app links to `results/paper.md` or `research/sources.md`. The audience includes researchers.

**Acceptance criteria**
- Each quantitative claim links to its source entry.
- The page links to the paper and the source list.
- Any claim that cannot be sourced is removed or reworded.

---

## B-13 · Check production after deploys

**Finding:** F-15 · **Estimate:** S–M

**Why:** Header and render tests run only against a local server. Nothing notices if production loses its headers or a route starts failing.

**Acceptance criteria**
- A scheduled workflow requests `/`, `/simulator`, `/workshop` and `/research` on the production URL and asserts status 200 and the CSP directives the e2e test already lists.
- A failure is visible to the maintainer (failed run notification or an opened issue).
- The workflow has read-only permissions and uses no secrets.

---

## B-14 · Type the translation key

**Finding:** F-12 · **Estimate:** S

**Why:** `translate(locale, key: string)` falls back to the key, so a typo at a call site passes typecheck and shows a raw identifier to users.

**Acceptance criteria**
- `CopyKey` is `keyof typeof en`; call sites that build keys dynamically use typed lookup tables.
- `npm run typecheck` fails on an unknown key.

---

## B-15 · Add a formatter

**Finding:** F-17 · **Estimate:** S

**Why:** `SpiralSimulator.tsx` and `WorkshopDraft.tsx` carry JSX lines up to 505 characters. A one-word change shows as a whole-line diff, which weakens review on the two files that matter most.

**Acceptance criteria**
- Prettier is added as a dev dependency with a config and a `format:check` script; CI runs it.
- The reformat lands as one commit with no behavioural change, and all tests pass.

---

## B-16 · Do not step the hidden comparison run

**Finding:** F-14 · **Estimate:** S

**Why:** `SpiralSimulator.tsx:80` steps and clones the comparison run every frame even when Compare is off, doubling the per-frame work on low-end phones.

**Acceptance criteria**
- With Compare off, only the primary run is stepped.
- Turning Compare on still starts run B as a copy of run A (current behaviour); `comparison-toggle.spec.ts` passes.

---

## B-17 · Decide whether the simulator may be embedded

**Finding:** F-16 · **Estimate:** S to decide, M if yes

**Why:** `frame-ancestors 'none'` and `X-Frame-Options: DENY` apply to every route, so the simulator cannot sit inside a course page, an LMS or a blog post. For a teaching tool that may be the main distribution channel, or it may not matter.

**Acceptance criteria**
- A recorded decision.
- If yes: a dedicated `/embed` route with its own header rule; `/workshop` stays unframeable; the security-headers test covers both cases.
