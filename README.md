# The Knowledge Spiral Lab — SECI × AI

[![CI](https://github.com/nvmmonsalud/nonaka-spiral-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/nvmmonsalud/nonaka-spiral-lab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-olive.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/demo-nonaka--spiral--lab.vercel.app-D97757)](https://nonaka-spiral-lab.vercel.app)

**Build the spiral, not the answer.**

An interactive simulation of Nonaka & Takeuchi's SECI model (Socialization →
Externalization → Combination → Internalization) extended with **tacit machine
knowledge** — the 2026 insight from Chatterji, Rock & Talamàs that AI introduces
a third kind of knowledge that is portable at software speed.

## Live

- **App:** https://nonaka-spiral-lab.vercel.app
- **Simulator:** run knowledge through the spiral, tune ba conditions, watch it escalate or stall
- **Manual workshop:** capture and review a knowledge-transfer case with synthetic examples, in English and Japanese; nothing leaves the browser
- **Research:** the matrix, seven real-world cases, and the SECI-as-architecture design principle

## The interactive simulator

Choose a preset — NotCo's accelerating human-machine spiral, the siloed org that
stalls, the green-milk context failure — then tune the levers:

| Lever | What it does |
|-------|--------------|
| Humans / AI Agents | Population of knowledge carriers |
| Ba · Redundancy | Shared meaning; low = green-milk failures |
| Ba · Creative chaos | Turbulence; very high = regression to socialization |
| Ba · Autonomy | Self-organization |
| Feedback loop | Returns human judgment to the machine (the NotCo pattern) |
| Machine transfer | Agent knowledge crosses boundaries without articulation |
| Hallucination risk | Agents produce false externalization |

- Green particles = human knowledge · Orange = agent (machine) knowledge
- Red = corrupted (false externalization) · Dashed ring = level 3+ knowledge
- Knowledge climbs the ontological levels (individual → group → org → inter-org) by completing clean full SECI
  cycles: one to reach the group, three more to reach the organization, six more to cross organizations.
  A machine transfer counts toward the next level like a cycle, without leaving its quadrant; the simulator
  counts cycles and transfers separately
- Knowledge that becomes corrupted falls back one level and starts that level again

The simulator also supports reproducible workshop experiments:

- **Seeded replay:** set an integer seed, pause, advance one tick, or reset. The same
  seed, levers and engine version produce the same state after the same number of
  ticks, regardless of canvas size. Any lever or seed change starts a fresh run.
- **Comparison:** enable Compare to copy the current run into a second view,
  preserving its history. Change one lever in run B, or select a different preset;
  both runs reset and advance together. They share a starting seed, not a
  controlled real-world experiment.
- **History:** choose cycles, transfers, failures, corruption, repairs, mean level or score.
  An accessible data table and CSV export include the retained history, up to 600
  one-second samples (ten minutes).
- **Particle inspector:** click a particle or select it with the keyboard to see
  its quadrant, ontological level, corruption status and last transition.
- **Guided workshop:** switch between English and Japanese, predict a bottleneck,
  record observations and compare a changed condition. Notes stay only in memory
  while the page remains open; **Download notes with this run** saves them in one file with
  the levers, seed and engine version on screen. Reduced-motion users start with the simulation paused.

All outcomes are illustrative; they do not measure actual business performance
or the behavior of a live AI system.

Any setup can be shared or saved:

- **Copy link** puts run A's eight lever values, the seed and the language in the URL
  (`/simulator?humans=6&agents=3&...&seed=42&lang=ja`) and on your clipboard.
  Choosing a language also writes it to the address bar, so a reload keeps it; nothing is stored in the browser. Links
  use the current engine and may produce different results after an engine update.
- **Export JSON / Import JSON** saves run A's configuration, seed and engine
  version as `spiral-lab-replay.json`. The `initial` block retains the preset
  parameter shape. Legacy v1 configuration files still load using the current
  seed. Replay files from a different engine version are rejected. Neither format
  stores a running snapshot, workshop notes, or run B.

Links and files are checked strictly: a value outside a slider's range is rejected with a
message, not quietly adjusted.

## Research

The app is grounded in a full research paper: *Knowledge Creation in the Age of
LLMs and Agentic AI: Revisiting Nonaka & Takeuchi's SECI Model* (6,000+ words,
30 sources, 7 real-world cases). Key results:

- Only **Combination** is industrialized by AI; the rest are emerging
- **Hallucination = false externalization** — a vendor article (Glean) puts hallucination rates at 6.4% for legal
  questions against 0.8% for general knowledge, without naming the underlying study
- **Shared context (digital Ba) is the scarce resource** — Atlan reports a 5× accuracy gain for one customer's
  agent with the model and data unchanged (vendor-reported)
- The design principle: **7 prescriptions for agentic KM systems** — build the spiral, not the answer

## Tech

- Next.js 16 (App Router, Turbopack) · React 19 · TypeScript
- Pure client-side — canvas simulation, no backend, no database, no API keys
- House-style design system (ivory/clay/olive/rust tokens)

## Run locally

```bash
cd web
npm install
npm run dev
# → http://localhost:3000
```

To verify locally, run `npm run lint`, `npm run typecheck`, `npm test` and
`npm run build` from `web/`, then the browser tests, which use that production
build: `npx playwright install chromium`, then `npm run test:e2e`. CI runs all five.

## Deploy your own

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fnvmmonsalud%2Fnonaka-spiral-lab&root-directory=web&project-name=nonaka-spiral-lab)

The app is pure client-side, so it deploys anywhere — one-click Vercel, a fork
connected to Vercel's Git integration for auto-deploy on push, or static export
to any host. Details, including how to ship custom presets in a private
deployment, are in [DEPLOYMENT.md](DEPLOYMENT.md).

## Contributing

Contributions are welcome — you don't need to write code:

- **Submit a simulator preset** — model a real organization's knowledge spiral
  via the [preset issue form](https://github.com/nvmmonsalud/nonaka-spiral-lab/issues/new?template=simulator-preset.yml).
  Accepted presets are credited.
- **Pick a starter task** — see issues labeled
  [`good first issue`](https://github.com/nvmmonsalud/nonaka-spiral-lab/labels/good%20first%20issue).
- **Improve the research** — corrections and new case studies for the paper and
  corpus in `research/` and `results/`.

Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup and conventions, and
[open an issue](https://github.com/nvmmonsalud/nonaka-spiral-lab/issues/new/choose) for questions and preset ideas.

## Repo structure

```
├── web/                    # Next.js app
│   ├── src/app/            # routes: /, /simulator, /workshop, /research
│   ├── src/components/     # SpiralSimulator and its panels, WorkshopDraft, SecQuadrant (SVG)
│   ├── src/lib/            # spiral-engine (rules), simulation (seeded run), sim-config and
│   │                       # run-config (link + file codecs), simulator-copy (EN/JA), workshop/draft
│   ├── data/presets.json   # simulator presets
│   └── tests/              # Vitest unit tests; Playwright browser tests in tests/e2e/
├── docs/                   # audit, pilot kit, historical plans
├── research/               # source registry + expansion research
├── results/                # paper, theory brief, matrix, case studies
└── artifacts/              # standalone HTML presentation
```

## Citation

If you use this work in research, please cite it — see [CITATION.cff](CITATION.cff)
(GitHub's "Cite this repository" button uses it).

## License

[MIT](LICENSE)
