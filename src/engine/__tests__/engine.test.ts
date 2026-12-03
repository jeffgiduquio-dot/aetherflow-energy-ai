import { describe, it, expect } from 'vitest';
import {
  K_B,
  DEFAULT_TEMP_K,
  LANDAUER_JOULES_PER_BIT,
  landauerBound,
  CMOS_ENERGY_JOULES,
  PASSIVE_PRICING_TIERS,
} from '../constants';
import {
  computeHamiltonian,
  stormerVerletStep,
  simulateTrajectory,
  checkLyapunovMonotonicity,
  samplePhaseField,
} from '../hamiltonian';
import {
  ExergyGate,
  ExergyThermostat,
  createExergyGate,
  computeKLDivergence,
} from '../exergyGate';
import {
  get24HourGridProfile,
  simulateWorkloadShift,
  calculatePassiveEconomics,
} from '../gridArbitrage';
import { runBenchmark } from '../benchmark';

describe('constants', () => {
  it('defines exact SI Boltzmann constant and 300K Landauer bound', () => {
    expect(K_B).toBe(1.380649e-23);
    expect(DEFAULT_TEMP_K).toBe(300);
    const expectedLandauer = 1.380649e-23 * 300 * Math.LN2;
    expect(LANDAUER_JOULES_PER_BIT).toBeCloseTo(expectedLandauer, 30);
    expect(LANDAUER_JOULES_PER_BIT).toBeGreaterThan(2.87e-21);
    expect(LANDAUER_JOULES_PER_BIT).toBeLessThan(2.871e-21);
    expect(landauerBound(600)).toBeCloseTo(2 * LANDAUER_JOULES_PER_BIT, 30);
  });

  it('rejects non-positive temperature in landauerBound', () => {
    expect(() => landauerBound(0)).toThrow(RangeError);
    expect(() => landauerBound(-10)).toThrow(RangeError);
    expect(() => landauerBound(Number.NaN)).toThrow(RangeError);
  });

  it('exposes accurate CMOS and dense LLM reference energies and pricing tiers', () => {
    expect(CMOS_ENERGY_JOULES.INT8_MAC).toBe(0.2e-12);
    expect(CMOS_ENERGY_JOULES.SRAM_READ_32B).toBe(5e-12);
    expect(CMOS_ENERGY_JOULES.DRAM_READ_32B).toBe(640e-12);
    expect(CMOS_ENERGY_JOULES.DENSE_LLM_TOKEN).toBe(0.4);
    expect(PASSIVE_PRICING_TIERS.coreFreeUsd).toBe(0);
    expect(PASSIVE_PRICING_TIERS.enthusiastPassMonthlyUsd).toBe(1.99);
    expect(PASSIVE_PRICING_TIERS.apiPer1kCallsUsd).toBe(0.0005);
    expect(PASSIVE_PRICING_TIERS.fieldManualUsd).toBe(9);
  });
});

