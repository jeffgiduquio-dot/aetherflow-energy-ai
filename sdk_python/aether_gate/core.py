"""Zero-dependency pure-Python core for AetherFlow Render-Frame Exergy Architecture."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Literal, Optional, Sequence, Tuple

ThermostatMode = Literal["harvest", "balanced", "surge"]
THERMOSTAT_MODES: Tuple[ThermostatMode, ...] = ("harvest", "balanced", "surge")

# Exact 2019 SI Boltzmann constant (J/K)
K_B: float = 1.380649e-23
DEFAULT_TEMP_K: float = 300.0
LANDAUER_JOULES_PER_BIT: float = K_B * DEFAULT_TEMP_K * math.log(2.0)

INT8_MAC_JOULES: float = 0.2e-12
FP16_MAC_JOULES: float = 1.1e-12
SRAM_READ_JOULES: float = 5e-12
DRAM_READ_JOULES: float = 640e-12
DENSE_LLM_TOKEN_JOULES: float = 0.4
BASELINE_JOULES_PER_BIT: float = 5e-11

CMOS_ENERGY_JOULES: Dict[str, float] = {
    "INT8_MAC": INT8_MAC_JOULES,
    "FP16_MAC": FP16_MAC_JOULES,
    "SRAM_READ_32B": SRAM_READ_JOULES,
    "DRAM_READ_32B": DRAM_READ_JOULES,
    "DENSE_LLM_TOKEN": DENSE_LLM_TOKEN_JOULES,
}

PASSIVE_PRICING_TIERS: Dict[str, float] = {
    "core_free_usd": 0.0,
    "enthusiast_pass_monthly_usd": 1.99,
    "api_per_1k_calls_usd": 0.0005,
    "field_manual_usd": 9.0,
}


def landauer_bound(temp_k: float = DEFAULT_TEMP_K) -> float:
    """Compute Landauer minimum heat per erased bit k_B * T * ln(2) in Joules."""
    if not math.isfinite(temp_k) or temp_k <= 0.0:
        raise ValueError(f"Temperature must be a positive finite number (received {temp_k})")
    return K_B * temp_k * math.log(2.0)


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


# ---------------------------------------------------------------------------
# Port-Hamiltonian dynamics & Stormer-Verlet symplectic integrator
# ---------------------------------------------------------------------------


def compute_potential_energy(q: float, stiffness: float = 1.0, anharmonicity: float = 0.15) -> float:
    """Potential energy V(q) = 0.5*k*q^2 + 0.25*alpha*q^4."""
    return 0.5 * stiffness * q * q + 0.25 * anharmonicity * (q ** 4)


def compute_kinetic_energy(p: float, mass: float = 1.0) -> float:
    """Kinetic energy T(p) = 0.5*p^2/m."""
    return (0.5 * p * p) / mass


def compute_hamiltonian(
    q: float,
    p: float,
    mass: float = 1.0,
    stiffness: float = 1.0,
    anharmonicity: float = 0.15,
) -> float:
    """Total Hamiltonian H(q, p) = T(p) + V(q)."""
    return compute_kinetic_energy(p, mass) + compute_potential_energy(q, stiffness, anharmonicity)


def compute_gradient(
    q: float,
    p: float,
    mass: float = 1.0,
    stiffness: float = 1.0,
    anharmonicity: float = 0.15,
) -> Tuple[float, float]:
    """Analytical gradient (dH/dq, dH/dp)."""
    return (stiffness * q + anharmonicity * (q ** 3), p / mass)


def _apply_dissipative_port_half_step(
    p: float,
    half_dt: float,
    mass: float,
    damping: float,
    forcing: float,
) -> float:
    if damping == 0.0 and forcing == 0.0:
        return p
    gamma = damping / mass
    if gamma <= 1e-12:
        return p + forcing * half_dt
    decay = math.exp(-gamma * half_dt)
    return p * decay + (forcing / gamma) * (1.0 - decay)


def stormer_verlet_step(
    state: Dict[str, float],
    dt: float = 0.02,
    mass: float = 1.0,
    stiffness: float = 1.0,
    anharmonicity: float = 0.15,
    j_gain: float = 1.0,
    damping: float = 0.0,
    g_input: float = 1.0,
    u_exergy: float = 0.0,
) -> Dict[str, float]:
    """Advance one Strang-split Stormer-Verlet step for Port-Hamiltonian dynamics."""
    if mass <= 0.0 or not math.isfinite(mass):
        raise ValueError(f"mass must be > 0 (received {mass})")
    if dt <= 0.0 or not math.isfinite(dt):
        raise ValueError(f"dt must be > 0 (received {dt})")

    damping = max(0.0, damping)
    forcing = g_input * u_exergy
    half_dt = 0.5 * dt

    q0 = float(state["q"])
    p0 = float(state["p"])
    t0 = float(state.get("t", 0.0))

    p_half_port = _apply_dissipative_port_half_step(p0, half_dt, mass, damping, forcing)

    dv0 = stiffness * q0 + anharmonicity * (q0 ** 3)
    p_mid = p_half_port - half_dt * j_gain * dv0
    q_next = q0 + dt * j_gain * (p_mid / mass)
    dv1 = stiffness * q_next + anharmonicity * (q_next ** 3)
    p_conserv = p_mid - half_dt * j_gain * dv1

    p_next = _apply_dissipative_port_half_step(p_conserv, half_dt, mass, damping, forcing)
    t_next = t0 + dt

    kinetic = compute_kinetic_energy(p_next, mass)
    potential = compute_potential_energy(q_next, stiffness, anharmonicity)
    energy = kinetic + potential
    dh_p = p_next / mass
    dh_dt = -damping * dh_p * dh_p + dh_p * forcing

    return {
        "q": q_next,
        "p": p_next,
        "t": t_next,
        "kinetic": kinetic,
        "potential": potential,
        "energy": energy,
        "dHdt": dh_dt,
    }


def check_lyapunov_monotonicity(energies: Sequence[float], tolerance: float = 1e-4) -> bool:
    """Return True if Hamiltonian energies never increase beyond numerical tolerance."""
    for i in range(1, len(energies)):
        if energies[i] > energies[i - 1] + tolerance:
            return False
    return True


def simulate_trajectory(
    initial_state: Dict[str, float],
    steps: int,
    dt: float = 0.02,
    mass: float = 1.0,
    stiffness: float = 1.0,
    anharmonicity: float = 0.15,
    j_gain: float = 1.0,
    damping: float = 0.0,
    g_input: float = 1.0,
    u_exergy: float = 0.0,
) -> Dict[str, object]:
    """Simulate a Port-Hamiltonian trajectory and summarize energy conservation."""
    q0 = float(initial_state["q"])
    p0 = float(initial_state["p"])
    t0 = float(initial_state.get("t", 0.0))

    init_k = compute_kinetic_energy(p0, mass)
    init_v = compute_potential_energy(q0, stiffness, anharmonicity)
    init_e = init_k + init_v
    init_dhp = p0 / mass

    states: List[Dict[str, float]] = [
        {
            "q": q0,
            "p": p0,
            "t": t0,
            "kinetic": init_k,
            "potential": init_v,
            "energy": init_e,
            "dHdt": -max(0.0, damping) * init_dhp * init_dhp + init_dhp * g_input * u_exergy,
        }
    ]

    max_drift = 0.0
    current = {"q": q0, "p": p0, "t": t0}

    for _ in range(steps):
        nxt = stormer_verlet_step(
            current,
            dt=dt,
            mass=mass,
            stiffness=stiffness,
            anharmonicity=anharmonicity,
            j_gain=j_gain,
            damping=damping,
            g_input=g_input,
            u_exergy=u_exergy,
        )
        states.append(nxt)
        drift = abs(nxt["energy"] - init_e)
        if drift > max_drift:
            max_drift = drift
        current = nxt

    final_e = states[-1]["energy"]
    rel_drift = max_drift / max(1e-12, abs(init_e))
    is_mono = check_lyapunov_monotonicity([s["energy"] for s in states])

    return {
        "states": states,
        "initial_energy": init_e,
        "final_energy": final_e,
        "max_energy_drift": max_drift,
        "relative_energy_drift": rel_drift,
        "is_lyapunov_monotonic": is_mono,
    }


# ---------------------------------------------------------------------------
# ExergyGate & 1-Dial ExergyThermostat
# ---------------------------------------------------------------------------


def _normalize_distribution(vec: Sequence[float], epsilon: float) -> List[float]:
    cleaned = [v if (math.isfinite(v) and v > 0.0) else epsilon for v in vec]
    total = sum(cleaned)
    if total <= 0.0:
        n = len(cleaned)
        return [1.0 / n] * n
    return [v / total for v in cleaned]


def compute_kl_divergence(
    observed: Sequence[float],
    predicted: Sequence[float],
    epsilon: float = 1e-9,
) -> float:
    """Compute KL divergence D_KL(observed || predicted) in nats (>= 0)."""
    if len(observed) == 0 or len(observed) != len(predicted):
        raise ValueError("observed and predicted distributions must be non-empty and equal length")
    p = _normalize_distribution(observed, epsilon)
    q = _normalize_distribution(predicted, epsilon)
    kl = sum(pi * math.log(pi / qi) for pi, qi in zip(p, q))
    return max(0.0, kl)


def compute_state_delta_surprise(state_delta: float, scale: float = 1.0) -> float:
    """Quadratic surprise proxy S = 0.5 * (state_delta / scale)^2."""
    safe_scale = max(1e-6, abs(scale))
    ratio = state_delta / safe_scale
    return 0.5 * ratio * ratio


class ExergyGate:
    """Full physics ExergyGate with surprise gating R(S), recycling J, and harvest Phi."""

    def __init__(
        self,
        surprise_threshold: float = 0.28,
        steepness: float = 14.0,
        idle_leak_ratio: float = 0.04,
        recycle_gain: float = 0.45,
        harvest_gain: float = 0.25,
        dissipation_scale: float = 1.0,
        baseline_joules_per_bit: float = BASELINE_JOULES_PER_BIT,
    ) -> None:
        self.surprise_threshold = surprise_threshold
        self.steepness = steepness
        self.idle_leak_ratio = _clamp(idle_leak_ratio, 0.0, 0.5)
        self.recycle_gain = _clamp(recycle_gain, 0.0, 0.9)
        self.harvest_gain = _clamp(harvest_gain, 0.0, 1.0)
        self.dissipation_scale = max(0.1, dissipation_scale)
        self.baseline_joules_per_bit = max(LANDAUER_JOULES_PER_BIT * 10.0, baseline_joules_per_bit)

        self._phase_state: Dict[str, float] = {"q": 0.4, "p": 0.2, "t": 0.0}
        self._total_steps = 0
        self._total_bits = 0
        self._total_baseline_joules = 0.0
        self._total_dissipated_joules = 0.0
        self._total_recycled_joules = 0.0
        self._total_harvested_joules = 0.0

    def step(
        self,
        surprise: Optional[float] = None,
        observed: Optional[Sequence[float]] = None,
        predicted: Optional[Sequence[float]] = None,
        state_delta: Optional[float] = None,
        bits: int = 1024,
        ambient_flux: float = 0.15,
    ) -> Dict[str, object]:
        if surprise is not None:
            s_val = max(0.0, float(surprise))
        elif observed is not None and predicted is not None:
            s_val = compute_kl_divergence(observed, predicted)
        elif state_delta is not None:
            s_val = compute_state_delta_surprise(state_delta)
        else:
            s_val = 0.0

        useful_bits = max(1, int(bits))
        flux = _clamp(float(ambient_flux), 0.0, 1.0)

        logit = _clamp(self.steepness * (s_val - self.surprise_threshold), -40.0, 40.0)
        gate_activation = 1.0 / (1.0 + math.exp(-logit))
        gated_ratio = 1.0 - gate_activation

        baseline_joules = useful_bits * self.baseline_joules_per_bit
        active_fraction = self.idle_leak_ratio + (1.0 - self.idle_leak_ratio) * gate_activation
        raw_compute_joules = baseline_joules * active_fraction * self.dissipation_scale

        recycle_fraction = _clamp(self.recycle_gain * (1.0 - 0.35 * gate_activation), 0.0, 0.85)
        recycled_joules = raw_compute_joules * recycle_fraction

        min_physical_heat = useful_bits * LANDAUER_JOULES_PER_BIT
        dissipated_joules = max(min_physical_heat, raw_compute_joules - recycled_joules)

        harvested_joules = baseline_joules * self.harvest_gain * flux * (1.0 - 0.7 * gate_activation)
        net_energy_joules = dissipated_joules - harvested_joules
        landauer_multiple = dissipated_joules / min_physical_heat

        stepped = stormer_verlet_step(
            self._phase_state,
            dt=0.02,
            j_gain=0.8 + self.recycle_gain,
            damping=0.15 + 0.65 * gate_activation,
            u_exergy=s_val * 0.4,
        )
        self._phase_state = {"q": stepped["q"], "p": stepped["p"], "t": stepped["t"]}

        self._total_steps += 1
        self._total_bits += useful_bits
        self._total_baseline_joules += baseline_joules
        self._total_dissipated_joules += dissipated_joules
        self._total_recycled_joules += recycled_joules
        self._total_harvested_joules += harvested_joules

        return {
            "surprise": s_val,
            "gate_activation": gate_activation,
            "gated_ratio": gated_ratio,
            "useful_bits": useful_bits,
            "baseline_joules": baseline_joules,
            "dissipated_joules": dissipated_joules,
            "recycled_joules": recycled_joules,
            "harvested_joules": harvested_joules,
            "net_energy_joules": net_energy_joules,
            "landauer_multiple": landauer_multiple,
            "phase_state": dict(self._phase_state),
        }

    def get_telemetry(self) -> Dict[str, float]:
        net_energy = self._total_dissipated_joules - self._total_harvested_joules
        min_heat = max(1, self._total_bits) * LANDAUER_JOULES_PER_BIT
        landauer_multiple = (
            self._total_dissipated_joules / min_heat if self._total_bits > 0 else 1.0
        )
        effective_compute = max(0.0, net_energy)
        savings_pct = (
            _clamp(
                ((self._total_baseline_joules - effective_compute) / self._total_baseline_joules) * 100.0,
                0.0,
                100.0,
            )
            if self._total_baseline_joules > 0.0
            else 0.0
        )
        return {
            "steps": float(self._total_steps),
            "useful_bits": float(self._total_bits),
            "baseline_joules": self._total_baseline_joules,
            "dissipated_joules": self._total_dissipated_joules,
            "recycled_joules": self._total_recycled_joules,
            "harvested_joules": self._total_harvested_joules,
            "net_energy_joules": net_energy,
            "landauer_multiple": landauer_multiple,
            "savings_pct": savings_pct,
        }

    def reset(self) -> None:
        self._phase_state = {"q": 0.4, "p": 0.2, "t": 0.0}
        self._total_steps = 0
        self._total_bits = 0
        self._total_baseline_joules = 0.0
        self._total_dissipated_joules = 0.0
        self._total_recycled_joules = 0.0
        self._total_harvested_joules = 0.0


@dataclass(frozen=True)
class _ModePreset:
    surprise_threshold: float
    recycle_gain: float
    harvest_gain: float
    dissipation_scale: float
    target_activity: float


_MODE_PRESETS: Dict[ThermostatMode, _ModePreset] = {
    "harvest": _ModePreset(0.38, 0.58, 0.42, 0.85, 0.16),
    "balanced": _ModePreset(0.28, 0.50, 0.28, 0.95, 0.25),
    "surge": _ModePreset(0.14, 0.35, 0.12, 1.15, 0.55),
}


class ExergyThermostat(ExergyGate):
    """Iteration-2 1-Dial PI-Lyapunov self-tuning controller."""

    def __init__(
        self,
        mode: ThermostatMode = "balanced",
        baseline_joules_per_bit: float = BASELINE_JOULES_PER_BIT,
    ) -> None:
        if mode not in _MODE_PRESETS:
            raise ValueError(f"Invalid thermostat mode '{mode}'; expected one of {THERMOSTAT_MODES}")
        preset = _MODE_PRESETS[mode]
        super().__init__(
            surprise_threshold=preset.surprise_threshold,
            steepness=15.0,
            idle_leak_ratio=0.03,
            recycle_gain=preset.recycle_gain,
            harvest_gain=preset.harvest_gain,
            dissipation_scale=preset.dissipation_scale,
            baseline_joules_per_bit=baseline_joules_per_bit,
        )
        self._mode: ThermostatMode = mode
        self._target_activity = preset.target_activity
        self._activity_ema = preset.target_activity
        self._integral_error = 0.0
        self._last_hamiltonian_energy = 0.1

    def set_mode(self, mode: ThermostatMode) -> None:
        if mode not in _MODE_PRESETS:
            raise ValueError(f"Invalid thermostat mode '{mode}'; expected one of {THERMOSTAT_MODES}")
        preset = _MODE_PRESETS[mode]
        self._mode = mode
        self.surprise_threshold = preset.surprise_threshold
        self.recycle_gain = preset.recycle_gain
        self.harvest_gain = preset.harvest_gain
        self.dissipation_scale = preset.dissipation_scale
        self._target_activity = preset.target_activity
        self._integral_error = 0.0

    def get_mode(self) -> ThermostatMode:
        return self._mode

    def step(
        self,
        surprise: Optional[float] = None,
        observed: Optional[Sequence[float]] = None,
        predicted: Optional[Sequence[float]] = None,
        state_delta: Optional[float] = None,
        bits: int = 1024,
        ambient_flux: float = 0.15,
    ) -> Dict[str, object]:
        result = super().step(
            surprise=surprise,
            observed=observed,
            predicted=predicted,
            state_delta=state_delta,
            bits=bits,
            ambient_flux=ambient_flux,
        )

        gate_act = float(result["gate_activation"])
        self._activity_ema = 0.85 * self._activity_ema + 0.15 * gate_act
        error = self._activity_ema - self._target_activity
        self._integral_error = _clamp(self._integral_error + error * 0.05, -0.5, 0.5)

        preset = _MODE_PRESETS[self._mode]
        control = 0.35 * error + 0.18 * self._integral_error

        ps = result["phase_state"]
        assert isinstance(ps, dict)
        h_energy = 0.5 * (float(ps["q"]) ** 2 + float(ps["p"]) ** 2)
        self._last_hamiltonian_energy = h_energy
        lyapunov_boost = 0.04 if h_energy > 1.2 else 0.0

        self.surprise_threshold = _clamp(
            preset.surprise_threshold + control + lyapunov_boost,
            0.08,
            0.85,
        )
        self.recycle_gain = _clamp(preset.recycle_gain + 0.12 * max(0.0, error), 0.2, 0.82)
        self.harvest_gain = _clamp(preset.harvest_gain - 0.1 * error, 0.05, 0.65)
        return result

    def get_auto_parameters(self) -> Dict[str, object]:
        return {
            "mode": self._mode,
            "surprise_threshold": self.surprise_threshold,
            "recycle_gain": self.recycle_gain,
            "harvest_gain": self.harvest_gain,
            "dissipation_scale": self.dissipation_scale,
            "target_activity": self._target_activity,
            "activity_ema": self._activity_ema,
            "integral_error": self._integral_error,
            "hamiltonian_energy": self._last_hamiltonian_energy,
        }

    def reset(self) -> None:
        super().reset()
        self.set_mode(self._mode)
        self._activity_ema = self._target_activity
        self._last_hamiltonian_energy = 0.1


def create_exergy_gate(
    mode: ThermostatMode = "balanced",
    baseline_joules_per_bit: float = BASELINE_JOULES_PER_BIT,
) -> ExergyThermostat:
    """3-line SDK entry point for AetherFlow ExergyThermostat."""
    return ExergyThermostat(mode=mode, baseline_joules_per_bit=baseline_joules_per_bit)


# ---------------------------------------------------------------------------
# 24-hour Grid Arbitrage & Passive Micro-Revenue Economics
# ---------------------------------------------------------------------------

_RAW_24H_GRID: Tuple[Tuple[float, float, float, float], ...] = (
    (24.0, 0.0, 420.0, 240.0),
    (21.0, 0.0, 440.0, 225.0),
    (18.0, 0.0, 460.0, 215.0),
    (17.0, 0.0, 470.0, 210.0),
    (20.0, 0.0, 430.0, 230.0),
    (28.0, 15.0, 390.0, 270.0),
    (39.0, 85.0, 350.0, 310.0),
    (44.0, 240.0, 310.0, 285.0),
    (32.0, 510.0, 290.0, 215.0),
    (16.0, 790.0, 280.0, 145.0),
    (4.0, 990.0, 275.0, 105.0),
    (-12.0, 1140.0, 285.0, 78.0),
    (-18.0, 1220.0, 300.0, 65.0),
    (-18.0, 1190.0, 310.0, 68.0),
    (-14.0, 1080.0, 325.0, 82.0),
    (8.0, 840.0, 340.0, 130.0),
    (38.0, 520.0, 330.0, 220.0),
    (74.0, 210.0, 310.0, 345.0),
    (108.0, 35.0, 295.0, 435.0),
    (118.0, 0.0, 290.0, 465.0),
    (96.0, 0.0, 310.0, 420.0),
    (68.0, 0.0, 345.0, 360.0),
    (46.0, 0.0, 380.0, 305.0),
    (31.0, 0.0, 405.0, 265.0),
)


def get_24h_grid_profile(region: str = "CAISO-SP15") -> List[Dict[str, object]]:
    """Return a deterministic 24-hour LMP, solar/wind, and carbon intensity profile."""
    _ = region
    profile: List[Dict[str, object]] = []
    for hour, (lmp, solar, wind, carbon) in enumerate(_RAW_24H_GRID):
        renewable_share_pct = min(100, round(((solar + wind) / 1550.0) * 100.0))
        is_neg = lmp < 0.0
        rec_mode: ThermostatMode = "surge" if is_neg else ("harvest" if lmp >= 65.0 else "balanced")
        profile.append(
            {
                "hour": hour,
                "label": f"{hour:02d}:00",
                "lmp_usd_per_mwh": lmp,
                "solar_mw": solar,
                "wind_mw": wind,
                "renewable_share_pct": renewable_share_pct,
                "carbon_intensity_g_per_kwh": carbon,
                "is_negative_price": is_neg,
                "recommended_mode": rec_mode,
            }
        )
    return profile


def simulate_workload_shift(
    shift_ratio: float,
    flexible_share: float,
    daily_base_kwh: float = 1000.0,
) -> Dict[str, object]:
    """Simulate shifting flexible compute workloads into negative-LMP surplus windows."""
    ratio = _clamp(float(shift_ratio), 0.0, 1.0)
    flex = _clamp(float(flexible_share), 0.0, 1.0)
    base_kwh = max(0.0, float(daily_base_kwh))

    profile = get_24h_grid_profile()
    base_per_hour = base_kwh / 24.0

    max_lmp = max(float(h["lmp_usd_per_mwh"]) for h in profile)
    raw_weights: List[float] = []
    for h in profile:
        lmp = float(h["lmp_usd_per_mwh"])
        is_neg = bool(h["is_negative_price"])
        score = max(0.02, (max_lmp - lmp + (45.0 if is_neg else 0.0)) ** 2)
        raw_weights.append(score * 2.2 if is_neg else score)

    weight_sum = sum(raw_weights)
    fixed_per_hour = base_per_hour * (1.0 - flex)
    flexible_total_kwh = base_kwh * flex

    baseline_cost = 0.0
    shifted_cost = 0.0
    baseline_co2 = 0.0
    shifted_co2 = 0.0
    harvested_kwh = 0.0
    hourly_dispatch: List[Dict[str, object]] = []

    for i, h in enumerate(profile):
        lmp = float(h["lmp_usd_per_mwh"])
        carbon = float(h["carbon_intensity_g_per_kwh"])
        is_neg = bool(h["is_negative_price"])

        target_flex_kwh = flexible_total_kwh * (raw_weights[i] / weight_sum)
        actual_flex_kwh = (1.0 - ratio) * (base_per_hour * flex) + ratio * target_flex_kwh
        shifted_hour_kwh = fixed_per_hour + actual_flex_kwh

        baseline_cost += base_per_hour * (lmp / 1000.0)
        shifted_cost += shifted_hour_kwh * (lmp / 1000.0)

        baseline_co2 += (base_per_hour * carbon) / 1000.0
        shifted_co2 += (shifted_hour_kwh * carbon) / 1000.0

        if is_neg and shifted_hour_kwh > base_per_hour:
            harvested_kwh += shifted_hour_kwh - base_per_hour

        hourly_dispatch.append(
            {
                "hour": h["hour"],
                "label": h["label"],
                "baseline_kwh": base_per_hour,
                "shifted_kwh": shifted_hour_kwh,
                "lmp_usd_per_mwh": lmp,
                "carbon_intensity_g_per_kwh": carbon,
            }
        )

    cost_savings = baseline_cost - shifted_cost
    cost_savings_pct = (cost_savings / baseline_cost) * 100.0 if baseline_cost > 1e-9 else 0.0
    co2_saved = baseline_co2 - shifted_co2
    co2_saved_pct = (co2_saved / baseline_co2) * 100.0 if baseline_co2 > 1e-9 else 0.0

    return {
        "shift_ratio": ratio,
        "flexible_share": flex,
        "daily_base_kwh": base_kwh,
        "baseline_cost_usd": baseline_cost,
        "shifted_cost_usd": shifted_cost,
        "cost_savings_usd": cost_savings,
        "cost_savings_pct": cost_savings_pct,
        "baseline_co2_kg": baseline_co2,
        "shifted_co2_kg": shifted_co2,
        "co2_saved_kg": co2_saved,
        "co2_saved_pct": co2_saved_pct,
        "harvested_exergy_kwh": harvested_kwh,
        "hourly_dispatch": hourly_dispatch,
    }


def calculate_passive_economics(
    supporters: int,
    api_million_calls: float,
    manual_sales: int,
    hosting_cost_usd: float,
) -> Dict[str, object]:
    """Calculate monthly passive micro-revenue and break-even counts."""
    n_supporters = max(0, int(supporters))
    n_api_m = max(0.0, float(api_million_calls))
    n_manuals = max(0, int(manual_sales))
    hosting = max(0.0, float(hosting_cost_usd))

    usd_per_million_calls = PASSIVE_PRICING_TIERS["api_per_1k_calls_usd"] * 1000.0
    supporter_rev = n_supporters * PASSIVE_PRICING_TIERS["enthusiast_pass_monthly_usd"]
    api_rev = n_api_m * usd_per_million_calls
    manual_rev = n_manuals * PASSIVE_PRICING_TIERS["field_manual_usd"]

    gross_rev = supporter_rev + api_rev + manual_rev
    net_profit = gross_rev - hosting

    break_even_supporters = (
        0
        if hosting == 0.0
        else math.ceil(hosting / PASSIVE_PRICING_TIERS["enthusiast_pass_monthly_usd"])
    )
    break_even_api_m = 0 if hosting == 0.0 else math.ceil(hosting / usd_per_million_calls)

    return {
        "supporters": n_supporters,
        "api_million_calls": n_api_m,
        "manual_sales": n_manuals,
        "hosting_cost_usd": hosting,
        "supporter_revenue_usd": supporter_rev,
        "api_revenue_usd": api_rev,
        "manual_revenue_usd": manual_rev,
        "gross_monthly_revenue_usd": gross_rev,
        "net_monthly_profit_usd": net_profit,
        "break_even_supporters": break_even_supporters,
        "break_even_api_million_calls": break_even_api_m,
        "is_profitable": net_profit >= 0.0,
    }
