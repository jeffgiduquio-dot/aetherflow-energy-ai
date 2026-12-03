/**
 * 24-hour Grid-Exergy negative-LMP arbitrage simulator and open-access passive economics model.
 */

import { PASSIVE_PRICING_TIERS, ThermostatMode } from './constants';

export interface GridHourPoint {
  hour: number;
  label: string;
  lmpUsdPerMwh: number;
  solarMw: number;
  windMw: number;
  renewableSharePct: number;
  carbonIntensityGPerKwh: number;
  isNegativePrice: boolean;
  recommendedMode: ThermostatMode;
}

export interface HourlyDispatchPoint {
  hour: number;
  label: string;
  baselineKwh: number;
  shiftedKwh: number;
  lmpUsdPerMwh: number;
  carbonIntensityGPerKwh: number;
}

export interface WorkloadShiftResult {
  shiftRatio: number;
  flexibleShare: number;
  dailyBaseKwh: number;
  baselineCostUsd: number;
  shiftedCostUsd: number;
  costSavingsUsd: number;
  costSavingsPct: number;
  baselineCo2Kg: number;
  shiftedCo2Kg: number;
  co2SavedKg: number;
  co2SavedPct: number;
  harvestedExergyKwh: number;
  hourlyDispatch: HourlyDispatchPoint[];
}

export interface PassiveEconomicsInput {
  supporters: number;
  apiMillionCalls: number;
  manualSales: number;
  hostingCostUsd: number;
}

export interface PassiveEconomicsResult {
  supporters: number;
  apiMillionCalls: number;
  manualSales: number;
  hostingCostUsd: number;
  supporterRevenueUsd: number;
  apiRevenueUsd: number;
  manualRevenueUsd: number;
  grossMonthlyRevenueUsd: number;
  netMonthlyProfitUsd: number;
  breakEvenSupporters: number;
  breakEvenApiMillionCalls: number;
  isProfitable: boolean;
}

const RAW_24H_GRID: ReadonlyArray<{
  lmp: number;
  solar: number;
  wind: number;
  carbon: number;
}> = [
  { lmp: 24, solar: 0, wind: 420, carbon: 240 },   // 00:00
  { lmp: 21, solar: 0, wind: 440, carbon: 225 },   // 01:00
  { lmp: 18, solar: 0, wind: 460, carbon: 215 },   // 02:00
  { lmp: 17, solar: 0, wind: 470, carbon: 210 },   // 03:00
  { lmp: 20, solar: 0, wind: 430, carbon: 230 },   // 04:00
  { lmp: 28, solar: 15, wind: 390, carbon: 270 },  // 05:00
  { lmp: 39, solar: 85, wind: 350, carbon: 310 },  // 06:00
  { lmp: 44, solar: 240, wind: 310, carbon: 285 }, // 07:00
  { lmp: 32, solar: 510, wind: 290, carbon: 215 }, // 08:00
  { lmp: 16, solar: 790, wind: 280, carbon: 145 }, // 09:00
  { lmp: 4, solar: 990, wind: 275, carbon: 105 },  // 10:00
  { lmp: -12, solar: 1140, wind: 285, carbon: 78 }, // 11:00 (negative LMP)
  { lmp: -18, solar: 1220, wind: 300, carbon: 65 }, // 12:00 (peak negative surplus)
  { lmp: -18, solar: 1190, wind: 310, carbon: 68 }, // 13:00 (peak negative surplus)
  { lmp: -14, solar: 1080, wind: 325, carbon: 82 }, // 14:00 (negative LMP)
  { lmp: 8, solar: 840, wind: 340, carbon: 130 },  // 15:00
  { lmp: 38, solar: 520, wind: 330, carbon: 220 }, // 16:00
  { lmp: 74, solar: 210, wind: 310, carbon: 345 }, // 17:00
  { lmp: 108, solar: 35, wind: 295, carbon: 435 }, // 18:00 (duck-curve ramp)
  { lmp: 118, solar: 0, wind: 290, carbon: 465 },  // 19:00 (evening peak)
  { lmp: 96, solar: 0, wind: 310, carbon: 420 },   // 20:00
  { lmp: 68, solar: 0, wind: 345, carbon: 360 },   // 21:00
  { lmp: 46, solar: 0, wind: 380, carbon: 305 },   // 22:00
  { lmp: 31, solar: 0, wind: 405, carbon: 265 },   // 23:00
];

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

/**
 * Returns a deterministic 24-hour grid LMP, solar/wind generation, and carbon intensity profile.
 */
export function get24HourGridProfile(_region: string = 'CAISO-SP15'): GridHourPoint[] {
  return RAW_24H_GRID.map((row, hour) => {
    const renewableTotal = row.solar + row.wind;
    const renewableSharePct = Math.min(100, Math.round((renewableTotal / 1550) * 100));
    const isNegativePrice = row.lmp < 0;
    const recommendedMode: ThermostatMode = isNegativePrice
      ? 'surge'
      : row.lmp >= 65
        ? 'harvest'
        : 'balanced';

    return {
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      lmpUsdPerMwh: row.lmp,
      solarMw: row.solar,
      windMw: row.wind,
      renewableSharePct,
      carbonIntensityGPerKwh: row.carbon,
      isNegativePrice,
      recommendedMode,
    };
  });
}

/**
 * Simulates shifting flexible AI compute workloads from high-LMP/high-carbon hours
 * into negative-LMP/high-renewable surplus windows.
 */