describe('hamiltonian Port-Hamiltonian Störmer-Verlet integrator', () => {
  it('conserves total energy within < 1e-3 relative drift over 500 steps when R=0 and u=0', () => {
    const initial = { q: 1.25, p: 0.75 };
    const sim = simulateTrajectory(initial, 500, {
      dt: 0.02,
      mass: 1.0,
      stiffness: 1.0,
      anharmonicity: 0.15,
      jGain: 1.0,
      damping: 0,
      uExergy: 0,
    });

    expect(sim.states).toHaveLength(501);
    expect(sim.relativeEnergyDrift).toBeLessThan(1e-3);
    expect(sim.maxEnergyDrift).toBeLessThan(1e-3);
  });

  it('exhibits Lyapunov energy monotonicity when R > 0 and u = 0', () => {
    const initial = { q: 1.5, p: 1.0 };
    const sim = simulateTrajectory(initial, 300, {
      dt: 0.02,
      mass: 1.0,
      stiffness: 1.0,
      anharmonicity: 0.15,
      jGain: 1.0,
      damping: 0.25,
      uExergy: 0,
    });

    expect(sim.isLyapunovMonotonic).toBe(true);
    expect(sim.finalEnergy).toBeLessThan(sim.initialEnergy * 0.5);
    expect(checkLyapunovMonotonicity(sim.states.map((s) => s.energy))).toBe(true);
  });

  it('injects exergy impulse through input port G when uExergy > 0', () => {
    const s0 = { q: 0, p: 0, t: 0 };
    const step = stormerVerletStep(s0, {
      dt: 0.05,
      damping: 0,
      uExergy: 2.0,
    });
    expect(step.energy).toBeGreaterThan(computeHamiltonian(0, 0));
    expect(step.p).toBeGreaterThan(0);
  });

  it('generates phase-space vector field samples for 60fps visualization', () => {
    const field = samplePhaseField(8, { qMin: -2, qMax: 2, pMin: -2, pMax: 2 });
    expect(field).toHaveLength(64);
    for (const pt of field) {
      expect(Number.isFinite(pt.dq)).toBe(true);
      expect(Number.isFinite(pt.dp)).toBe(true);
      expect(pt.energy).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('exergyGate & 1-Dial ExergyThermostat', () => {
  it('computes non-negative KL divergence and zero for identical distributions', () => {
    const p = [0.5, 0.3, 0.2];
    expect(computeKLDivergence(p, p)).toBeCloseTo(0, 10);
    expect(computeKLDivergence([0.9, 0.05, 0.05], [0.2, 0.4, 0.4])).toBeGreaterThan(0.5);
  });

  it('exhibits surprise-gated monotonicity: higher surprise yields higher dissipation', () => {
    const gateLow = new ExergyGate({ surpriseThreshold: 0.25 });
    const gateHigh = new ExergyGate({ surpriseThreshold: 0.25 });

    const low = gateLow.step({ surprise: 0.02, bits: 1024 });
    const high = gateHigh.step({ surprise: 1.5, bits: 1024 });

    expect(high.dissipatedJoules).toBeGreaterThan(low.dissipatedJoules);
    expect(low.gatedRatio).toBeGreaterThan(high.gatedRatio);
  });

  it('tracks full thermodynamic telemetry fields accurately', () => {
    const gate = createExergyGate({ mode: 'balanced' });
    gate.step({ surprise: 0.05, bits: 2048, ambientFlux: 0.3 });
    gate.step({ surprise: 0.9, bits: 2048, ambientFlux: 0.1 });

    const telemetry = gate.getTelemetry();
    expect(telemetry.usefulBits).toBe(4096);
    expect(telemetry.dissipatedJoules).toBeGreaterThan(0);
    expect(telemetry.recycledJoules).toBeGreaterThan(0);
    expect(telemetry.harvestedJoules).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(telemetry.netEnergyJoules)).toBe(true);
    expect(telemetry.landauerMultiple).toBeGreaterThan(1);
    expect(telemetry.savingsPct).toBeGreaterThan(0);
    expect(telemetry.savingsPct).toBeLessThanOrEqual(100);
  });

  it('1-dial ExergyThermostat achieves >= 65% savings across typical sparse-surprise stream', () => {
    const thermostat = createExergyGate({ mode: 'balanced' });
    expect(thermostat).toBeInstanceOf(ExergyThermostat);

    for (let i = 0; i < 120; i++) {
      const surprise = i % 5 === 0 ? 1.1 : 0.04;
      thermostat.step({ surprise, bits: 1024, ambientFlux: 0.2 });
    }

    const telemetry = thermostat.getTelemetry();
    expect(telemetry.savingsPct).toBeGreaterThanOrEqual(65);
  });

  it('adjusts internal parameters automatically across harvest, balanced, and surge modes', () => {
    const harvest = createExergyGate({ mode: 'harvest' });
    const surge = createExergyGate({ mode: 'surge' });

    const pHarvest = harvest.getAutoParameters();
    const pSurge = surge.getAutoParameters();

    expect(pHarvest.surpriseThreshold).toBeGreaterThan(pSurge.surpriseThreshold);
    expect(pHarvest.harvestGain).toBeGreaterThan(pSurge.harvestGain);
    expect(pSurge.dissipationScale).toBeGreaterThan(pHarvest.dissipationScale);
  });
});

describe('gridArbitrage & passive economics', () => {
  it('models 24-hour LMP with realistic negative-price midday surplus windows', () => {
    const profile = get24HourGridProfile();
    expect(profile).toHaveLength(24);

    const midday = profile.slice(11, 15);
    expect(midday.some((h) => h.lmpUsdPerMwh <= -15)).toBe(true);
    expect(midday.every((h) => h.isNegativePrice)).toBe(true);

    const evening = profile[19];
    expect(evening.lmpUsdPerMwh).toBeGreaterThan(50);
    expect(evening.carbonIntensityGPerKwh).toBeGreaterThan(midday[1].carbonIntensityGPerKwh);
  });

  it('reduces cost and CO2 while harvesting exergy when shifting flexible workloads', () => {
    const noShift = simulateWorkloadShift(0, 0.6, 1000);
    const fullShift = simulateWorkloadShift(1.0, 0.6, 1000);

    expect(noShift.costSavingsUsd).toBeCloseTo(0, 6);
    expect(fullShift.shiftedCostUsd).toBeLessThan(fullShift.baselineCostUsd);
    expect(fullShift.shiftedCo2Kg).toBeLessThan(fullShift.baselineCo2Kg);
    expect(fullShift.costSavingsPct).toBeGreaterThan(15);
    expect(fullShift.harvestedExergyKwh).toBeGreaterThan(0);
  });

  it('calculates passive micro-revenue tiers and break-even counts accurately', () => {
    const econ = calculatePassiveEconomics({
      supporters: 200,
      apiMillionCalls: 400,
      manualSales: 30,
      hostingCostUsd: 120,
    });

    // 200 * 1.99 = 398; 400M * ($0.0005 / 1K = $0.50 / 1M) = 200; 30 * 9 = 270; total = 868
    expect(econ.supporterRevenueUsd).toBeCloseTo(398, 2);
    expect(econ.apiRevenueUsd).toBeCloseTo(200, 2);
    expect(econ.manualRevenueUsd).toBeCloseTo(270, 2);
    expect(econ.grossMonthlyRevenueUsd).toBeCloseTo(868, 2);
    expect(econ.netMonthlyProfitUsd).toBeCloseTo(748, 2);
    expect(econ.breakEvenSupporters).toBe(Math.ceil(120 / 1.99));
    expect(econ.breakEvenApiMillionCalls).toBe(240);
    expect(econ.isProfitable).toBe(true);
  });
});

describe('benchmark (200-step deterministic comparison)', () => {
  it('verifies Iteration 2 ExergyThermostat achieves >= 65% savings vs Baseline and beats Iteration 1', () => {
    const report = runBenchmark(200);

    expect(report.steps).toBe(200);
    expect(report.stepSeries).toHaveLength(200);
    expect(report.savingsV2VsBaselinePct).toBeGreaterThanOrEqual(65);
    expect(report.iteration2.netEnergyJoules).toBeLessThan(report.iteration1.netEnergyJoules);
    expect(report.iteration2.knobCount).toBe(1);
    expect(report.iteration1.knobCount).toBe(12);
    expect(report.iteration2.stabilityScore).toBeGreaterThan(report.iteration1.stabilityScore);
  });
});
