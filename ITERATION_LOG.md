# AetherFlow Architecture Iteration Log

This log documents AetherFlow's empirical simplification and efficiency trajectory across three architectural iterations, verified on the deterministic 200-step workload benchmark (`seed = 42`, `bits_per_step = 1024`, `mode = "balanced"`).

## Benchmark Comparison Summary

| Architecture Arm | Human/AI Knobs | Net Energy (200 steps) | Energy / Useful Bit | Savings vs. Baseline | Stability Score |
| :--- | ---: | ---: | ---: | ---: | ---: |
| **Baseline: Naive Dense AI** | 0 (flat draw) | `1.0240e-05 J` | `5.0000e-11 J/bit` | `0.00%` | `38.46` |
| **Iteration 1: Manual 12-Knob `ExergyGate`** | 12 | `4.9341e-06 J` | `2.4092e-11 J/bit` | `51.82%` | `46.26` |
| **Iteration 2: 1-Dial `ExergyThermostat`** | **1** | **`1.1399e-06 J`** | **`5.5659e-12 J/bit`** | **`88.87%`** | **`65.79`** |

- **Knob reduction ratio:** `12 -> 1` (12x configuration simplification)
- **Iteration 2 vs. Iteration 1 net energy reduction:** `76.90%` lower net energy
- **Symplectic conservation check (500 unforced Störmer-Verlet steps, `R = 0, u = 0`):** relative energy drift `< 1e-3`
- **Landauer floor reference (`T = 300 K`):** `k_B * T * ln(2) = 2.8705e-21 J/bit`

## Iteration History

### Iteration 0 — Naive Dense AI Baseline
- Executes full dense activations on every frame regardless of information surprise (`S`).
- Zero state recycling (`J = 0`), zero negative-LMP or ambient exergy harvesting (`Phi = 0`).
- Mirrors a browser performing full DOM reflow + layout + paint on every 16.66 ms frame even when zero pixels changed.

### Iteration 1 — Manual 12-Knob Port-Hamiltonian `ExergyGate`
- Introduced Störmer-Verlet Port-Hamiltonian dynamics `dz/dt = (J(z) - R(S)) * gradH(z) + G * u_exergy`.
- Cut net energy by **51.82%** vs. baseline, but forced engineers and agents to hand-tune 12 coupled physics parameters (`surprise_threshold`, `steepness`, `idle_leak_ratio`, `recycle_gain`, `harvest_gain`, `dissipation_scale`, mass/stiffness/anharmonicity, etc.).
- Static thresholds drifted under bursty surprise workloads, capping stability at `46.26`.

### Iteration 2 — 1-Dial PI-Lyapunov `ExergyThermostat` (Simplicity Breakthrough)
- Replaced 12 manual parameters with a **1-dial** closed-loop controller (`createExergyGate({ mode: 'harvest' | 'balanced' | 'surge' })`).
- Uses an exponential moving average of gate activity plus PI integral feedback and a Lyapunov Hamiltonian energy guard (`H > 1.2`) to self-tune `surprise_threshold`, `recycle_gain`, and `harvest_gain` automatically.
- Improved net energy savings from `51.82%` to **`88.87%`** (`76.90%` reduction vs. Iteration 1) while boosting stability from `46.26` to **`65.79`**.

### Iteration 3 — Web-Anatomy Synthesis, Edge Gateway & Autonomous ADK Ecosystem
- Unified physics with browser pixel-pipeline analogies (`JS -> Style -> Layout -> Paint -> Composite` mapped to `Exergy Harvest -> Surprise-Diff -> Symplectic Recycle -> Equilibrium Relax -> Emit`) in the 4-mode `WebAnatomyLab`.
- Added Cloudflare Worker Edge API (`edge-api/worker.ts`) exposing `/v1/health`, `/v1/pricing` (`$0.0005 / 1K calls`), and `/v1/route`.
- Added Google ADK `aether_ecosystem_manager` (`aether_manager_agent/`) to continuously reward community modules, publish "Beat the Landauer Baseline" digests, explore arXiv thermodynamic AI literature, sweep `ExergyThermostat` Pareto tradeoffs, verify builds/tests, and seal SHA-256 release manifests.

## Live Browser Audit & Iteration 2 Studio Convergence (`1440px` & `390px`)

A live headless browser audit against `http://127.0.0.1:4173` (desktop `1440px` and mobile `390px`) verified zero console errors and surfaced five usability/consistency gaps that were resolved in Iteration 2:

| # | Iteration 1 Browser Audit Finding | Iteration 2 Resolution |
| :--- | :--- | :--- |
| 1 | **Header vs. Hero telemetry mismatch:** `HeaderNav` displayed `4.03e-12 J/bit · 92%` while `HeroSection` displayed `3.55e-12 · 92.9%` (and in `harvest`: `4.48e-13 · 99%` vs `-1.98e-12 · 100.0%`). | Unified telemetry computation in `src/App.tsx` from a single shared `ExergyThermostat` snapshot passed to both `HeaderNav` and `HeroSection` across `harvest`, `balanced`, and `surge`. |
| 2 | **Mobile `390px` header wrapping, Tab 4 SVG clipping & code overflow:** Header CTA/telemetry wrapped onto 3 lines, Tab 4 24h Grid-Exergy SVG used a fixed `580px` width overflowing narrow screens, and `<pre>` snippets clipped horizontally. | Added compact sticky mobile header styling (`white-space: nowrap` on `Ask Gemini`, condensed telemetry under `640px`), fluid `viewBox="0 0 640 280"` `100%`-width SVG in `WebAnatomyLab` Tab 4 (exposing the `11:00–14:00` negative-LMP window without horizontal scroll), and `.af-code-wrap` on short SDK/JSON snippets. |
| 3 | **High initial cognitive load (~32,000px scroll):** All 7 curriculum tiers and all 21 research atlas cards rendered expanded on first paint. | Made Tier 1 expanded by default with Tiers 2–7 as collapsible accordions (plus `Expand All / Collapse All` toggle) in `CurriculumAtlas.tsx`, and capped `ResearchLibrary.tsx` to 6 initial entries with a `Show all N sources` toggle (auto-expanding on search). |
| 4 | **Passive Simplicity Lab display:** `SimplicityLab.tsx` lacked an explicit interactive replay control and summary discovery callout. | Added a `Run Live Benchmark (Trial #N)` replay button with seed perturbation across 200-step trials and an explicit discovery callout contrasting `88.0%–94.6%` savings with 1 parameter vs. `51.1%–51.8%` with 12 parameters. |
| 5 | **Single-branch Ask Gemini Oracle routing:** `solveDeterministicPhysics` used an `if/else` chain that dropped secondary topics in multi-domain questions (e.g. Landauer + browser render-pipeline analogies). | Refactored `AskGeminiOracle.tsx` into composable multi-topic matchers synthesizing all matched physics metrics, web analogies, and verified citations in one combined response. |
