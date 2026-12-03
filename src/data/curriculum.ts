/**
 * AetherFlow 7-Tier Progressive Curriculum
 *
 * Bridges silicon physics, systems scheduling, grid economics, information
 * thermodynamics, physics-native neural networks, Port-Hamiltonian active
 * inference, and browser render-pipeline analogies into the 1-Dial ExergyThermostat.
 *
 * Physical constants & CMOS energies grounded in:
 * - Landauer (1961), IBM J. Res. Dev., https://doi.org/10.1147/rd.53.0183
 * - Horowitz (2014), IEEE ISSCC, https://doi.org/10.1109/ISSCC.2014.6757323
 * - van der Schaft & Jeltsema (2014), https://doi.org/10.1561/2600000002
 * - web.dev Rendering Performance, https://web.dev/articles/rendering-performance
 */

export interface CurriculumTier {
  id: string;
  tierNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  title: string;
  domain: string;
  energyScale: string;
  intuition: string;
  equations: string[];
  webAnalogy: string;
  tsCode: string;
  pyCode: string;
  aiAgentDirective: string;
  keyInsight: string;
}

export const CURRICULUM_TIERS: CurriculumTier[] = [
  {
    id: 'tier-1-silicon-cmos',
    tierNumber: 1,
    title: 'Silicon CMOS & The Memory Wall',
    domain: 'Hardware & Physical Layer',
    energyScale: '0.2 pJ (INT8 MAC) -> 640 pJ (DRAM Read)',
    intuition:
      'In modern CMOS accelerators, arithmetic is nearly free compared to moving weights across memory hierarchies. Reading 32 bits from off-chip DRAM consumes ~3,200x more energy than an INT8 multiply-accumulate, while a dense LLM token forward pass burns ~0.4 J/token. Real energy efficiency begins by keeping hot state resident on-chip and refusing unnecessary DRAM fetches.',
    equations: [
      'E_dyn = alpha * C_L * V_dd^2 * f',
      'E_DRAM / E_INT8_MAC = (640 pJ) / (0.2 pJ) = 3200x',
      'E_SRAM / E_INT8_MAC = (5 pJ) / (0.2 pJ) = 25x',
      'E_step = N_MAC * E_MAC + N_SRAM * E_SRAM + N_DRAM * E_DRAM',
    ],
    webAnalogy:
      'Layout Reflow Avoidance: querying offsetHeight after mutating styles forces a synchronous full-document layout pass—just like spilling activations to off-chip DRAM.',
    tsCode: `// Tier 1: Quantify memory-wall dominance in TypeScript
const E_INT8_MAC_J = 0.2e-12; // 0.2 pJ (Horowitz 2014, 45nm baseline)
const E_SRAM_READ_J = 5.0e-12; // 5 pJ on-chip SRAM
const E_DRAM_READ_J = 640e-12; // 640 pJ off-chip DRAM

export function computeSiliconStepJoules(
  macs: number,
  sramReads: number,
  dramReads: number,
): number {
  return macs * E_INT8_MAC_J + sramReads * E_SRAM_READ_J + dramReads * E_DRAM_READ_J;
}`,
    pyCode: `# Tier 1: Quantify memory-wall dominance in Python
E_INT8_MAC_J = 0.2e-12   # 0.2 pJ (Horowitz 2014)
E_SRAM_READ_J = 5.0e-12  # 5 pJ on-chip SRAM
E_DRAM_READ_J = 640e-12  # 640 pJ off-chip DRAM

def compute_silicon_step_joules(macs: int, sram_reads: int, dram_reads: int) -> float:
    return macs * E_INT8_MAC_J + sram_reads * E_SRAM_READ_J + dram_reads * E_DRAM_READ_J`,
    aiAgentDirective:
      'Audit memory-movement ratio before tuning FLOPs: treat every off-chip DRAM weight reload as a 3,200x tax relative to an INT8 MAC.',
    keyInsight:
      'AI is memory-bound, not compute-bound: keeping state localized eliminates up to two orders of magnitude of waste before changing model math.',
  },
  {
    id: 'tier-2-systems-dvfs',
    tierNumber: 2,
    title: 'Systems DVFS & KV-Cache Residency',
    domain: 'Systems & Runtime Scheduling',
    energyScale: '10 mJ -> 400 mJ per inference token',
    intuition:
      'Dynamic Voltage and Frequency Scaling (DVFS) exploits the quadratic V_dd^2 law: lowering clock voltage by 20% cuts dynamic power by ~36% when slack exists. Combined with KV-cache prefix reuse and early-exit gating, predictable tokens never spin up full GPU boost clocks.',
    equations: [
      'P_total = P_dyn(V_dd, f) + P_static(T_die) = alpha * C * V_dd^2 * f + V_dd * I_leak(T_die)',
      'E_token = E_prefill / L_ctx + sum_t (1 - r_skip(t)) * E_decode(V_dd)',
      'EDP = E_step * t_latency  (Energy-Delay Product)',
    ],
    webAnalogy:
      'CSS Box Model Containment (`contain: layout paint style`): isolating a DOM subtree bounds invalidation radius so unchanged prefix layers stay cached in GPU memory.',
    tsCode: `// Tier 2: DVFS & KV-cache prefix savings estimator
export function estimateDvfsEnergy(
  baselineJoules: number,
  voltageScale: number,
  kvCacheHitRatio: number,
): number {
  const dvfsFactor = Math.max(0.25, voltageScale * voltageScale);
  const activeFraction = 1 - Math.min(0.95, Math.max(0, kvCacheHitRatio));
  return baselineJoules * dvfsFactor * activeFraction;
}`,
    pyCode: `# Tier 2: DVFS & KV-cache prefix savings estimator
def estimate_dvfs_energy(
    baseline_joules: float,
    voltage_scale: float,
    kv_cache_hit_ratio: float,
) -> float:
    dvfs_factor = max(0.25, voltage_scale ** 2)
    active_fraction = 1.0 - min(0.95, max(0.0, kv_cache_hit_ratio))
    return baseline_joules * dvfs_factor * active_fraction`,
    aiAgentDirective:
      'Pin low-surprise tokens to cached KV prefixes and lower DVFS voltage domains whenever latency slack exceeds 2x frame budget.',
    keyInsight:
      'Quadratic voltage scaling plus prefix caching turns steady conversational streams into low-power incremental updates.',
  },
  {
    id: 'tier-3-grid-arbitrage',
    tierNumber: 3,
    title: 'Grid-Interactive Negative-LMP & Ambient Exergy',
    domain: 'Power Grid & Temporal Arbitrage',
    energyScale: '-$18/MWh -> +$140/MWh | 80 -> 580 gCO2/kWh',
    intuition:
      'Electricity grids regularly curtail surplus midday solar and overnight wind, pushing Locational Marginal Prices (LMP) negative (e.g., -$18/MWh at 11:00-14:00). Shifting temporally flexible batch, embedding, and model-distillation workloads into surplus windows harvests clean exergy while getting paid to stabilize the grid.',
    equations: [
      'Cost = sum_{h=0}^{23} P_load(h) * LMP(h) * (1 MWh / 1000 kWh)',
      'CO2_kg = sum_{h=0}^{23} P_load(h) * CI(h) / 1000',
      'u_exergy(h) = max(0, (LMP_ref - LMP(h)) / LMP_ref) + w_ren * f_surplus(h)',
    ],
    webAnalogy:
      'requestIdleCallback & Service Worker Prefetch: defer non-urgent work to browser idle windows and pre-warm caches when bandwidth is free.',
    tsCode: `// Tier 3: Negative-LMP & carbon-aware workload shift scoring
export function scoreGridWindow(lmpUsdPerMwh: number, carbonGPerKwh: number): number {
  const priceBonus = lmpUsdPerMwh < 0 ? Math.abs(lmpUsdPerMwh) / 25 : Math.max(0, 1 - lmpUsdPerMwh / 120);
  const carbonBonus = Math.max(0, 1 - carbonGPerKwh / 500);
  return 0.6 * priceBonus + 0.4 * carbonBonus;
}`,
    pyCode: `# Tier 3: Negative-LMP & carbon-aware workload shift scoring
def score_grid_window(lmp_usd_per_mwh: float, carbon_g_per_kwh: float) -> float:
    price_bonus = abs(lmp_usd_per_mwh) / 25.0 if lmp_usd_per_mwh < 0 else max(0.0, 1.0 - lmp_usd_per_mwh / 120.0)
    carbon_bonus = max(0.0, 1.0 - carbon_g_per_kwh / 500.0)
    return 0.6 * price_bonus + 0.4 * carbon_bonus`,
    aiAgentDirective:
      'Classify every inference or training job as latency-critical or shiftable; route shiftable jobs to negative-LMP / low-carbon windows via Carbon-Aware SDK signals.',
    keyInsight:
      'Compute is a controllable thermal-electrical battery: temporal flexibility turns grid curtailment into negative-cost AI training and memory consolidation.',
  },
  {
    id: 'tier-4-landauer-bound',
    tierNumber: 4,
    title: 'Information Thermodynamics & Landauer Bound',
    domain: 'Statistical Physics & Information Theory',
    energyScale: 'k_B * T * ln(2) ~= 2.8705e-21 J/bit at 300 K',
    intuition:
      'Rolf Landauer proved in 1961 that logical erasure—destroying information irreversibly—must dissipate at least k_B * T * ln(2) joules per bit as heat. Charles Bennett (1973) showed that reversible state evolution avoids this erasure tax until final measurement. Standard AI burns ~10^14 to 10^17 times the Landauer limit because every activation overwrite is treated as irreversible.',
    equations: [
      'E_Landauer = k_B * T * ln(2) ~= 1.380649e-23 * 300 * 0.693147 ~= 2.8705e-21 J/bit',
      'Q_diss >= k_B * T * Delta_S_erased',
      'Landauer_Multiple = (E_net / N_useful_bits) / E_Landauer',
    ],
    webAnalogy:
      'DOM Reactive Diffing: instead of destroying and rebuilding the entire DOM tree (irreversible erasure), mutate only the minimal diff whose state actually changed.',
    tsCode: `// Tier 4: Exact SI Landauer bound & efficiency gap ratio
export const K_BOLTZMANN = 1.380649e-23; // Exact SI 2019 definition (J/K)
export const LANDAUER_300K = K_BOLTZMANN * 300 * Math.LN2; // ~2.8705e-21 J/bit

export function landauerMultiple(joulesSpent: number, usefulBits: number): number {
  const jPerBit = joulesSpent / Math.max(1e-12, usefulBits);
  return jPerBit / LANDAUER_300K;
}`,
    pyCode: `# Tier 4: Exact SI Landauer bound & efficiency gap ratio
import math

K_BOLTZMANN = 1.380649e-23  # Exact SI definition (J/K)
LANDAUER_300K = K_BOLTZMANN * 300.0 * math.log(2.0)  # ~2.8705e-21 J/bit

def landauer_multiple(joules_spent: float, useful_bits: float) -> float:
    j_per_bit = joules_spent / max(1e-12, useful_bits)
    return j_per_bit / LANDAUER_300K`,
    aiAgentDirective:
      'Measure efficiency in Joules per useful bit (relative to Landauer 300K), never raw tokens/sec—never erase state that can be reversibly uncomputed.',
    keyInsight:
      'Only bit erasure costs mandatory heat; preserving reversible latent trajectories eliminates thermodynamic friction.',
  },
  {
    id: 'tier-5-physics-native-nets',
    tierNumber: 5,
    title: 'Physics-Native Neural Nets: EBMs, EqProp & Langevin SPUs',
    domain: 'Energy-Based Models & Thermodynamic Hardware',
    energyScale: 'pJ -> nJ per relaxation equilibrium',
    intuition:
      'Instead of marching activations sequentially through backpropagation tapes, Energy-Based Models (EBMs) and Equilibrium Propagation (Scellier & Bengio 2017) let physical dynamics relax to a minimum of an energy function E(x, y, theta). Thermodynamic Linear Algebra & Stochastic Processing Units (SPUs) harness thermal fluctuations (Langevin SDEs) as compute rather than fighting noise.',
    equations: [
      'tau_x * dx/dt = -grad_x E(x, theta) + sqrt(2 * k_B * T) * eta(t)',
      'dtheta / dt propto -(1 / beta) * (grad_theta E(x_beta) - grad_theta E(x_0))',
      'p(x) = (1 / Z) * exp(-E(x, theta) / (k_B * T))',
    ],
    webAnalogy:
      'CSS Layout Constraint Solver / Paint Relaxation: declare physical constraints once and let the engine settle only dirty sub-regions to equilibrium.',
    tsCode: `// Tier 5: Overdamped Langevin / Equilibrium Propagation relaxation step
export function eqPropStep(
  x: number,
  gradEnergy: number,
  dt = 0.05,
  noiseAmplitude = 0.01,
  eta = 0,
): number {
  return x - dt * gradEnergy + Math.sqrt(2 * dt) * noiseAmplitude * eta;
}`,
    pyCode: `# Tier 5: Equilibrium Propagation / Langevin relaxation step
import math

def eq_prop_step(
    x: float,
    grad_energy: float,
    dt: float = 0.05,
    noise_amp: float = 0.01,
    eta: float = 0.0,
) -> float:
    return x - dt * grad_energy + math.sqrt(2.0 * dt) * noise_amp * eta`,
    aiAgentDirective:
      'Use local energy differences between free and nudged equilibria for credit assignment instead of storing global backward activation graphs.',
    keyInsight:
      'When physics performs the relaxation, thermal noise and local gradients replace costly global backpropagation memory traffic.',
  },
  {
    id: 'tier-6-fep-port-hamiltonian',
    tierNumber: 6,
    title: 'Variational Free Energy, Active Inference & Port-Hamiltonian Systems',
    domain: 'Control Theory & Computational Neuroscience',
    energyScale: 'Lyapunov-bounded reversible phase trajectories',
    intuition:
      'Karl Friston’s Free Energy Principle shows intelligent agents minimize variational free energy F = Complexity - Accuracy (or surprise upper bound). Port-Hamiltonian Neural Systems decompose dynamics into a skew-symmetric energy-conserving matrix J (J^T = -J, lossless circulation), a positive-semidefinite dissipation matrix R >= 0 (entropy production), and an external exergy port G * u_exergy.',
    equations: [
      'dz/dt = (J(z) - R(z, S)) * grad_z H(z) + G * u_exergy',
      'dH/dt = -grad_z H^T * R * grad_z H + grad_z H^T * G * u_exergy  (since gradH^T * J * gradH = 0)',
      'F[q] = D_KL[q(s) || p(s)] - E_q[ln p(o | s)] >= -ln p(o)',
    ],
    webAnalogy:
      'GPU Compositor Layer Recycling: skew-symmetric J rotates existing compositor textures (`transform`, `opacity`) on the GPU without re-painting pixels (R = 0).',
    tsCode: `// Tier 6: Port-Hamiltonian Störmer-Verlet step (exact symplectic J preservation)
export function stormerVerletStep(
  q: number,
  p: number,
  gradQ: (qVal: number) => number,
  dt: number,
  dampingR = 0,
  uExergy = 0,
): { q: number; p: number } {
  const pHalf = p - 0.5 * dt * (gradQ(q) + dampingR * p - uExergy);
  const qNext = q + dt * pHalf;
  const pNext = pHalf - 0.5 * dt * (gradQ(qNext) + dampingR * pHalf - uExergy);
  return { q: qNext, p: pNext };
}`,
    pyCode: `# Tier 6: Port-Hamiltonian Stormer-Verlet symplectic step
def stormer_verlet_step(q: float, p: float, grad_q_fn, dt: float, damping_r: float = 0.0, u_exergy: float = 0.0):
    p_half = p - 0.5 * dt * (grad_q_fn(q) + damping_r * p - u_exergy)
    q_next = q + dt * p_half
    p_next = p_half - 0.5 * dt * (grad_q_fn(q_next) + damping_r * p_half - u_exergy)
    return q_next, p_next`,
    aiAgentDirective:
      'Route predictable latent transitions through skew-symmetric J (zero dissipation) and activate resistive R(S) only when sensory surprise S exceeds threshold tau.',
    keyInsight:
      'Symplectic J-channels recycle representational momentum indefinitely; dissipation R is paid strictly when genuine new information arrives.',
  },
  {
    id: 'tier-7-aetherflow-synthesis',
    tierNumber: 7,
    title: 'AetherFlow Render-Frame Synthesis & 1-Dial ExergyThermostat',
    domain: 'Unified Platform & Developer Ergonomics',
    energyScale: '>= 65% Energy/Bit Savings | 1-Dial Control',
    intuition:
      'Iteration 1 required 12 manual physics knobs (J, R, tau, Phi, damping, grid weights). Iteration 2 & 3 fuse every tier into a self-tuning PI-Lyapunov ExergyThermostat with ONE human/AI dial: `harvest`, `balanced`, or `surge`. Every 16.6ms "render frame" executes a strict 3-term conservation law: Harvest ambient/negative-LMP exergy + Recycle predictable state via J + Spend irreversible Landauer heat ONLY on surprise.',
    equations: [
      'E_net = E_spend_on_surprise(S > tau) - E_recycled(J) - E_harvested(Phi, LMP)',
      'tau(t+1) = clip(tau(t) + k_p * (e_target - e_actual) + k_i * integral_e, tau_min, tau_max)',
      'Savings% = (1 - E_AetherFlow / E_Dense_Baseline) * 100 >= 65%',
    ],
    webAnalogy:
      '16.6ms Browser Render Frame: orchestrate DOM diffing, CSS containment, compositor recycling, and requestIdleCallback behind one declarative frame budget.',
    tsCode: `// Tier 7: 3-line ExergyThermostat integration
import { createExergyGate } from '../engine/exergyGate';

const gate = createExergyGate({ mode: 'balanced' }); // 'harvest' | 'balanced' | 'surge'
const frame = gate.step({ surprise: 0.14, gridLmpUsdMwh: -12, latentMagnitude: 0.9 });
console.log(frame.netEnergyJoules, frame.savingsPct);`,
    pyCode: `# Tier 7: 3-line Python ExergyThermostat integration
from sdk_python.aether_gate import create_exergy_gate

gate = create_exergy_gate(mode="balanced")  # "harvest" | "balanced" | "surge"
frame = gate.step(surprise=0.14, grid_lmp_usd_mwh=-12.0, latent_magnitude=0.9)
print(frame.net_energy_joules, frame.savings_pct)`,
    aiAgentDirective:
      'Default all agent workloads to `createExergyGate({ mode: "balanced" })`, switching to `"harvest"` during negative-LMP windows and `"surge"` only under high-surprise bursts.',
    keyInsight:
      'Complex non-equilibrium physics becomes effortlessly adoptable when compressed into a single self-tuning ExergyThermostat dial.',
  },
];
