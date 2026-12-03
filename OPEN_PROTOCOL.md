# AetherFlow Open Exergy Protocol (AOEP v1.0)

## Purpose

The **AetherFlow Open Exergy Protocol (AOEP)** defines a lightweight, open standard for **Thermodynamic AI Routing**—enabling models, edge workers, and autonomous agents to measure, recycle, and harvest energy per compute frame instead of burning flat CMOS power on redundant inference.

## 1. Fundamental Physical Invariants

- **Boltzmann Constant:** $k_B = 1.380649 \times 10^{-23}\ \text{J/K}$
- **Landauer Erasure Bound ($T = 300\ \text{K}$):**
  $$E_L = k_B T \ln 2 \approx 2.8705 \times 10^{-21}\ \text{J/bit}$$
- **Port-Hamiltonian State Evolution:**
  $$\frac{dz}{dt} = \bigl(J(z) - R(S)\bigr)\nabla H(z) + G\,u_{\text{exergy}}$$
  where:
  - $z = (q, p)$ is the canonical generalized coordinate/momentum pair,
  - $H(q, p)$ is the total Hamiltonian energy (bounded below, Lyapunov-monotone when $u=0$),
  - $J = -J^\top$ is the skew-symmetric **reversible recycling** interconnection matrix,
  - $R(S) \succeq 0$ is the **surprise-gated dissipation** operator ($S = \text{KL}(p_{\text{post}} \| p_{\text{prior}})$ or normalized state delta),
  - $u_{\text{exergy}}$ is the **ambient & negative-LMP grid harvest** injection ($\Phi$).

## 2. Three-Term Frame Conservation Law

Every inference or agent render frame obeys the open accounting identity:

$$E_{\text{net}} = E_{\text{dissipated}}(S) - E_{\text{recycled}}(J) - E_{\text{harvested}}(\Phi)$$

1. **Harvest ($\Phi$):** Shift non-urgent batches into negative-LMP solar/wind surplus windows (`-$18/MWh` to `$0/MWh`) or scavenge idle thermal/memory slack.
2. **Recycle ($J$):** Preserve momentum $p$ via symplectic Störmer-Verlet integration and KV/state-cache reuse—analogous to GPU compositor layer recycling in browser engines.
3. **Spend Only on Surprise ($R(S)$):** Skip full compute ("dirty-rect skip") when surprise $S < \tau$; pay Landauer/CMOS dissipation only where information genuinely changes.

## 3. One-Dial `ExergyThermostat` Interface

While raw physics exposes `(J, R, tau, Phi)`, AOEP standardizes a single human/AI-ergonomic dial:

| Mode | Target Regime | Ideal Workload |
| :--- | :--- | :--- |
| `harvest` | Aggressive dirty-rect skipping, high recycling, maximum idle/grid harvest | Batch indexing, overnight embeddings, ambient telemetry |
| `balanced` | PI-Lyapunov self-tuning equilibrium (`>= 65%` savings vs dense baseline) | General interactive LLM/agent inference & web APIs |
| `surge` | Low threshold $\tau$ for high-surprise bursts while retaining symplectic reuse | Real-time coding, critical diagnostics, volatile streams |

## 4. Wire Format (`POST /v1/route`)

### Request JSON
```json
{
  "mode": "balanced",
  "surprise": 0.34,
  "tokens": 512,
  "gridPriceUsdPerMwh": -12.0,
  "flexibleShare": 0.6
}
```

### Response JSON
```json
{
  "protocol": "AOEP/1.0",
  "mode": "balanced",
  "decision": "COMPUTE_PARTIAL_RECYCLE",
  "skipCompute": false,
  "telemetry": {
    "baselineJoules": 204.8,
    "netEnergyJoules": 57.344,
    "savingsPct": 72.0,
    "recycledJoules": 108.544,
    "harvestedJoules": 18.432,
    "dissipatedJoules": 20.48,
    "landauerMultiple": 7.13e18
  }
}
```

## 5. Community Module Interchange Schema

Open-source modules registered in `src/data/communityModules.json` use:
`{ id, name, author, handle, category, targetDomain, surpriseThreshold, recycleRatio, harvestWeight, estimatedSavingsPct, description, license }`.

All compliant modules are eligible for deterministic XP, tier progression, and micro-bounty ledger tracking via `aether_manager_agent`.
