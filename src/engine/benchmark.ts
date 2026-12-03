/**
 * Deterministic 200-step workload benchmark comparing:
 *  - Baseline: Naive Dense AI (no surprise gating, no recycling, flat grid draw)
 *  - Iteration 1: Manual 12-Knob AetherFlow (static physics config)
 *  - Iteration 2: Self-Tuning 1-Dial ExergyThermostat (balanced mode)
 */

import { BASELINE_JOULES_PER_BIT, ThermostatMode } from './constants';
import { ExergyGate, createExergyGate } from './exergyGate';

export interface BenchmarkArmResult {
  id: 'naive_dense' | 'manual_v1' | 'thermostat_v2';
  label: string;
  knobCount: number;
  usefulBits: number;
  dissipatedJoules: number;
  recycledJoules: number;
  harvestedJoules: number;
  netEnergyJoules: number;
  energyPerBitJoules: number;
  landauerMultiple: number;
  savingsVsBaselinePct: number;
  stabilityScore: number;
}

export interface BenchmarkStepSample {
  step: number;
  surprise: number;
  ambientFlux: number;
  baselineJoules: number;
  iteration1Joules: number;
  iteration2Joules: number;
}

export interface BenchmarkReport {
  steps: number;
  seed: number;
  mode: ThermostatMode;
  baseline: BenchmarkArmResult;
  iteration1: BenchmarkArmResult;
  iteration2: BenchmarkArmResult;
  savingsV1VsBaselinePct: number;
  savingsV2VsBaselinePct: number;
  v2ImprovementOverV1Pct: number;
  knobReductionRatio: number;
  stepSeries: BenchmarkStepSample[];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function computeStabilityScore(
  stepSamples: ReadonlyArray<{ surprise: number; netJoules: number }>,
  baselineStepJoules: number,
): number {
  if (stepSamples.length === 0 || baselineStepJoules <= 0) return 100;

  let peak = 0;
  let sum = 0;
  const quietValues: number[] = [];

  for (const s of stepSamples) {
    if (s.netJoules > peak) peak = s.netJoules;
    sum += s.netJoules;
    if (s.surprise < 0.2) {
      quietValues.push(s.netJoules);
    }
  }

  const peakRatio = peak / baselineStepJoules;
  const meanRatio = sum / (stepSamples.length * baselineStepJoules);

  let quietStdRatio = 0;
  if (quietValues.length > 1) {
    const qMean = quietValues.reduce((a, b) => a + b, 0) / quietValues.length;
    const variance =
      quietValues.reduce((a, b) => a + (b - qMean) ** 2, 0) / quietValues.length;
    quietStdRatio = Math.sqrt(variance) / baselineStepJoules;
  }

  const instabilityPenalty = 0.6 * peakRatio + 4.0 * quietStdRatio + 1.0 * meanRatio;
  return Math.max(0, Math.min(100, 100 / (1 + instabilityPenalty)));
}

/**
 * Runs a deterministic 200-step benchmark comparing Baseline, Manual 12-Knob v1,
 * and Self-Tuning 1-Dial ExergyThermostat v2.
 */
export function runBenchmark(
  steps: number = 200,
  options: { seed?: number; mode?: ThermostatMode; bitsPerStep?: number } = {},
): BenchmarkReport {
  const nSteps = Math.max(10, Math.floor(steps));
  const seed = options.seed ?? 42;
  const mode: ThermostatMode = options.mode ?? 'balanced';
  const bitsPerStep = options.bitsPerStep ?? 1024;

  const rand = mulberry32(seed);

  // Iteration 1: static manual 12-knob configuration (over-sensitive tau, lower recycle/harvest, higher static leak)
  const manualV1 = new ExergyGate({
    surpriseThreshold: 0.14,
    steepness: 8,
    idleLeakRatio: 0.16,
    recycleGain: 0.24,
    harvestGain: 0.08,
    dissipationScale: 1.05,
    baselineJoulesPerBit: BASELINE_JOULES_PER_BIT,
  });

  // Iteration 2: 1-dial PI-Lyapunov ExergyThermostat
  const thermostatV2 = createExergyGate({
    mode,
    baselineJoulesPerBit: BASELINE_JOULES_PER_BIT,
  });

  const baselineSamples: Array<{ surprise: number; netJoules: number }> = [];
  const v1Samples: Array<{ surprise: number; netJoules: number }> = [];
  const v2Samples: Array<{ surprise: number; netJoules: number }> = [];
  const stepSeries: BenchmarkStepSample[] = [];

  let baselineTotalJoules = 0;
  let baselineTotalBits = 0;

  for (let i = 0; i < nSteps; i++) {
    // Realistic workload: ~78% predictable context frames (S ~ 0.02..0.11), ~22% surprise bursts (S ~ 0.65..1.45)
    const isBurst = i % 5 === 0 || rand() < 0.06;
    const surprise = isBurst ? 0.65 + rand() * 0.8 : 0.02 + rand() * 0.09;
    const ambientFlux = 0.12 + 0.18 * Math.sin((i / nSteps) * Math.PI);

    const baseStepJoules = bitsPerStep * BASELINE_JOULES_PER_BIT;
    baselineTotalJoules += baseStepJoules;
    baselineTotalBits += bitsPerStep;

    const r1 = manualV1.step({ surprise, bits: bitsPerStep, ambientFlux });
    const r2 = thermostatV2.step({ surprise, bits: bitsPerStep, ambientFlux });

    const v1Net = Math.max(0, r1.netEnergyJoules);
    const v2Net = Math.max(0, r2.netEnergyJoules);

    baselineSamples.push({ surprise, netJoules: baseStepJoules });
    v1Samples.push({ surprise, netJoules: v1Net });
    v2Samples.push({ surprise, netJoules: v2Net });

    stepSeries.push({
      step: i,
      surprise,
      ambientFlux,
      baselineJoules: baseStepJoules,
      iteration1Joules: v1Net,
      iteration2Joules: v2Net,
    });
  }

  const t1 = manualV1.getTelemetry();
  const t2 = thermostatV2.getTelemetry();
  const baselineStepJoules = bitsPerStep * BASELINE_JOULES_PER_BIT;

  const baselineArm: BenchmarkArmResult = {
    id: 'naive_dense',
    label: 'Baseline: Naive Dense AI',
    knobCount: 0,
    usefulBits: baselineTotalBits,
    dissipatedJoules: baselineTotalJoules,
    recycledJoules: 0,
    harvestedJoules: 0,
    netEnergyJoules: baselineTotalJoules,
    energyPerBitJoules: baselineTotalJoules / baselineTotalBits,
    landauerMultiple: BASELINE_JOULES_PER_BIT / (1.380649e-23 * 300 * Math.LN2),
    savingsVsBaselinePct: 0,
    stabilityScore: computeStabilityScore(baselineSamples, baselineStepJoules),
  };

  const v1Arm: BenchmarkArmResult = {
    id: 'manual_v1',
    label: 'Iteration 1: Manual 12-Knob Gate',
    knobCount: 12,
    usefulBits: t1.usefulBits,
    dissipatedJoules: t1.dissipatedJoules,
    recycledJoules: t1.recycledJoules,
    harvestedJoules: t1.harvestedJoules,
    netEnergyJoules: t1.netEnergyJoules,
    energyPerBitJoules: t1.netEnergyJoules / t1.usefulBits,
    landauerMultiple: t1.landauerMultiple,
    savingsVsBaselinePct: t1.savingsPct,
    stabilityScore: computeStabilityScore(v1Samples, baselineStepJoules),
  };

  const v2Arm: BenchmarkArmResult = {
    id: 'thermostat_v2',
    label: 'Iteration 2: 1-Dial ExergyThermostat',
    knobCount: 1,
    usefulBits: t2.usefulBits,
    dissipatedJoules: t2.dissipatedJoules,
    recycledJoules: t2.recycledJoules,
    harvestedJoules: t2.harvestedJoules,
    netEnergyJoules: t2.netEnergyJoules,
    energyPerBitJoules: t2.netEnergyJoules / t2.usefulBits,
    landauerMultiple: t2.landauerMultiple,
    savingsVsBaselinePct: t2.savingsPct,
    stabilityScore: computeStabilityScore(v2Samples, baselineStepJoules),
  };

  const v2ImprovementOverV1Pct =
    v1Arm.netEnergyJoules > 0
      ? ((v1Arm.netEnergyJoules - v2Arm.netEnergyJoules) / v1Arm.netEnergyJoules) * 100
      : 0;

  return {
    steps: nSteps,
    seed,
    mode,
    baseline: baselineArm,
    iteration1: v1Arm,
    iteration2: v2Arm,
    savingsV1VsBaselinePct: v1Arm.savingsVsBaselinePct,
    savingsV2VsBaselinePct: v2Arm.savingsVsBaselinePct,
    v2ImprovementOverV1Pct,
    knobReductionRatio: 12,
    stepSeries,
  };
}
