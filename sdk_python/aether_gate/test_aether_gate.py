import unittest

from sdk_python.aether_gate.core import (
    K_B,
    DEFAULT_TEMP_K,
    LANDAUER_JOULES_PER_BIT,
    CMOS_ENERGY_JOULES,
    PASSIVE_PRICING_TIERS,
    landauer_bound,
    compute_hamiltonian,
    stormer_verlet_step,
    simulate_trajectory,
    check_lyapunov_monotonicity,
    compute_kl_divergence,
    ExergyGate,
    ExergyThermostat,
    create_exergy_gate,
    get_24h_grid_profile,
    simulate_workload_shift,
    calculate_passive_economics,
)
from sdk_python.aether_gate.benchmark import run_benchmark


class TestAetherGateConstants(unittest.TestCase):
    def test_landauer_bound_at_300k(self) -> None:
        self.assertEqual(K_B, 1.380649e-23)
        self.assertEqual(DEFAULT_TEMP_K, 300.0)
        self.assertGreater(LANDAUER_JOULES_PER_BIT, 2.87e-21)
        self.assertLess(LANDAUER_JOULES_PER_BIT, 2.871e-21)
        self.assertAlmostEqual(landauer_bound(600.0), 2.0 * LANDAUER_JOULES_PER_BIT, places=30)

    def test_invalid_temperature_raises(self) -> None:
        with self.assertRaises(ValueError):
            landauer_bound(0.0)
        with self.assertRaises(ValueError):
            landauer_bound(-5.0)

    def test_cmos_and_pricing_constants(self) -> None:
        self.assertEqual(CMOS_ENERGY_JOULES["INT8_MAC"], 0.2e-12)
        self.assertEqual(CMOS_ENERGY_JOULES["SRAM_READ_32B"], 5e-12)
        self.assertEqual(CMOS_ENERGY_JOULES["DRAM_READ_32B"], 640e-12)
        self.assertEqual(CMOS_ENERGY_JOULES["DENSE_LLM_TOKEN"], 0.4)
        self.assertEqual(PASSIVE_PRICING_TIERS["enthusiast_pass_monthly_usd"], 1.99)
        self.assertEqual(PASSIVE_PRICING_TIERS["api_per_1k_calls_usd"], 0.0005)
        self.assertEqual(PASSIVE_PRICING_TIERS["field_manual_usd"], 9.0)


class TestHamiltonianIntegrator(unittest.TestCase):
    def test_symplectic_energy_conservation_500_steps(self) -> None:
        sim = simulate_trajectory(
            {"q": 1.25, "p": 0.75},
            steps=500,
            dt=0.02,
            damping=0.0,
            u_exergy=0.0,
        )
        self.assertEqual(len(sim["states"]), 501)
        self.assertLess(sim["relative_energy_drift"], 1e-3)
        self.assertLess(sim["max_energy_drift"], 1e-3)

    def test_lyapunov_monotonicity_under_dissipation(self) -> None:
        sim = simulate_trajectory(
            {"q": 1.5, "p": 1.0},
            steps=300,
            dt=0.02,
            damping=0.25,
            u_exergy=0.0,
        )
        self.assertTrue(sim["is_lyapunov_monotonic"])
        self.assertLess(sim["final_energy"], sim["initial_energy"] * 0.5)
        energies = [s["energy"] for s in sim["states"]]
        self.assertTrue(check_lyapunov_monotonicity(energies))

    def test_exergy_input_port(self) -> None:
        step = stormer_verlet_step({"q": 0.0, "p": 0.0, "t": 0.0}, dt=0.05, damping=0.0, u_exergy=2.0)
        self.assertGreater(step["energy"], compute_hamiltonian(0.0, 0.0))
        self.assertGreater(step["p"], 0.0)


