/**
 * AetherFlow Render-Frame Exergy Gate & Iteration-2 1-Dial ExergyThermostat.
 */

import {
  BASELINE_JOULES_PER_BIT,
  LANDAUER_JOULES_PER_BIT,
  ThermostatMode,
} from './constants';
import { PhaseState, stormerVerletStep } from './hamiltonian';

export interface ExergyGateConfig {
  /** Surprise activation threshold tau (default 0.28). */
  surpriseThreshold?: number;
  /** Sigmoid gating steepness (default 14). */
  steepness?: number;
  /** Minimum baseline maintenance leak ratio (default 0.04). */
  idleLeakRatio?: number;
  /** Reversible momentum recycling gain J in [0, 0.9] (default 0.45). */
  recycleGain?: number;
  /** Ambient / negative-LMP exergy harvest gain Phi in [0, 1] (default 0.25). */
  harvestGain?: number;
  /** Overall dissipation scale factor R (default 1.0). */
  dissipationScale?: number;
  /** Baseline Joules per bit of naive dense compute (default 5e-11 J/bit). */
  baselineJoulesPerBit?: number;
}

export interface ExergyStepInput {
  /** Explicit scalar surprise S >= 0. If omitted, derived from KL(observed||predicted) or stateDelta. */
  surprise?: number;
  /** Observed probability/activation distribution for KL divergence surprise. */
  observed?: readonly number[];
  /** Predicted probability/activation distribution for KL divergence surprise. */
  predicted?: readonly number[];
  /** Scalar state change magnitude if distributions are not supplied. */
  stateDelta?: number;
  /** Useful information bits processed in this frame/step (default 1024). */
  bits?: number;
  /** Normalized ambient/surplus exergy flux in [0, 1] (default 0.15). */
  ambientFlux?: number;
}

export interface ExergyStepResult {
  surprise: number;
  gateActivation: number;
  gatedRatio: number;
  usefulBits: number;
  baselineJoules: number;
  dissipatedJoules: number;
  recycledJoules: number;
  harvestedJoules: number;
  netEnergyJoules: number;
  landauerMultiple: number;
  phaseState: PhaseState;
}

export interface ExergyTelemetry {
  steps: number;
  usefulBits: number;
  baselineJoules: number;
  dissipatedJoules: number;
  recycledJoules: number;
  harvestedJoules: number;
  netEnergyJoules: number;
  landauerMultiple: number;
  savingsPct: number;
}

export interface ThermostatAutoParameters {
  mode: ThermostatMode;
  surpriseThreshold: number;
  recycleGain: number;
  harvestGain: number;
  dissipationScale: number;
  targetActivity: number;
  activityEma: number;
  integralError: number;
  hamiltonianEnergy: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function normalizeDistribution(vec: readonly number[], eps: number): number[] {
  let sum = 0;
  const cleaned = vec.map((v) => {
    const safe = Number.isFinite(v) && v > 0 ? v : eps;
    sum += safe;
    return safe;
  });
  if (sum <= 0) {
    return cleaned.map(() => 1 / cleaned.length);
  }
  return cleaned.map((v) => v / sum);
}

/**
 * Computes KL divergence D_KL(observed || predicted) in nats (>= 0).
 */
export function computeKLDivergence(
  observed: readonly number[],
  predicted: readonly number[],
  epsilon: number = 1e-9,
): number {
  if (observed.length === 0 || observed.length !== predicted.length) {
    throw new RangeError('observed and predicted distributions must be non-empty and equal length');
  }
  const p = normalizeDistribution(observed, epsilon);
  const q = normalizeDistribution(predicted, epsilon);
  let kl = 0;
  for (let i = 0; i < p.length; i++) {
    kl += p[i] * Math.log(p[i] / q[i]);
  }
  return Math.max(0, kl);
}

/**
 * Computes surprise proxy S = 0.5 * (stateDelta / scale)^2.
 */
export function computeStateDeltaSurprise(stateDelta: number, scale: number = 1): number {
  const safeScale = Math.max(1e-6, Math.abs(scale));
  const ratio = stateDelta / safeScale;
  return 0.5 * ratio * ratio;
}

function resolveSurprise(input: ExergyStepInput): number {
  if (input.surprise !== undefined) {
    return Math.max(0, input.surprise);
  }
  if (input.observed && input.predicted) {
    return computeKLDivergence(input.observed, input.predicted);
  }
  if (input.stateDelta !== undefined) {
    return computeStateDeltaSurprise(input.stateDelta);
  }
  return 0;
}

/**
 * Full physics ExergyGate implementing surprise-gated dissipation R(S),
 * reversible Port-Hamiltonian recycling J, and ambient/grid harvest Phi.
 */
export class ExergyGate {
  protected surpriseThreshold: number;
  protected steepness: number;
  protected idleLeakRatio: number;
  protected recycleGain: number;
  protected harvestGain: number;
  protected dissipationScale: number;
  protected baselineJoulesPerBit: number;