export function simulateWorkloadShift(
  shiftRatio: number,
  flexibleShare: number,
  dailyBaseKwh: number = 1000,
): WorkloadShiftResult {
  const ratio = clamp01(shiftRatio);
  const flex = clamp01(flexibleShare);
  const baseKwh = Math.max(0, dailyBaseKwh);

  const profile = get24HourGridProfile();
  const basePerHour = baseKwh / 24;

  // Compute inverse-price affinity weights favoring negative-LMP and low-carbon hours
  const maxLmp = Math.max(...profile.map((h) => h.lmpUsdPerMwh));
  const rawWeights = profile.map((h) => {
    const priceScore = Math.max(0.02, (maxLmp - h.lmpUsdPerMwh + (h.isNegativePrice ? 45 : 0)) ** 2);
    return h.isNegativePrice ? priceScore * 2.2 : priceScore;
  });
  const weightSum = rawWeights.reduce((acc, w) => acc + w, 0);

  const fixedPerHour = basePerHour * (1 - flex);
  const flexibleTotalKwh = baseKwh * flex;

  let baselineCostUsd = 0;
  let shiftedCostUsd = 0;
  let baselineCo2Kg = 0;
  let shiftedCo2Kg = 0;
  let harvestedExergyKwh = 0;

  const hourlyDispatch: HourlyDispatchPoint[] = profile.map((h, i) => {
    const baselineHourKwh = basePerHour;
    const targetFlexibleKwh = flexibleTotalKwh * (rawWeights[i] / weightSum);
    const actualFlexibleKwh =
      (1 - ratio) * (basePerHour * flex) + ratio * targetFlexibleKwh;
    const shiftedHourKwh = fixedPerHour + actualFlexibleKwh;

    // $/MWh -> $/kWh = lmp / 1000
    baselineCostUsd += baselineHourKwh * (h.lmpUsdPerMwh / 1000);
    shiftedCostUsd += shiftedHourKwh * (h.lmpUsdPerMwh / 1000);

    // gCO2/kWh -> kgCO2 = kWh * g / 1000
    baselineCo2Kg += (baselineHourKwh * h.carbonIntensityGPerKwh) / 1000;
    shiftedCo2Kg += (shiftedHourKwh * h.carbonIntensityGPerKwh) / 1000;

    if (h.isNegativePrice && shiftedHourKwh > baselineHourKwh) {
      harvestedExergyKwh += shiftedHourKwh - baselineHourKwh;
    }

    return {
      hour: h.hour,
      label: h.label,
      baselineKwh: baselineHourKwh,
      shiftedKwh: shiftedHourKwh,
      lmpUsdPerMwh: h.lmpUsdPerMwh,
      carbonIntensityGPerKwh: h.carbonIntensityGPerKwh,
    };
  });

  const costSavingsUsd = baselineCostUsd - shiftedCostUsd;
  const costSavingsPct =
    baselineCostUsd > 1e-9 ? (costSavingsUsd / baselineCostUsd) * 100 : 0;
  const co2SavedKg = baselineCo2Kg - shiftedCo2Kg;
  const co2SavedPct = baselineCo2Kg > 1e-9 ? (co2SavedKg / baselineCo2Kg) * 100 : 0;

  return {
    shiftRatio: ratio,
    flexibleShare: flex,
    dailyBaseKwh: baseKwh,
    baselineCostUsd,
    shiftedCostUsd,
    costSavingsUsd,
    costSavingsPct,
    baselineCo2Kg,
    shiftedCo2Kg,
    co2SavedKg,
    co2SavedPct,
    harvestedExergyKwh,
    hourlyDispatch,
  };
}

/**
 * Models ultra-cheap open-access passive micro-revenue tiers and break-even counts.
 */
export function calculatePassiveEconomics(
  input: PassiveEconomicsInput,
): PassiveEconomicsResult {
  const supporters = Math.max(0, Math.floor(input.supporters));
  const apiMillionCalls = Math.max(0, input.apiMillionCalls);
  const manualSales = Math.max(0, Math.floor(input.manualSales));
  const hostingCostUsd = Math.max(0, input.hostingCostUsd);

  // $0.0005 per 1K calls == $0.50 per 1M calls
  const usdPerMillionCalls = PASSIVE_PRICING_TIERS.apiPer1kCallsUsd * 1000;

  const supporterRevenueUsd =
    supporters * PASSIVE_PRICING_TIERS.enthusiastPassMonthlyUsd;
  const apiRevenueUsd = apiMillionCalls * usdPerMillionCalls;
  const manualRevenueUsd = manualSales * PASSIVE_PRICING_TIERS.fieldManualUsd;

  const grossMonthlyRevenueUsd =
    supporterRevenueUsd + apiRevenueUsd + manualRevenueUsd;
  const netMonthlyProfitUsd = grossMonthlyRevenueUsd - hostingCostUsd;

  const breakEvenSupporters =
    hostingCostUsd === 0
      ? 0
      : Math.ceil(hostingCostUsd / PASSIVE_PRICING_TIERS.enthusiastPassMonthlyUsd);
  const breakEvenApiMillionCalls =
    hostingCostUsd === 0 ? 0 : Math.ceil(hostingCostUsd / usdPerMillionCalls);

  return {
    supporters,
    apiMillionCalls,
    manualSales,
    hostingCostUsd,
    supporterRevenueUsd,
    apiRevenueUsd,
    manualRevenueUsd,
    grossMonthlyRevenueUsd,
    netMonthlyProfitUsd,
    breakEvenSupporters,
    breakEvenApiMillionCalls,
    isProfitable: netMonthlyProfitUsd >= 0,
  };
}
