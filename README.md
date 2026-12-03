# AetherFlow (`aether_energy_ai`)

> **Thermodynamic & Web-Anatomy-Inspired AI Energy-Harvesting Platform, Interactive Visualization Lab, and Open SDK.**

[![License: MIT](https://img.shields.io/badge/License-MIT-22d3ee.svg)](./LICENSE)

AetherFlow reduces AI energy per useful bit by **>= 65%** (reaching **88.87%** in the deterministic 200-step balanced benchmark) by unifying Port-Hamiltonian physics, Landauer information thermodynamics, grid-interactive negative-LMP arbitrage, and browser render-pipeline analogies behind a **1-dial `ExergyThermostat`**.

---

## Core Three-Term Conservation Law

Every inference or agent render frame obeys:

$$E_{\text{net}} = E_{\text{spend on surprise}}(S > \tau) - E_{\text{recycled}}(J) - E_{\text{harvested}}(\Phi, \text{LMP})$$

1. **Harvest ($\Phi$, `requestIdleCallback` analogy):** Shift flexible batch compute into negative-LMP solar/wind surplus windows (`-$18/MWh` at 12:00–13:00) and scavenge ambient thermal/idle slack.
2. **Recycle ($J$, GPU Compositor Layer analogy):** Preserve momentum via symplectic Störmer-Verlet Port-Hamiltonian integration (`relative_energy_drift < 1e-3` over 500 unforced steps) and KV/state reuse.
3. **Spend Only on Surprise ($R(S)$, DOM Reactive Diffing / Dirty-Rect analogy):** Bypass dense matrix work when KL/state-delta surprise $S < \tau$, paying Landauer/CMOS dissipation (`k_B * 300 K * ln(2) ≈ 2.8705e-21 J/bit`) only where information changes.

---

## 3-Line Quickstart (`1-Dial ExergyThermostat`)

### TypeScript (`src/engine/exergyGate.ts`)
```ts
import { createExergyGate } from './src/engine/exergyGate';

const gate = createExergyGate({ mode: 'balanced' }); // 'harvest' | 'balanced' | 'surge'
const frame = gate.step({ surprise: 0.14, bits: 1024, ambientFlux: 0.22 });
```

### Python (`sdk_python/aether_gate/core.py`)
```python
from sdk_python.aether_gate import create_exergy_gate

gate = create_exergy_gate(mode="balanced")  # "harvest" | "balanced" | "surge"
frame = gate.step(surprise=0.14, bits=1024, ambient_flux=0.22)
```

---

## Platform Architecture

| Module | Purpose |
| :--- | :--- |
| `src/engine/` | TypeScript physics kernel: `constants.ts`, `hamiltonian.ts`, `exergyGate.ts`, `gridArbitrage.ts`, `benchmark.ts` |
| `sdk_python/aether_gate/` | Zero-dependency pure-Python mirror SDK, deterministic `benchmark.py`, and `unittest` suite |
| `src/components/` | Interactive Scientific-Editorial Studio: 4-mode `WebAnatomyLab`, 7-tier `CurriculumAtlas`, `AskGeminiOracle`, `ResearchLibrary`, `SimplicityLab`, `CommunityHub` |
| `src/data/` | 7 curriculum tiers, 21 verified research entries, browser pipeline analogies, `communityModules.json` |
| `aether_manager_agent/` | Google ADK (`root_agent`) Autonomous Ecosystem Manager with 6 deterministic tools + CLI |
| `edge-api/` | Cloudflare Worker (`worker.ts` + `wrangler.toml`) implementing `/v1/health`, `/v1/pricing`, `/v1/route` |
| `public/llms.txt` | Machine-readable specification for visiting autonomous AI agents |

---

## Running Locally & Verifying

### 1. Frontend Studio & TypeScript Engine
```bash
npm install
npm run dev          # Start local Vite studio
npm run build        # Strict TypeScript check + production bundle -> dist/
npx vitest run       # Run TypeScript physics & economics tests
```

### 2. Zero-Dependency Python SDK
```bash
python -m unittest discover -s sdk_python/aether_gate -p "test_*.py"
python -m sdk_python.aether_gate.benchmark
```

### 3. Autonomous Ecosystem Manager Agent (Google ADK + CLI)
```bash
python -m unittest discover -s aether_manager_agent/tests -p "test_*.py"
python -m aether_manager_agent.cli run-cycle
```
Individual CLI subcommands: `reward`, `engage`, `explore`, `iterate`, `verify`, `finalize`, `status`.

### 4. Cloudflare Edge Worker
```bash
cd edge-api
npx wrangler dev
```

---

## Open-Access Model & Transparent Economics

- **Core SDK, Studio & Curriculum:** `$0` Free Forever (MIT License)
- **Enthusiast Telemetry Pass:** `$1.99 / mo`
- **Edge Exergy Routing API (`/v1/route`):** `$0.0005 / 1K calls` (`$0.50 / 1M calls`)
- **Digital Field Manual:** `$9.00` one-time

See [OPEN_PROTOCOL.md](./OPEN_PROTOCOL.md), [ITERATION_LOG.md](./ITERATION_LOG.md), and [CONTRIBUTING.md](./CONTRIBUTING.md) for protocol specs and contribution guidelines.