  protected phaseState: PhaseState = { q: 0.4, p: 0.2, t: 0 };
  protected totalSteps = 0;
  protected totalBits = 0;
  protected totalBaselineJoules = 0;
  protected totalDissipatedJoules = 0;
  protected totalRecycledJoules = 0;
  protected totalHarvestedJoules = 0;

  constructor(config: ExergyGateConfig = {}) {
    this.surpriseThreshold = config.surpriseThreshold ?? 0.28;
    this.steepness = config.steepness ?? 14;
    this.idleLeakRatio = clamp(config.idleLeakRatio ?? 0.04, 0, 0.5);
    this.recycleGain = clamp(config.recycleGain ?? 0.45, 0, 0.9);
    this.harvestGain = clamp(config.harvestGain ?? 0.25, 0, 1.0);
    this.dissipationScale = Math.max(0.1, config.dissipationScale ?? 1.0);
    this.baselineJoulesPerBit = Math.max(
      LANDAUER_JOULES_PER_BIT * 10,
      config.baselineJoulesPerBit ?? BASELINE_JOULES_PER_BIT,
    );
  }

  /** Executes a single Render-Frame Exergy step and updates telemetry. */
  step(input: ExergyStepInput): ExergyStepResult {
    const surprise = resolveSurprise(input);
    const usefulBits = Math.max(1, input.bits ?? 1024);
    const ambientFlux = clamp(input.ambientFlux ?? 0.15, 0, 1);

    const logit = clamp(this.steepness * (surprise - this.surpriseThreshold), -40, 40);
    const gateActivation = 1 / (1 + Math.exp(-logit));
    const gatedRatio = 1 - gateActivation;

    const baselineJoules = usefulBits * this.baselineJoulesPerBit;
    const activeFraction =
      this.idleLeakRatio + (1 - this.idleLeakRatio) * gateActivation;
    const rawComputeJoules = baselineJoules * activeFraction * this.dissipationScale;

    // Reversible momentum recycling J retains phase-space energy instead of erasing bits
    const recycleFraction = clamp(
      this.recycleGain * (1 - 0.35 * gateActivation),
      0,
      0.85,
    );
    const recycledJoules = rawComputeJoules * recycleFraction;

    const minPhysicalHeat = usefulBits * LANDAUER_JOULES_PER_BIT;
    const dissipatedJoules = Math.max(minPhysicalHeat, rawComputeJoules - recycledJoules);

    // Ambient / grid harvest Phi during idle/low-surprise headroom
    const harvestedJoules =
      baselineJoules * this.harvestGain * ambientFlux * (1 - 0.7 * gateActivation);

    const netEnergyJoules = dissipatedJoules - harvestedJoules;
    const landauerMultiple = dissipatedJoules / minPhysicalHeat;

    // Advance underlying Port-Hamiltonian phase state
    const stepped = stormerVerletStep(this.phaseState, {
      dt: 0.02,
      jGain: 0.8 + this.recycleGain,
      damping: 0.15 + 0.65 * gateActivation,
      uExergy: surprise * 0.4,
    });
    this.phaseState = { q: stepped.q, p: stepped.p, t: stepped.t };

    this.totalSteps += 1;
    this.totalBits += usefulBits;
    this.totalBaselineJoules += baselineJoules;
    this.totalDissipatedJoules += dissipatedJoules;
    this.totalRecycledJoules += recycledJoules;
    this.totalHarvestedJoules += harvestedJoules;

    return {
      surprise,
      gateActivation,
      gatedRatio,
      usefulBits,
      baselineJoules,
      dissipatedJoules,
      recycledJoules,
      harvestedJoules,
      netEnergyJoules,
      landauerMultiple,
      phaseState: { ...this.phaseState },
    };
  }

  /** Returns aggregate thermodynamic telemetry since creation or last reset. */
  getTelemetry(): ExergyTelemetry {
    const netEnergyJoules = this.totalDissipatedJoules - this.totalHarvestedJoules;
    const minPhysicalHeat = Math.max(1, this.totalBits) * LANDAUER_JOULES_PER_BIT;
    const landauerMultiple =
      this.totalBits > 0 ? this.totalDissipatedJoules / minPhysicalHeat : 1;

    const effectiveCompute = Math.max(0, netEnergyJoules);
    const savingsPct =
      this.totalBaselineJoules > 0
        ? clamp(
            ((this.totalBaselineJoules - effectiveCompute) / this.totalBaselineJoules) * 100,
            0,
            100,
          )
        : 0;

    return {
      steps: this.totalSteps,
      usefulBits: this.totalBits,
      baselineJoules: this.totalBaselineJoules,
      dissipatedJoules: this.totalDissipatedJoules,
      recycledJoules: this.totalRecycledJoules,
      harvestedJoules: this.totalHarvestedJoules,
      netEnergyJoules,
      landauerMultiple,
      savingsPct,
    };
  }

