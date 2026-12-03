"""AetherFlow zero-dependency Python SDK (Render-Frame Exergy Architecture)."""

from typing import Any

from sdk_python.aether_gate.core import (
    BASELINE_JOULES_PER_BIT,
    CMOS_ENERGY_JOULES,
    DEFAULT_TEMP_K,
    DENSE_LLM_TOKEN_JOULES,
    DRAM_READ_JOULES,
    FP16_MAC_JOULES,
    INT8_MAC_JOULES,
    K_B,
    LANDAUER_JOULES_PER_BIT,
    PASSIVE_PRICING_TIERS,
    SRAM_READ_JOULES,
    THERMOSTAT_MODES,
    ExergyGate,
    ExergyThermostat,
    ThermostatMode,
    calculate_passive_economics,
    check_lyapunov_monotonicity,
    compute_gradient,
    compute_hamiltonian,
    compute_kinetic_energy,
    compute_kl_divergence,
    compute_potential_energy,
    compute_state_delta_surprise,
    create_exergy_gate,
    get_24h_grid_profile,
    landauer_bound,
    simulate_trajectory,
    simulate_workload_shift,
    stormer_verlet_step,
)

__all__ = [
    "BASELINE_JOULES_PER_BIT",
    "CMOS_ENERGY_JOULES",
    "DEFAULT_TEMP_K",
    "DENSE_LLM_TOKEN_JOULES",
    "DRAM_READ_JOULES",
    "FP16_MAC_JOULES",
    "INT8_MAC_JOULES",
    "K_B",
    "LANDAUER_JOULES_PER_BIT",
    "PASSIVE_PRICING_TIERS",
    "SRAM_READ_JOULES",
    "THERMOSTAT_MODES",
    "ExergyGate",
    "ExergyThermostat",
    "ThermostatMode",
    "calculate_passive_economics",
    "check_lyapunov_monotonicity",
    "compute_gradient",
    "compute_hamiltonian",
    "compute_kinetic_energy",
    "compute_kl_divergence",
    "compute_potential_energy",
    "compute_state_delta_surprise",
    "create_exergy_gate",
    "get_24h_grid_profile",
    "landauer_bound",
    "run_benchmark",
    "simulate_trajectory",
    "simulate_workload_shift",
    "stormer_verlet_step",
]


def __getattr__(name: str) -> Any:
    if name == "run_benchmark":
        from sdk_python.aether_gate.benchmark import run_benchmark

        return run_benchmark
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
