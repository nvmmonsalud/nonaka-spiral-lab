# Security Policy

## Scope

The Knowledge Spiral Lab is a pure client-side web application: no backend, no
database, no API keys, and no user data collection. The realistic attack
surface is limited to:

- Cross-site scripting via rendered content (e.g. preset data)
- Supply-chain issues in npm dependencies or GitHub Actions
- The build and deploy pipeline: pushes to `main` deploy to production through
  Vercel's Git integration, which authenticates via the Vercel GitHub App. No
  deploy token is stored in GitHub Actions, and no application secrets exist.
  Preview deployments for branches are publicly readable, which is acceptable
  while the repository and all simulated data are public — revisit if private
  presets or credentials are ever added.

## Supported versions

Only the latest code on `main` (and the live deployment at
https://nonaka-spiral-lab.vercel.app) is supported.

## Reporting a vulnerability

Please **do not** open a public issue for security problems. Instead, use
GitHub's private vulnerability reporting:

1. Go to the repository's **Security** tab
2. Click **Report a vulnerability**
3. Describe the issue, impact, and reproduction steps

You can expect an initial response within a week. Once a fix ships, the report
will be credited (unless you prefer to remain anonymous).

## Response headers

`web/next.config.ts` sends a Content-Security-Policy and related headers
(`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
`Cross-Origin-Opener-Policy`, `Permissions-Policy`) on every route. The policy
restricts scripts, styles, images and connections to the site's own origin,
forbids framing and form posts, and is checked in the browser tests
(`web/tests/e2e/security-headers.spec.ts`) against a local build and by the
*Production check* workflow against the live site after each deployment.

Known limits, stated so they are not mistaken for guarantees:

- `script-src` and `style-src` allow `'unsafe-inline'`. Removing it needs a
  per-request nonce, which would stop the routes from being prerendered. An
  injected inline script would therefore still run; what the policy takes away
  is its ability to load code from, or send data to, another origin by fetch,
  XHR, WebSocket, beacon or form post. It does not stop a script from
  navigating the page to another site.
- The headers come from the Next.js server. A static export
  (`output: "export"`, see `DEPLOYMENT.md`) does not carry them; set the
  equivalent headers at the static host.

## Dependencies

- `npm audit` and `npm audit --omit=dev` both reported zero advisories when
  this section was last updated (2026-12-24). That is a point-in-time result,
  not a standing guarantee: rerun them before relying on it.
- The application ships only `next`, `react` and `react-dom`; everything else
  is build, lint and test tooling.
- This repository defines no install script of its own. An earlier local backport for
  `minimatch` (GHSA-g3hv-75wg-m249), applied by a `postinstall` hook, was
  removed once `typescript-eslint` moved to a patched `minimatch` release.