  /** Resets accumulated telemetry and phase-space state. */
  reset(): void {
    this.phaseState = { q: 0.4, p: 0.2, t: 0 };
    this.totalSteps = 0;
    this.totalBits = 0;
    this.totalBaselineJoules = 0;
    this.totalDissipatedJoules = 0;
    this.totalRecycledJoules = 0;
    this.totalHarvestedJoules = 0;
  }
}

interface ModePreset {
  surpriseThreshold: number;
  recycleGain: number;
  harvestGain: number;
  dissipationScale: number;
  targetActivity: number;
}

const MODE_PRESETS: Record<ThermostatMode, ModePreset> = {
  harvest: {
    surpriseThreshold: 0.38,
    recycleGain: 0.58,
    harvestGain: 0.42,
    dissipationScale: 0.85,
    targetActivity: 0.16,
  },
  balanced: {
    surpriseThreshold: 0.28,
    recycleGain: 0.50,
    harvestGain: 0.28,
    dissipationScale: 0.95,
    targetActivity: 0.25,
  },
  surge: {
    surpriseThreshold: 0.14,
    recycleGain: 0.35,
    harvestGain: 0.12,
    dissipationScale: 1.15,
    targetActivity: 0.55,
  },
};

/**
 * Iteration-2 Simplicity Breakthrough: PI-Lyapunov self-tuning controller
 * requiring only a single human/AI dial (`mode: 'harvest' | 'balanced' | 'surge'`).
 */
export class ExergyThermostat extends ExergyGate {
  private mode: ThermostatMode;
  private targetActivity: number;
  private activityEma: number;
  private integralError = 0;
  private lastHamiltonianEnergy = 0.1;

  constructor(mode: ThermostatMode = 'balanced', baselineJoulesPerBit?: number) {
    const preset = MODE_PRESETS[mode];
    super({
      surpriseThreshold: preset.surpriseThreshold,
      steepness: 15,
      idleLeakRatio: 0.03,
      recycleGain: preset.recycleGain,
      harvestGain: preset.harvestGain,
      dissipationScale: preset.dissipationScale,
      baselineJoulesPerBit,
    });
    this.mode = mode;
    this.targetActivity = preset.targetActivity;
    this.activityEma = preset.targetActivity;
  }

  /** Switches the single mode dial and re-centers base presets. */
  setMode(mode: ThermostatMode): void {
    const preset = MODE_PRESETS[mode];
    this.mode = mode;
    this.surpriseThreshold = preset.surpriseThreshold;
    this.recycleGain = preset.recycleGain;
    this.harvestGain = preset.harvestGain;
    this.dissipationScale = preset.dissipationScale;
    this.targetActivity = preset.targetActivity;
    this.integralError = 0;
  }

  getMode(): ThermostatMode {
    return this.mode;
  }

  /**
   * Executes one frame and self-tunes internal (tau, J, Phi) via PI-Lyapunov feedback.
   */
  override step(input: ExergyStepInput): ExergyStepResult {
    const result = super.step(input);

    // Update EMA of gate activity and apply PI-Lyapunov control law
    this.activityEma = 0.85 * this.activityEma + 0.15 * result.gateActivation;
    const error = this.activityEma - this.targetActivity;
    this.integralError = clamp(this.integralError + error * 0.05, -0.5, 0.5);

    const preset = MODE_PRESETS[this.mode];
    const kp = 0.35;
    const ki = 0.18;
    const control = kp * error + ki * this.integralError;

    // Lyapunov energy guard based on phase state
    const hEnergy = 0.5 * (result.phaseState.q ** 2 + result.phaseState.p ** 2);
    this.lastHamiltonianEnergy = hEnergy;
    const lyapunovBoost = hEnergy > 1.2 ? 0.04 : 0;

    this.surpriseThreshold = clamp(
      preset.surpriseThreshold + control + lyapunovBoost,
      0.08,
      0.85,
    );
    this.recycleGain = clamp(preset.recycleGain + 0.12 * Math.max(0, error), 0.2, 0.82);
    this.harvestGain = clamp(preset.harvestGain - 0.1 * error, 0.05, 0.65);

    return result;
  }

  /** Inspects the self-tuned internal parameters (hidden behind the 1-dial API). */
  getAutoParameters(): ThermostatAutoParameters {
    return {
      mode: this.mode,
      surpriseThreshold: this.surpriseThreshold,
      recycleGain: this.recycleGain,
      harvestGain: this.harvestGain,
      dissipationScale: this.dissipationScale,
      targetActivity: this.targetActivity,
      activityEma: this.activityEma,
      integralError: this.integralError,
      hamiltonianEnergy: this.lastHamiltonianEnergy,
    };
  }

  override reset(): void {
    super.reset();
    this.setMode(this.mode);
    this.activityEma = this.targetActivity;
    this.lastHamiltonianEnergy = 0.1;
  }
}

/**
 * 3-line SDK entry point for AetherFlow:
 *   const gate = createExergyGate({ mode: 'balanced' });
 *   const res = gate.step({ surprise: 0.12, bits: 1024 });
 *   const stats = gate.getTelemetry();
 */
export function createExergyGate(
  options: { mode?: ThermostatMode; baselineJoulesPerBit?: number } = {},
): ExergyThermostat {
  return new ExergyThermostat(options.mode ?? 'balanced', options.baselineJoulesPerBit);
}
