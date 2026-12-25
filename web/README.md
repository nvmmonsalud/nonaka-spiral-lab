# web/ — the Knowledge Spiral Lab app

The Next.js 16 (App Router) + React 19 application. Pure client-side: canvas
simulation, no backend, no API keys.

For the full architecture notes, see [CLAUDE.md](../CLAUDE.md) at the repo root.

## Develop

```bash
npm install       # Node.js 24 (22.13+ also works)
npm run dev       # → http://localhost:3000
npm run lint      # eslint
npm run typecheck # tsc --noEmit
npm test          # vitest run
npm run build     # production build
npm run test:e2e  # Playwright, against the build (first: npx playwright install chromium)
```

CI runs all five checks on every pull request and on `main`.

## Where things live

- `src/app/` — routes: `/` (landing), `/simulator`, `/workshop`, `/research`; design tokens in `globals.css`
- `src/components/SpiralSimulator.tsx` — the simulator shell: levers, seed, the two runs and the animation loop
- `src/components/SimulationCanvas.tsx`, `HistoryChart.tsx`, `ParticleInspector.tsx`, `GuidedWorkshop.tsx` — the simulator's panels
- `src/components/ConfigControls.tsx` — Copy link / Export JSON / Import JSON buttons and their status line
- `src/components/WorkshopDraft.tsx` — the `/workshop` capture-and-review form
- `src/components/SecQuadrant.tsx` — the SVG SECI quadrant diagram
- `src/lib/spiral-engine.ts` — the SECI rules (no React, no canvas)
- `src/lib/simulation.ts` — a seeded, deterministic run around the engine; holds `ENGINE_VERSION`
- `src/lib/sim-config.ts` — lever bounds (the single source of truth) and the share-link codec
- `src/lib/run-config.ts` — the seed in a link and the replay file
- `src/lib/simulation-history.ts` — CSV export
- `src/lib/simulator-copy.ts` — English and Japanese strings
- `src/lib/workshop/draft.ts` — the workshop record: create, parse, migrate, serialize
- `tests/` — Vitest unit tests; `tests/e2e/` — Playwright browser tests
- `data/presets.json` — simulator presets (see [CONTRIBUTING.md](../CONTRIBUTING.md) to add one)

See the [root README](../README.md) for the project overview and
[DEPLOYMENT.md](../DEPLOYMENT.md) for deployment options.
