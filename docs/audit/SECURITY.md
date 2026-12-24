# Security review

Repo `nvmmonsalud/nonaka-spiral-lab` at `4cb95f7`, reviewed 2026-12-24. Defensive review only. Finding IDs match `AUDIT.md`.

**Result: no Critical or High findings.** The app is four static pages with no server code, no secrets and no stored user data beyond one optional `localStorage` record that the user saves explicitly. The findings below are about process and accepted trade-offs.

## Trust boundaries

| Boundary | What crosses it | Control |
| --- | --- | --- |
| URL query → simulator | Eight lever values and a seed | `parseParams` and `parseRunSeed`: length cap, strict numeric regex, range check, duplicate rejection, reject instead of clamp (`web/src/lib/sim-config.ts:84-100`, `web/src/lib/run-config.ts:11-19`) |
| Local file → simulator | Replay or legacy config JSON | 4 KB cap before read, duplicate-key scan, schema, version and unknown-field checks, output rebuilt from known keys only (`web/src/lib/run-config.ts:38-60`, `web/src/lib/sim-config.ts:147-160`) |
| Local file / `localStorage` → workshop form | Draft JSON | 400 KB file cap, 100,000-character cap, exact key set, string types, enum and date checks (`web/src/lib/workshop/draft.ts:67-137`) |
| Browser → network | Nothing by design | CSP `connect-src 'self'`, `form-action 'none'`; browser tests fail on any non-GET or cross-origin request |
| Contributor → production | Code on `main` | Required `build` check, strict, admins included; Vercel Git integration, no deploy token in CI |

Environment variables read: `NODE_ENV` (`web/next.config.ts:3`) and `CI` (`web/playwright.config.ts:12`). No `NEXT_PUBLIC_*` variables exist.

## Findings

### F-05 · Med · Confirmed · Effort S — The disclosure channel in `SECURITY.md` is switched off

`SECURITY.md:26-29` tells reporters not to open a public issue and to use GitHub's private vulnerability reporting. The repository API reports that feature as `{"enabled":false}`, so the "Report a vulnerability" button is not there. A reporter has no private route and may either give up or post publicly.

**Fix:** Settings → Code security → enable private vulnerability reporting. No code change.

### F-08 · Low · Confirmed · Effort S — Dependabot alerts and security updates are disabled

The alerts endpoint returns "Dependabot alerts are disabled for this repository" and `dependabot_security_updates` is `disabled`. Weekly version updates are configured (`.github/dependabot.yml`), which covers most cases with a delay of up to a week, but an advisory against a pinned version raises no alert. `SECURITY.md:58-60` already says the `npm audit` result is point-in-time.

**Fix:** enable Dependabot alerts and security updates in the same settings page. Exposure is small today: three runtime dependencies, all current.

### F-15 · Low · Confirmed · Effort S–M — Headers are tested locally, never against production

`web/tests/e2e/security-headers.spec.ts` runs against `next start` on `127.0.0.1` (`web/playwright.config.ts:8-13`). Nothing checks the deployed site, and Vercel Deployment Checks are not configured. The live headers were correct when fetched by hand during this audit. A host-level change or a move to static export (which drops the headers, as `DEPLOYMENT.md` notes) would go unnoticed.

**Fix:** a scheduled workflow that requests the four routes on the production URL and asserts status 200 and the CSP directives.

### F-18 · Low · Confirmed · Effort L — CSP allows inline script and style

`web/next.config.ts:15,17`. This is a documented, deliberate trade-off: a nonce-based policy would take every route out of prerendering. The mitigating fact is that no injection sink exists: there is no `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `new Function` in `web/src`, and all user-supplied text reaches the page through React text nodes.

**Fix:** none now. Revisit if the app ever renders user-supplied HTML or Markdown, or loads third-party script.

### Accepted risk, already documented in the repo

- **Preview deployments are public.** Vercel deployment protection is off on the project. Acceptable while the repo and all data are public, as the root `SECURITY.md` states. Whether fork PRs need authorization before they get a preview was not verified.
- **The `build` check is not independent review.** A change to `ci.yml` or `package.json` can redefine what passing means. One maintainer, no required reviewer.
- **Workshop drafts in `localStorage` and exported files are plaintext.** The form says so and requires an acknowledgement before saving (`web/src/components/WorkshopDraft.tsx:83-95`).

## Checked and clean

- **Secrets in the tree:** none. `.env*`, `.vercel` and `*.pem` are ignored at both levels.
- **Secrets in history:** 105 commits on all refs scanned for key, token, JWT and private-key patterns and for secret-like filenames. No values found. A deleted `.github/workflows/deploy.yml` referenced `secrets.VERCEL_TOKEN` by name only; the commit that removed it says the secret was never set.
- **Dependency advisories:** `npm audit` and `npm audit --omit=dev` report 0. `npm outdated` shows only the three majors the repo holds back on purpose (`@types/node`, `eslint`, `typescript`).
- **Install scripts:** none defined by the repo. The earlier `minimatch` postinstall patch is gone.
- **XSS:** no raw-HTML sinks. A browser test imports a draft containing markup and asserts it does not execute.
- **Prototype pollution:** validators rebuild output from a fixed key list, and the workshop parser requires an exact key set, so an own `__proto__` key is rejected.
- **Regex and parser cost:** the numeric regex is linear and its input is capped at 2,048 characters; the duplicate-key scanner is a single pass over at most 100,000 characters.
- **Open redirects, SSRF:** not possible. No server code, no user-controlled navigation target, no outbound requests.
- **External links:** both `target="_blank"` links carry `rel="noopener noreferrer"`.
- **Response headers on the live site:** CSP, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`, and HSTS with preload from Vercel.
- **CI supply chain:** actions pinned to commit SHAs, read-only token, `persist-credentials: false`, `npm ci` against a lockfile.
- **GitHub:** secret scanning and push protection enabled. Branch protection confirmed through the API.

## Not applicable to this repo

The brief asked for these; none exist here, so nothing was tested.

- **Supabase:** no client, no migrations, no keys. RLS, service-role usage, anon-key reach, storage policies and `SECURITY DEFINER` functions have nothing to review.
- **Next.js server surface:** no route handlers, server actions or middleware. No authn or authz to check.
- **Claude API:** no SDK, no key, no prompts, no model output. No prompt-injection path, rate limit or spend cap to assess.
- **Cron and webhooks:** none.

## Not verified

- Vercel environment variable list and scoping (the docs say there are none; the project settings were not enumerated).
- Vercel fork-PR preview authorization.
- Open GitHub secret-scanning alerts and the collaborator list (blocked by this session's API scope).
- Behaviour of the CSP in browsers other than Chromium.

## If a backend is ever added

`docs/milestones.md` makes M4 (private workspace) and M5 (AI drafting) conditional. Either one invalidates most of this document: the "nothing is uploaded" promise, the static CSP rationale, public previews and the no-secrets posture all change at once. Rerun this review from scratch at that point; do not extend this one.
