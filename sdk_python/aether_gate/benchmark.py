"""Deterministic 200-step benchmark for AetherFlow Python SDK."""

from __future__ import annotations

import argparse
import json
import math
from typing import Callable, Dict, List

from sdk_python.aether_gate.core import (
    BASELINE_JOULES_PER_BIT,
    LANDAUER_JOULES_PER_BIT,
    ExergyGate,
    ThermostatMode,
    create_exergy_gate,
)


def _mulberry32(seed: int) -> Callable[[], float]:
    state = seed & 0xFFFFFFFF

    def _next() -> float:
        nonlocal state
        state = (state + 0x6D2B79F5) & 0xFFFFFFFF
        t = ((state ^ (state >> 15)) * (1 | state)) & 0xFFFFFFFF
        t = (t + ((t ^ (t >> 7)) * (61 | t))) & 0xFFFFFFFF
        t = (t ^ (t >> 14)) & 0xFFFFFFFF
        return t / 4294967296.0

    return _next


def _compute_stability_score(
    step_samples: List[Dict[str, float]],
    baseline_step_joules: float,
) -> float:
    if not step_samples or baseline_step_joules <= 0.0:
        return 100.0

    peak = max(s["net_joules"] for s in step_samples)
    total = sum(s["net_joules"] for s in step_samples)
    quiet = [s["net_joules"] for s in step_samples if s["surprise"] < 0.2]

    peak_ratio = peak / baseline_step_joules
    mean_ratio = total / (len(step_samples) * baseline_step_joules)

    quiet_std_ratio = 0.0
    if len(quiet) > 1:
        q_mean = sum(quiet) / len(quiet)
        variance = sum((v - q_mean) ** 2 for v in quiet) / len(quiet)
        quiet_std_ratio = math.sqrt(variance) / baseline_step_joules

    instability_penalty = 0.6 * peak_ratio + 4.0 * quiet_std_ratio + 1.0 * mean_ratio
    return max(0.0, min(100.0, 100.0 / (1.0 + instability_penalty)))


