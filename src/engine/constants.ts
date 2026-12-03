/**
 * Physical, silicon CMOS, and open-access economic constants for AetherFlow.
 */

/** Exact 2019 SI Boltzmann constant (J/K). */
export const K_B = 1.380649e-23;

/** Standard ambient silicon/datacenter reference temperature (K). */
export const DEFAULT_TEMP_K = 300;

/** Landauer minimum heat dissipation per erased bit at 300 K (J/bit). */
export const LANDAUER_JOULES_PER_BIT = K_B * DEFAULT_TEMP_K * Math.LN2;

/** Individual CMOS operation energy constants (Joules). */
export const INT8_MAC_JOULES = 0.2e-12;
export const FP16_MAC_JOULES = 1.1e-12;
export const SRAM_READ_JOULES = 5e-12;
export const DRAM_READ_JOULES = 640e-12;
export const DENSE_LLM_TOKEN_JOULES = 0.4;

/** Structured CMOS & dense AI inference energy reference table (Joules). */
export const CMOS_ENERGY_JOULES = {
  INT8_MAC: INT8_MAC_JOULES,
  FP16_MAC: FP16_MAC_JOULES,
  SRAM_READ_32B: SRAM_READ_JOULES,
  DRAM_READ_32B: DRAM_READ_JOULES,
  DENSE_LLM_TOKEN: DENSE_LLM_TOKEN_JOULES,
} as const;

/** Baseline dense silicon energy per processed information bit (50 pJ/bit). */
export const BASELINE_JOULES_PER_BIT = 5e-11;

/** Single-dial modes supported by the Iteration-2 ExergyThermostat. */
export type ThermostatMode = 'harvest' | 'balanced' | 'surge';

/** Valid list of thermostat modes. */
export const THERMOSTAT_MODES: readonly ThermostatMode[] = [
  'harvest',
  'balanced',
  'surge',
] as const;

/** Ultra-cheap public access & passive micro-revenue tiers (USD). */
export const PASSIVE_PRICING_TIERS = {
  coreFreeUsd: 0,
  enthusiastPassMonthlyUsd: 1.99,
  apiPer1kCallsUsd: 0.0005,
  fieldManualUsd: 9,
} as const;

/**
 * Computes the Landauer thermodynamic erasure limit (k_B * T * ln(2)) at temperature `tempK`.
 * @throws {RangeError} When `tempK` is non-finite or <= 0.
 */
export function landauerBound(tempK: number = DEFAULT_TEMP_K): number {
  if (!Number.isFinite(tempK) || tempK <= 0) {
    throw new RangeError(`Temperature must be a positive finite number (received ${tempK})`);
  }
  return K_B * tempK * Math.LN2;
}
