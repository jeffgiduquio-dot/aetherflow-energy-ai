/**
 * Port-Hamiltonian dynamics and Störmer-Verlet symplectic integrator:
 *   dz/dt = (J - R) * gradH(z) + G * u_exergy
 * where z = (q, p) and H(q, p) = p^2/(2m) + k*q^2/2 + alpha*q^4/4.
 */

export interface PhaseState {
  q: number;
  p: number;
  t?: number;
}

export interface HamiltonianParams {
  /** Effective inertial mass m > 0 (default 1.0). */
  mass?: number;
  /** Quadratic harmonic stiffness k >= 0 (default 1.0). */
  stiffness?: number;
  /** Quartic anharmonic stiffness alpha >= 0 (default 0.15). */
  anharmonicity?: number;
}

export interface PortHamiltonianConfig extends HamiltonianParams {
  /** Integration timestep dt > 0 (default 0.02). */
  dt?: number;
  /** Skew-symmetric interconnection gain J (default 1.0). */
  jGain?: number;
  /** Positive semi-definite dissipation R >= 0 (default 0.0). */
  damping?: number;
  /** Input port gain G on momentum channel (default 1.0). */
  gInput?: number;
  /** External exergy control input u_exergy (default 0.0). */
  uExergy?: number;
}

export interface HamiltonianStepResult {
  q: number;
  p: number;
  t: number;
  kinetic: number;
  potential: number;
  energy: number;
  dHdt: number;
}

export interface TrajectorySimulationResult {
  states: HamiltonianStepResult[];
  initialEnergy: number;
  finalEnergy: number;
  maxEnergyDrift: number;
  relativeEnergyDrift: number;
  isLyapunovMonotonic: boolean;
}

export interface PhaseFieldPoint {
  q: number;
  p: number;
  dq: number;
  dp: number;
  magnitude: number;
  energy: number;
}

export interface PhaseBounds {
  qMin: number;
  qMax: number;
  pMin: number;
  pMax: number;
}

interface ResolvedConfig {
  mass: number;
  stiffness: number;
  anharmonicity: number;
  dt: number;
  jGain: number;
  damping: number;
  gInput: number;
  uExergy: number;
}

function resolveConfig(config: PortHamiltonianConfig = {}): ResolvedConfig {
  const mass = config.mass ?? 1.0;
  const dt = config.dt ?? 0.02;
  if (!Number.isFinite(mass) || mass <= 0) {
    throw new RangeError(`mass must be > 0 (received ${mass})`);
  }
  if (!Number.isFinite(dt) || dt <= 0) {
    throw new RangeError(`dt must be > 0 (received ${dt})`);
  }
  return {
    mass,
    stiffness: config.stiffness ?? 1.0,
    anharmonicity: config.anharmonicity ?? 0.15,
    dt,
    jGain: config.jGain ?? 1.0,
    damping: Math.max(0, config.damping ?? 0.0),
    gInput: config.gInput ?? 1.0,
    uExergy: config.uExergy ?? 0.0,
  };
}

/** Computes potential energy V(q) = 0.5*k*q^2 + 0.25*alpha*q^4. */
export function computePotentialEnergy(q: number, params: HamiltonianParams = {}): number {
  const k = params.stiffness ?? 1.0;
  const alpha = params.anharmonicity ?? 0.15;
  return 0.5 * k * q * q + 0.25 * alpha * q * q * q * q;
}

/** Computes kinetic energy T(p) = 0.5*p^2/m. */
export function computeKineticEnergy(p: number, params: HamiltonianParams = {}): number {
  const m = params.mass ?? 1.0;
  return (0.5 * p * p) / m;
}

/** Computes total Hamiltonian H(q, p) = T(p) + V(q). */
export function computeHamiltonian(q: number, p: number, params: HamiltonianParams = {}): number {
  return computeKineticEnergy(p, params) + computePotentialEnergy(q, params);
}

/** Computes analytical gradient gradH(q, p) = [dH/dq, dH/dp]. */
export function computeGradient(
  q: number,
  p: number,
  params: HamiltonianParams = {},
): { dHq: number; dHp: number } {
  const m = params.mass ?? 1.0;
  const k = params.stiffness ?? 1.0;
  const alpha = params.anharmonicity ?? 0.15;
  return {
    dHq: k * q + alpha * q * q * q,
    dHp: p / m,
  };
}

function applyDissipativePortHalfStep(
  p: number,
  halfDt: number,
  mass: number,
  damping: number,
  forcing: number,
): number {
  if (damping === 0 && forcing === 0) {
    return p;
  }
  const gamma = damping / mass;
  if (gamma <= 1e-12) {
    return p + forcing * halfDt;
  }
  const decay = Math.exp(-gamma * halfDt);
  return p * decay + (forcing / gamma) * (1 - decay);
}

/**
 * Advances one step using Strang-split Störmer-Verlet symplectic integration.
 * When damping=0 and uExergy=0, reduces to the exact 2nd-order symplectic Störmer-Verlet map.
 */