class TestExergyGateAndThermostat(unittest.TestCase):
    def test_kl_divergence(self) -> None:
        p = [0.5, 0.3, 0.2]
        self.assertAlmostEqual(compute_kl_divergence(p, p), 0.0, places=10)
        self.assertGreater(compute_kl_divergence([0.9, 0.05, 0.05], [0.2, 0.4, 0.4]), 0.5)

    def test_surprise_gating_monotonicity(self) -> None:
        gate_low = ExergyGate(surprise_threshold=0.25)
        gate_high = ExergyGate(surprise_threshold=0.25)
        low = gate_low.step(surprise=0.02, bits=1024)
        high = gate_high.step(surprise=1.5, bits=1024)
        self.assertGreater(high["dissipated_joules"], low["dissipated_joules"])
        self.assertGreater(low["gated_ratio"], high["gated_ratio"])

    def test_one_dial_thermostat_savings_ge_65_pct(self) -> None:
        thermostat = create_exergy_gate(mode="balanced")
        self.assertIsInstance(thermostat, ExergyThermostat)
        for i in range(120):
            surprise = 1.1 if i % 5 == 0 else 0.04
            thermostat.step(surprise=surprise, bits=1024, ambient_flux=0.2)
        telemetry = thermostat.get_telemetry()
        self.assertEqual(telemetry["useful_bits"], 120 * 1024)
        self.assertGreaterEqual(telemetry["savings_pct"], 65.0)
        self.assertGreater(telemetry["landauer_multiple"], 1.0)


class TestGridArbitrageAndEconomics(unittest.TestCase):
    def test_negative_lmp_midday_window(self) -> None:
        profile = get_24h_grid_profile()
        self.assertEqual(len(profile), 24)
        midday = profile[11:15]
        self.assertTrue(any(h["lmp_usd_per_mwh"] <= -15.0 for h in midday))
        self.assertTrue(all(h["is_negative_price"] for h in midday))

    def test_workload_shift_savings(self) -> None:
        full_shift = simulate_workload_shift(shift_ratio=1.0, flexible_share=0.6, daily_base_kwh=1000.0)
        self.assertLess(full_shift["shifted_cost_usd"], full_shift["baseline_cost_usd"])
        self.assertLess(full_shift["shifted_co2_kg"], full_shift["baseline_co2_kg"])
        self.assertGreater(full_shift["cost_savings_pct"], 15.0)
        self.assertGreater(full_shift["harvested_exergy_kwh"], 0.0)

    def test_passive_economics_math(self) -> None:
        econ = calculate_passive_economics(
            supporters=200,
            api_million_calls=400.0,
            manual_sales=30,
            hosting_cost_usd=120.0,
        )
        self.assertAlmostEqual(econ["supporter_revenue_usd"], 398.0, places=2)
        self.assertAlmostEqual(econ["api_revenue_usd"], 200.0, places=2)
        self.assertAlmostEqual(econ["manual_revenue_usd"], 270.0, places=2)
        self.assertAlmostEqual(econ["gross_monthly_revenue_usd"], 868.0, places=2)
        self.assertAlmostEqual(econ["net_monthly_profit_usd"], 748.0, places=2)
        self.assertEqual(econ["break_even_supporters"], 61)
        self.assertEqual(econ["break_even_api_million_calls"], 240)


class TestBenchmark(unittest.TestCase):
    def test_200_step_benchmark_thermostat_beats_baseline_and_v1(self) -> None:
        report = run_benchmark(steps=200)
        self.assertEqual(report["steps"], 200)
        self.assertGreaterEqual(report["savings_v2_vs_baseline_pct"], 65.0)
        self.assertLess(report["iteration2"]["net_energy_joules"], report["iteration1"]["net_energy_joules"])
        self.assertEqual(report["iteration2"]["knob_count"], 1)
        self.assertEqual(report["iteration1"]["knob_count"], 12)
        self.assertGreater(report["iteration2"]["stability_score"], report["iteration1"]["stability_score"])


if __name__ == "__main__":
    unittest.main()