def run_benchmark(
    steps: int = 200,
    seed: int = 42,
    mode: ThermostatMode = "balanced",
    bits_per_step: int = 1024,
) -> Dict[str, object]:
    """Run a deterministic 200-step benchmark comparing Baseline, Manual v1, and Thermostat v2."""
    n_steps = max(10, int(steps))
    rand = _mulberry32(seed)

    manual_v1 = ExergyGate(
        surprise_threshold=0.14,
        steepness=8.0,
        idle_leak_ratio=0.16,
        recycle_gain=0.24,
        harvest_gain=0.08,
        dissipation_scale=1.05,
        baseline_joules_per_bit=BASELINE_JOULES_PER_BIT,
    )
    thermostat_v2 = create_exergy_gate(mode=mode, baseline_joules_per_bit=BASELINE_JOULES_PER_BIT)

    baseline_samples: List[Dict[str, float]] = []
    v1_samples: List[Dict[str, float]] = []
    v2_samples: List[Dict[str, float]] = []
    step_series: List[Dict[str, float]] = []

    baseline_total_joules = 0.0
    baseline_total_bits = 0
    base_step_joules = bits_per_step * BASELINE_JOULES_PER_BIT

    for i in range(n_steps):
        is_burst = (i % 5 == 0) or (rand() < 0.06)
        surprise = (0.65 + rand() * 0.8) if is_burst else (0.02 + rand() * 0.09)
        ambient_flux = 0.12 + 0.18 * math.sin((i / n_steps) * math.pi)

        baseline_total_joules += base_step_joules
        baseline_total_bits += bits_per_step

        r1 = manual_v1.step(surprise=surprise, bits=bits_per_step, ambient_flux=ambient_flux)
        r2 = thermostat_v2.step(surprise=surprise, bits=bits_per_step, ambient_flux=ambient_flux)

        v1_net = max(0.0, float(r1["net_energy_joules"]))
        v2_net = max(0.0, float(r2["net_energy_joules"]))

        baseline_samples.append({"surprise": surprise, "net_joules": base_step_joules})
        v1_samples.append({"surprise": surprise, "net_joules": v1_net})
        v2_samples.append({"surprise": surprise, "net_joules": v2_net})

        step_series.append(
            {
                "step": float(i),
                "surprise": surprise,
                "ambient_flux": ambient_flux,
                "baseline_joules": base_step_joules,
                "iteration1_joules": v1_net,
                "iteration2_joules": v2_net,
            }
        )

    t1 = manual_v1.get_telemetry()
    t2 = thermostat_v2.get_telemetry()

    baseline_arm = {
        "id": "naive_dense",
        "label": "Baseline: Naive Dense AI",
        "knob_count": 0,
        "useful_bits": baseline_total_bits,
        "dissipated_joules": baseline_total_joules,
        "recycled_joules": 0.0,
        "harvested_joules": 0.0,
        "net_energy_joules": baseline_total_joules,
        "energy_per_bit_joules": baseline_total_joules / baseline_total_bits,
        "landauer_multiple": BASELINE_JOULES_PER_BIT / LANDAUER_JOULES_PER_BIT,
        "savings_vs_baseline_pct": 0.0,
        "stability_score": _compute_stability_score(baseline_samples, base_step_joules),
    }

    v1_arm = {
        "id": "manual_v1",
        "label": "Iteration 1: Manual 12-Knob Gate",
        "knob_count": 12,
        "useful_bits": int(t1["useful_bits"]),
        "dissipated_joules": t1["dissipated_joules"],
        "recycled_joules": t1["recycled_joules"],
        "harvested_joules": t1["harvested_joules"],
        "net_energy_joules": t1["net_energy_joules"],
        "energy_per_bit_joules": t1["net_energy_joules"] / max(1.0, t1["useful_bits"]),
        "landauer_multiple": t1["landauer_multiple"],
        "savings_vs_baseline_pct": t1["savings_pct"],
        "stability_score": _compute_stability_score(v1_samples, base_step_joules),
    }

    v2_arm = {
        "id": "thermostat_v2",
        "label": "Iteration 2: 1-Dial ExergyThermostat",
        "knob_count": 1,
        "useful_bits": int(t2["useful_bits"]),
        "dissipated_joules": t2["dissipated_joules"],
        "recycled_joules": t2["recycled_joules"],
        "harvested_joules": t2["harvested_joules"],
        "net_energy_joules": t2["net_energy_joules"],
        "energy_per_bit_joules": t2["net_energy_joules"] / max(1.0, t2["useful_bits"]),
        "landauer_multiple": t2["landauer_multiple"],
        "savings_vs_baseline_pct": t2["savings_pct"],
        "stability_score": _compute_stability_score(v2_samples, base_step_joules),
    }

    v2_vs_v1_pct = (
        ((v1_arm["net_energy_joules"] - v2_arm["net_energy_joules"]) / v1_arm["net_energy_joules"])
        * 100.0
        if v1_arm["net_energy_joules"] > 0.0
        else 0.0
    )

    return {
        "steps": n_steps,
        "seed": seed,
        "mode": mode,
        "baseline": baseline_arm,
        "iteration1": v1_arm,
        "iteration2": v2_arm,
        "savings_v1_vs_baseline_pct": v1_arm["savings_vs_baseline_pct"],
        "savings_v2_vs_baseline_pct": v2_arm["savings_vs_baseline_pct"],
        "v2_improvement_over_v1_pct": v2_vs_v1_pct,
        "knob_reduction_ratio": 12,
        "step_series": step_series,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Run AetherFlow 200-step exergy benchmark")
    parser.add_argument("--steps", type=int, default=200)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--mode", choices=("harvest", "balanced", "surge"), default="balanced")
    parser.add_argument("--json", action="store_true", help="Output compact JSON summary")
    args = parser.parse_args()

    report = run_benchmark(steps=args.steps, seed=args.seed, mode=args.mode)
    if args.json:
        summary = {k: v for k, v in report.items() if k != "step_series"}
        print(json.dumps(summary, indent=2))
        return

    print(f"AetherFlow Benchmark ({report['steps']} steps, mode={report['mode']})")
    for key in ("baseline", "iteration1", "iteration2"):
        arm = report[key]
        print(
            f"  - {arm['label']}: "
            f"net={arm['net_energy_joules']:.4e} J, "
            f"savings={arm['savings_vs_baseline_pct']:.2f}%, "
            f"stability={arm['stability_score']:.2f}, "
            f"knobs={arm['knob_count']}"
        )


if __name__ == "__main__":
    main()