export function stormerVerletStep(
  state: PhaseState,
  config: PortHamiltonianConfig = {},
): HamiltonianStepResult {
  const cfg = resolveConfig(config);
  const forcing = cfg.gInput * cfg.uExergy;
  const halfDt = 0.5 * cfg.dt;

  // 1. Half-step dissipative/port channel
  const pAfterHalfPort = applyDissipativePortHalfStep(
    state.p,
    halfDt,
    cfg.mass,
    cfg.damping,
    forcing,
  );

  // 2. Conservative Störmer-Verlet step
  const dV0 = cfg.stiffness * state.q + cfg.anharmonicity * state.q * state.q * state.q;
  const pMid = pAfterHalfPort - halfDt * cfg.jGain * dV0;
  const qNext = state.q + cfg.dt * cfg.jGain * (pMid / cfg.mass);
  const dV1 = cfg.stiffness * qNext + cfg.anharmonicity * qNext * qNext * qNext;
  const pConserv = pMid - halfDt * cfg.jGain * dV1;

  // 3. Second half-step dissipative/port channel
  const pNext = applyDissipativePortHalfStep(
    pConserv,
    halfDt,
    cfg.mass,
    cfg.damping,
    forcing,
  );

  const tNext = (state.t ?? 0) + cfg.dt;
  const kinetic = computeKineticEnergy(pNext, cfg);
  const potential = computePotentialEnergy(qNext, cfg);
  const energy = kinetic + potential;
  const dHp = pNext / cfg.mass;
  const dHdt = -cfg.damping * dHp * dHp + dHp * forcing;

  return {
    q: qNext,
    p: pNext,
    t: tNext,
    kinetic,
    potential,
    energy,
    dHdt,
  };
}

/**
 * Explicit forward Euler step for visual comparison against Störmer-Verlet energy drift.
 */
export function naiveEulerStep(
  state: PhaseState,
  config: PortHamiltonianConfig = {},
): HamiltonianStepResult {
  const cfg = resolveConfig(config);
  const { dHq, dHp } = computeGradient(state.q, state.p, cfg);
  const forcing = cfg.gInput * cfg.uExergy;

  const dq = cfg.jGain * dHp;
  const dp = -cfg.jGain * dHq - cfg.damping * dHp + forcing;

  const qNext = state.q + cfg.dt * dq;
  const pNext = state.p + cfg.dt * dp;
  const tNext = (state.t ?? 0) + cfg.dt;
  const kinetic = computeKineticEnergy(pNext, cfg);
  const potential = computePotentialEnergy(qNext, cfg);
  const dHpNext = pNext / cfg.mass;

  return {
    q: qNext,
    p: pNext,
    t: tNext,
    kinetic,
    potential,
    energy: kinetic + potential,
    dHdt: -cfg.damping * dHpNext * dHpNext + dHpNext * forcing,
  };
}

/**
 * Checks whether a Hamiltonian energy sequence decreases monotonically (within numerical tolerance).
 */
export function checkLyapunovMonotonicity(
  energies: readonly number[],
  tolerance: number = 1e-4,
): boolean {
  for (let i = 1; i < energies.length; i++) {
    if (energies[i] > energies[i - 1] + tolerance) {
      return false;
    }
  }
  return true;
}

/**
 * Simulates a Port-Hamiltonian trajectory for `steps` steps and summarizes energy conservation.
 */
export function simulateTrajectory(
  initialState: PhaseState,
  steps: number,
  config: PortHamiltonianConfig = {},
): TrajectorySimulationResult {
  const cfg = resolveConfig(config);
  const initialKinetic = computeKineticEnergy(initialState.p, cfg);
  const initialPotential = computePotentialEnergy(initialState.q, cfg);
  const initialEnergy = initialKinetic + initialPotential;
  const initialDHp = initialState.p / cfg.mass;

  const states: HamiltonianStepResult[] = [
    {
      q: initialState.q,
      p: initialState.p,
      t: initialState.t ?? 0,
      kinetic: initialKinetic,
      potential: initialPotential,
      energy: initialEnergy,
      dHdt: -cfg.damping * initialDHp * initialDHp + initialDHp * cfg.gInput * cfg.uExergy,
    },
  ];

  let maxEnergyDrift = 0;
  let current: PhaseState = { ...initialState, t: initialState.t ?? 0 };

  for (let i = 0; i < steps; i++) {
    const next = stormerVerletStep(current, cfg);
    states.push(next);
    const drift = Math.abs(next.energy - initialEnergy);
    if (drift > maxEnergyDrift) {
      maxEnergyDrift = drift;
    }
    current = next;
  }

  const finalEnergy = states[states.length - 1].energy;
  const denom = Math.max(1e-12, Math.abs(initialEnergy));
  const relativeEnergyDrift = maxEnergyDrift / denom;
  const isLyapunovMonotonic = checkLyapunovMonotonicity(states.map((s) => s.energy));

  return {
    states,
    initialEnergy,
    finalEnergy,
    maxEnergyDrift,
    relativeEnergyDrift,
    isLyapunovMonotonic,
  };
}

/**
 * Generates a 2D phase-space vector field grid for 60fps HTML5 Canvas visualization.
 */
export function samplePhaseField(
  gridSize: number,
  bounds: PhaseBounds,
  config: PortHamiltonianConfig = {},
): PhaseFieldPoint[] {
  const cfg = resolveConfig(config);
  const n = Math.max(2, Math.floor(gridSize));
  const points: PhaseFieldPoint[] = [];

  for (let iy = 0; iy < n; iy++) {
    const py = n === 1 ? 0.5 : iy / (n - 1);
    const p = bounds.pMin + py * (bounds.pMax - bounds.pMin);
    for (let ix = 0; ix < n; ix++) {
      const qx = n === 1 ? 0.5 : ix / (n - 1);
      const q = bounds.qMin + qx * (bounds.qMax - bounds.qMin);
      const { dHq, dHp } = computeGradient(q, p, cfg);
      const dq = cfg.jGain * dHp;
      const dp = -cfg.jGain * dHq - cfg.damping * dHp + cfg.gInput * cfg.uExergy;
      const magnitude = Math.hypot(dq, dp);
      const energy = computeHamiltonian(q, p, cfg);
      points.push({ q, p, dq, dp, magnitude, energy });
    }
  }

  return points;
}
