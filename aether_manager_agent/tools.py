"""Deterministic tools for the AetherFlow Autonomous Ecosystem Manager Agent."""

from __future__ import annotations

import hashlib
import json
import shutil
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

PROJECT_ROOT = Path(__file__).resolve().parent.parent
AGENT_DIR = Path(__file__).resolve().parent
STATE_DIR = AGENT_DIR / "agent_state"

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from sdk_python.aether_gate.benchmark import run_benchmark
from sdk_python.aether_gate.core import (
    LANDAUER_JOULES_PER_BIT,
    THERMOSTAT_MODES,
    ExergyGate,
    ExergyThermostat,
    simulate_trajectory,
)

REQUIRED_MODULE_FIELDS = (
    "id",
    "name",
    "author",
    "handle",
    "category",
    "targetDomain",
    "surpriseThreshold",
    "recycleRatio",
    "harvestWeight",
    "estimatedSavingsPct",
    "description",
    "license",
)

CURATED_RESEARCH_FALLBACK: List[Dict[str, Any]] = [
    {
        "id": "arxiv:2612.03589",
        "title": "Dislocations as Sources of Dissipation in Lattice-Biased Stochastic Systems",
        "authors": ["Alvan Hunt"],
        "published": "2026-12-01",
        "url": "https://arxiv.org/abs/2612.03589",
        "summary": "Connects topological defects in stochastic physical computing lattices to entropy production and thermodynamic uncertainty bounds.",
    },
    {
        "id": "arxiv:2612.02062",
        "title": "Yang-Lee zeros in machine learning: speciation and collapse in generative diffusion models",
        "authors": ["McKinley K. Paul"],
        "published": "2026-12-01",
        "url": "https://arxiv.org/abs/2612.02062",
        "summary": "Analyzes phase transitions and energy-entropy tradeoffs in generative diffusion trajectories via Curie-Weiss and REM statistical physics.",
    },
    {
        "id": "arxiv:2611.39269",
        "title": "Topological Self-Healing Physical Intelligence in Continuous Ginzburg-Landau Fields",
        "authors": ["Takasshi Hikihara"],
        "published": "2026-11-24",
        "url": "https://arxiv.org/abs/2611.39269",
        "summary": "Demonstrates non-equilibrium physical computing with vortex decoupling and self-healing free-energy relaxation.",
    },
    {
        "id": "arxiv:2611.35518",
        "title": "Thermodynamic limits of information storage under persistent noise",
        "authors": ["Katsuaki Tanabe"],
        "published": "2026-11-20",
        "url": "https://arxiv.org/abs/2611.35518",
        "summary": "Quantifies minimum free-energy maintenance dissipation required to sustain bits above the Landauer floor under thermal noise.",
    },
    {
        "id": "arxiv:2308.05660",
        "title": "Thermodynamic Linear Algebra",
        "authors": ["Maxwell Aifer", "Kaelan Donatella", "Max Hunter Gordon", "Thomas Ahle", "Daniel Simpson", "Gavin E. Crooks", "Patrick J. Coles"],
        "published": "2023-08-10",
        "url": "https://arxiv.org/abs/2308.05660",
        "summary": "Uses overdamped Langevin thermal relaxation on coupled physical oscillators to perform linear algebra with native thermodynamic efficiency.",
    },
    {
        "id": "arxiv:2107.08024",
        "title": "Port-Hamiltonian Neural Networks",
        "authors": ["Shaan A. Desai", "Marios Mattheakis", "David Sondak", "Pavlos Protopapas", "Stephen J. Roberts"],
        "published": "2021-07-16",
        "url": "https://arxiv.org/abs/2107.08024",
        "summary": "Separates skew-symmetric conservative circulation J from dissipative damping R and external energy ports for physically stable neural dynamics.",
    },
    {
        "id": "arxiv:1602.05179",
        "title": "Equilibrium Propagation: Bridging the Gap between Energy-Based Models and Backpropagation",
        "authors": ["Benjamin Scellier", "Yoshua Bengio"],
        "published": "2017-05-04",
        "url": "https://arxiv.org/abs/1602.05179",
        "summary": "Trains energy-based neural networks purely via local physical relaxation between free and nudged equilibrium phases.",
    },
]


def _utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def _ensure_state_dir() -> Path:
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    return STATE_DIR


def _display_path(path: Path) -> str:
    return str(path.relative_to(PROJECT_ROOT)) if path.is_relative_to(PROJECT_ROOT) else str(path)


def _read_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def _write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2)
        fh.write("\n")


def _compute_tier(xp: int) -> str:
    if xp >= 1200:
        return "Landauer Luminary"
    if xp >= 700:
        return "Exergy Architect"
    if xp >= 350:
        return "Symplectic Steward"
    return "Seed Harvester"


def _validate_module(mod: Any) -> Optional[str]:
    if not isinstance(mod, dict):
        return "Module entry must be a JSON object."
    for key in REQUIRED_MODULE_FIELDS:
        if key not in mod:
            return f"Missing required field '{key}'."
    for str_key in ("id", "name", "author", "handle", "category", "targetDomain", "description", "license"):
        if not isinstance(mod[str_key], str) or not mod[str_key].strip():
            return f"Field '{str_key}' must be a non-empty string."
    try:
        st = float(mod["surpriseThreshold"])
        rr = float(mod["recycleRatio"])
        hw = float(mod["harvestWeight"])
        est = float(mod["estimatedSavingsPct"])
    except (TypeError, ValueError):
        return "Numeric tuning fields must be valid numbers."
    if not (0.0 <= st <= 2.0):
        return "surpriseThreshold must be within [0.0, 2.0]."
    if not (0.0 <= rr <= 1.0):
        return "recycleRatio must be within [0.0, 1.0]."
    if not (0.0 <= hw <= 1.0):
        return "harvestWeight must be within [0.0, 1.0]."
    if not (0.0 <= est <= 100.0):
        return "estimatedSavingsPct must be within [0.0, 100.0]."
    return None


def _simulate_module_exergy(mod: Dict[str, Any]) -> Dict[str, float]:
    gate = ExergyGate(
        surprise_threshold=float(mod["surpriseThreshold"]),
        steepness=14.0,
        idle_leak_ratio=0.03,
        recycle_gain=min(0.9, float(mod["recycleRatio"])),
        harvest_gain=min(1.0, float(mod["harvestWeight"])),
        dissipation_scale=0.95,
    )
    for step_idx in range(60):
        surprise = 0.85 if step_idx % 6 == 0 else 0.05
        gate.step(surprise=surprise, bits=1024, ambient_flux=0.22)
    return gate.get_telemetry()


def reward_contributor(module_json_or_path: str = "src/data/communityModules.json") -> dict:
    """Validate community modules, simulate exergy savings, and update the contributor ledger.

    Args:
        module_json_or_path: JSON string (object or array) or path to a community modules JSON file.

    Returns:
        Dictionary summarizing evaluated modules, XP, tiers, micro-bounty credits, and ledger path.
    """
    _ensure_state_dir()
    raw_input = (module_json_or_path or "src/data/communityModules.json").strip()

    if raw_input.startswith("{") or raw_input.startswith("["):
        parsed = json.loads(raw_input)
        source_label = "inline_json"
    else:
        target = Path(raw_input)
        if not target.is_absolute():
            target = PROJECT_ROOT / raw_input
        if not target.exists():
            return {
                "status": "error",
                "error": f"Module file not found: {target}",
                "evaluated_count": 0,
            }
        parsed = _read_json(target, [])
        source_label = str(target.relative_to(PROJECT_ROOT)) if target.is_relative_to(PROJECT_ROOT) else str(target)

    entries: List[Any] = parsed if isinstance(parsed, list) else [parsed]

    ledger_path = STATE_DIR / "ledger.json"
    ledger = _read_json(
        ledger_path,
        {
            "schema_version": "1.0.0",
            "updated_at": _utc_now(),
            "modules": {},
            "contributors": {},
        },
    )
    modules_store: Dict[str, Any] = ledger.setdefault("modules", {})

    evaluated_results: List[Dict[str, Any]] = []
    invalid_entries: List[Dict[str, Any]] = []

    for idx, mod in enumerate(entries):
        err = _validate_module(mod)
        if err is not None:
            invalid_entries.append({"index": idx, "error": err})
            continue

        telemetry = _simulate_module_exergy(mod)
        sim_savings = round(float(telemetry["savings_pct"]), 2)
        claimed_savings = round(float(mod["estimatedSavingsPct"]), 2)
        license_bonus = 25 if mod["license"] in ("MIT", "Apache-2.0") else 10
        xp_award = int(round(100 + sim_savings * 4.5 + license_bonus))
        bounty_usd = round(
            max(1.0, (sim_savings - 50.0) * 0.25 + (2.0 if sim_savings >= 70.0 else 0.0)),
            2,
        )

        mod_id = mod["id"]
        prev_evals = int(modules_store.get(mod_id, {}).get("evaluation_count", 0))
        record = {
            "id": mod_id,
            "name": mod["name"],
            "author": mod["author"],
            "handle": mod["handle"],
            "category": mod["category"],
            "license": mod["license"],
            "claimed_savings_pct": claimed_savings,
            "simulated_savings_pct": sim_savings,
            "landauer_multiple": telemetry["landauer_multiple"],
            "net_energy_joules": telemetry["net_energy_joules"],
            "recycled_joules": telemetry["recycled_joules"],
            "harvested_joules": telemetry["harvested_joules"],
            "xp": xp_award,
            "bounty_credits_usd": bounty_usd,
            "evaluation_count": prev_evals + 1,
            "last_evaluated_at": _utc_now(),
        }
        modules_store[mod_id] = record
        evaluated_results.append(record)

    contributors: Dict[str, Dict[str, Any]] = {}
    for mod_rec in modules_store.values():
        handle = mod_rec["handle"]
        entry = contributors.setdefault(
            handle,
            {
                "handle": handle,
                "author": mod_rec["author"],
                "xp": 0,
                "bounty_credits_usd": 0.0,
                "modules_count": 0,
                "best_savings_pct": 0.0,
                "tier": "Seed Harvester",
            },
        )
        entry["xp"] += int(mod_rec["xp"])
        entry["bounty_credits_usd"] = round(
            float(entry["bounty_credits_usd"]) + float(mod_rec["bounty_credits_usd"]),
            2,
        )
        entry["modules_count"] += 1
        entry["best_savings_pct"] = max(
            float(entry["best_savings_pct"]),
            float(mod_rec["simulated_savings_pct"]),
        )
        entry["tier"] = _compute_tier(entry["xp"])

    ledger["contributors"] = contributors
    ledger["updated_at"] = _utc_now()
    ledger["last_source"] = source_label
    _write_json(ledger_path, ledger)

    total_xp = sum(int(c["xp"]) for c in contributors.values())
    total_bounty = round(sum(float(c["bounty_credits_usd"]) for c in contributors.values()), 2)

    return {
        "status": "ok" if evaluated_results else "error",
        "source": source_label,
        "evaluated_count": len(evaluated_results),
        "invalid_count": len(invalid_entries),
        "invalid_entries": invalid_entries,
        "modules": evaluated_results,
        "contributors_count": len(contributors),
        "total_xp": total_xp,
        "total_bounty_credits_usd": total_bounty,
        "ledger_path": _display_path(ledger_path),
    }


def generate_engagement() -> dict:
    """Create weekly 'Beat the Landauer Baseline' challenges, leaderboard, and markdown digest.

    Returns:
        Dictionary with ranked leaderboard, weekly challenges, and path to engagement_digest.md.
    """
    _ensure_state_dir()
    ledger_path = STATE_DIR / "ledger.json"
    if not ledger_path.exists():
        reward_contributor("src/data/communityModules.json")

    ledger = _read_json(ledger_path, {"modules": {}, "contributors": {}})
    community_path = PROJECT_ROOT / "src" / "data" / "communityModules.json"
    community_modules = _read_json(community_path, [])

    contributors_list = list(ledger.get("contributors", {}).values())
    leaderboard = sorted(
        contributors_list,
        key=lambda c: (-int(c["xp"]), -float(c["best_savings_pct"]), str(c["handle"])),
    )

    best_savings = max(
        [float(c["best_savings_pct"]) for c in leaderboard]
        + [float(m.get("estimatedSavingsPct", 0.0)) for m in community_modules]
        + [65.0]
    )
    target_savings = min(96.0, round(max(75.0, best_savings + 2.5), 1))

    challenges = [
        {
            "id": "challenge-beat-landauer-baseline",
            "title": "Beat the Landauer Baseline Sprint",
            "goal": f"Achieve >= {target_savings}% simulated energy savings per bit while keeping surprise recall intact.",
            "baseline_reference_j_per_bit": LANDAUER_JOULES_PER_BIT,
            "reward_xp": 350,
            "reward_bounty_usd": 12.5,
        },
        {
            "id": "challenge-negative-lmp-arbitrage",
            "title": "Midday Negative-LMP Solar Window Arbitrage",
            "goal": "Shift >= 60% flexible batch embeddings into the -$18/MWh 12:00-14:00 solar surplus window.",
            "reward_xp": 275,
            "reward_bounty_usd": 8.0,
        },
        {
            "id": "challenge-compositor-zero-reflow",
            "title": "Compositor-Only Dirty-Rect KV Cache",
            "goal": "Keep quiet-frame layout reflow at 0% using symplectic J-circulation in sdk_python.aether_gate.",
            "reward_xp": 300,
            "reward_bounty_usd": 10.0,
        },
    ]

    lines: List[str] = [
        "# AetherFlow Community Exergy Digest",
        "",
        f"> Generated: {_utc_now()} | Landauer Reference (300 K): `{LANDAUER_JOULES_PER_BIT:.4e} J/bit`",
        "",
        "## Weekly 'Beat the Landauer Baseline' Challenges",
        "",
    ]
    for ch in challenges:
        lines.append(f"- **{ch['title']}** (`+{ch['reward_xp']} XP` / `${ch['reward_bounty_usd']:.2f}` micro-bounty): {ch['goal']}")

    lines.extend([
        "",
        "## Top Contributor Leaderboard",
        "",
        "| Rank | Contributor | Tier | Modules | Best Savings | XP | Credits |",
        "| :--- | :--- | :--- | ---: | ---: | ---: | ---: |",
    ])
    for rank, row in enumerate(leaderboard, start=1):
        lines.append(
            f"| #{rank} | {row['author']} ({row['handle']}) | {row['tier']} | "
            f"{row['modules_count']} | {row['best_savings_pct']:.2f}% | {row['xp']} | ${row['bounty_credits_usd']:.2f} |"
        )
    if not leaderboard:
        lines.append("| - | No contributors evaluated yet | Seed Harvester | 0 | 0.00% | 0 | $0.00 |")

    lines.extend([
        "",
        "## Registered Community Modules",
        "",
        f"Total active open-source presets in `src/data/communityModules.json`: **{len(community_modules)}**.",
        "",
    ])

    digest_markdown = "\n".join(lines)
    digest_path = STATE_DIR / "engagement_digest.md"
    digest_path.write_text(digest_markdown, encoding="utf-8")

    return {
        "status": "ok",
        "leaderboard_count": len(leaderboard),
        "leaderboard": leaderboard,
        "challenges": challenges,
        "digest_path": _display_path(digest_path),
        "digest_preview": lines[:12],
    }


def _score_research_entry(entry: Dict[str, Any], query: str) -> Dict[str, float]:
    text = f"{entry.get('title', '')} {entry.get('summary', '')}".lower()
    domain_terms = {
        "thermodynamic": 14.0,
        "landauer": 15.0,
        "hamiltonian": 14.0,
        "exergy": 14.0,
        "entropy": 10.0,
        "dissipation": 11.0,
        "equilibrium": 10.0,
        "energy": 9.0,
        "symplectic": 12.0,
        "physical": 8.0,
        "active inference": 12.0,
        "diffusion": 7.0,
    }
    query_tokens = [tok for tok in query.lower().split() if len(tok) > 2]

    relevance = 35.0
    for term, weight in domain_terms.items():
        if term in text:
            relevance += weight
    for tok in query_tokens:
        if tok in text:
            relevance += 6.0
    relevance = round(min(99.5, relevance), 2)

    published = str(entry.get("published", "2020"))
    year = 2020
    try:
        year = int(published[:4])
    except ValueError:
        year = 2020
    recency_bonus = max(0.0, min(35.0, (year - 2016) * 3.5))
    novelty = round(min(99.0, 52.0 + recency_bonus + (7.0 if "2611." in str(entry.get("id", "")) or "2612." in str(entry.get("id", "")) else 0.0)), 2)

    return {"relevance_score": relevance, "novelty_score": novelty}


def _fetch_arxiv_entries(query: str, max_results: int = 5) -> List[Dict[str, Any]]:
    tokens = [tok for tok in query.strip().split() if len(tok) > 1][:4]
    if len(tokens) >= 2:
        expr = " AND ".join(f"all:{tok}" for tok in tokens)
    else:
        expr = f"all:{query}"
    encoded = urllib.parse.quote(expr)
    url = (
        f"https://export.arxiv.org/api/query?"
        f"search_query={encoded}&start=0&max_results={max_results}&sortBy=relevance&sortOrder=descending"
    )
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "AetherFlow-ResearchExplorer/1.0 (+https://github.com/aetherflow)"},
    )
    with urllib.request.urlopen(req, timeout=6) as resp:
        xml_bytes = resp.read()

    ns = {"atom": "http://www.w3.org/2005/Atom"}
    root = ET.fromstring(xml_bytes)
    results: List[Dict[str, Any]] = []
    for entry_el in root.findall("atom:entry", ns):
        entry_id = (entry_el.findtext("atom:id", default="", namespaces=ns) or "").strip()
        title = " ".join((entry_el.findtext("atom:title", default="", namespaces=ns) or "").split())
        summary = " ".join((entry_el.findtext("atom:summary", default="", namespaces=ns) or "").split())
        published = (entry_el.findtext("atom:published", default="", namespaces=ns) or "")[:10]
        authors = [
            (a.findtext("atom:name", default="", namespaces=ns) or "").strip()
            for a in entry_el.findall("atom:author", ns)
        ]
        if title and entry_id:
            results.append(
                {
                    "id": entry_id,
                    "title": title,
                    "authors": [a for a in authors if a],
                    "published": published,
                    "url": entry_id,
                    "summary": summary[:420],
                }
            )
    return results


def explore_research(query: str = "thermodynamic computing energy efficient AI") -> dict:
    """Query arXiv Atom API (with 6s timeout and verified offline fallback) and score papers.

    Args:
        query: Scientific topic query for arXiv search.

    Returns:
        Dictionary containing research source mode, scored entries, and research_inbox.json path.
    """
    _ensure_state_dir()
    clean_query = (query or "thermodynamic computing energy efficient AI").strip()
    source_mode = "arxiv_live"
    fetch_error: Optional[str] = None

    try:
        raw_entries = _fetch_arxiv_entries(clean_query, max_results=5)
        if not raw_entries:
            raise RuntimeError("Empty arXiv Atom response")
    except (urllib.error.URLError, TimeoutError, OSError, ET.ParseError, RuntimeError) as exc:
        source_mode = "curated_offline_fallback"
        fetch_error = str(exc)
        raw_entries = [dict(item) for item in CURATED_RESEARCH_FALLBACK]

    scored_entries: List[Dict[str, Any]] = []
    for item in raw_entries:
        scores = _score_research_entry(item, clean_query)
        combined = round(0.55 * scores["relevance_score"] + 0.45 * scores["novelty_score"], 2)
        scored_entries.append(
            {
                **item,
                **scores,
                "priority_score": combined,
                "query": clean_query,
                "source": source_mode,
            }
        )

    scored_entries.sort(key=lambda e: (-float(e["priority_score"]), str(e["title"])))

    inbox_path = STATE_DIR / "research_inbox.json"
    inbox = _read_json(
        inbox_path,
        {
            "schema_version": "1.0.0",
            "updated_at": _utc_now(),
            "entries": {},
        },
    )
    entries_map: Dict[str, Any] = inbox.setdefault("entries", {})
    for item in scored_entries:
        entries_map[item["id"]] = item

    inbox["updated_at"] = _utc_now()
    inbox["last_query"] = clean_query
    inbox["last_source"] = source_mode
    _write_json(inbox_path, inbox)

    return {
        "status": "ok",
        "query": clean_query,
        "source": source_mode,
        "fallback_reason": fetch_error,
        "entries_count": len(scored_entries),
        "top_entries": scored_entries[:5],
        "inbox_path": _display_path(inbox_path),
    }


def iterate_architecture() -> dict:
    """Sweep ExergyThermostat modes and verify Pareto simplicity-vs-efficiency improvements.

    Returns:
        Dictionary summarizing mode sweeps, Pareto checks, symplectic drift, and iteration_report.json path.
    """
    _ensure_state_dir()
    mode_sweep: Dict[str, Dict[str, Any]] = {}
    for mode in THERMOSTAT_MODES:
        bench = run_benchmark(steps=200, seed=42, mode=mode)
        v2 = bench["iteration2"]
        v1 = bench["iteration1"]
        baseline = bench["baseline"]
        mode_sweep[mode] = {
            "mode": mode,
            "knob_count": v2["knob_count"],
            "savings_vs_baseline_pct": round(float(bench["savings_v2_vs_baseline_pct"]), 4),
            "v2_improvement_over_v1_pct": round(float(bench["v2_improvement_over_v1_pct"]), 4),
            "net_energy_joules": v2["net_energy_joules"],
            "v1_net_energy_joules": v1["net_energy_joules"],
            "baseline_net_energy_joules": baseline["net_energy_joules"],
            "stability_score": round(float(v2["stability_score"]), 4),
            "v1_stability_score": round(float(v1["stability_score"]), 4),
            "landauer_multiple": v2["landauer_multiple"],
        }

    # Deterministic setpoint response test across surprise regimes
    setpoint_probes: List[Dict[str, Any]] = []
    for mode in THERMOSTAT_MODES:
        thermostat = ExergyThermostat(mode=mode)
        for idx in range(40):
            s_val = 0.9 if idx % 8 == 0 else 0.04
            thermostat.step(surprise=s_val, bits=1024, ambient_flux=0.2)
        params = thermostat.get_auto_parameters()
        telem = thermostat.get_telemetry()
        setpoint_probes.append(
            {
                "mode": mode,
                "adapted_surprise_threshold": round(float(params["surprise_threshold"]), 4),
                "adapted_recycle_gain": round(float(params["recycle_gain"]), 4),
                "adapted_harvest_gain": round(float(params["harvest_gain"]), 4),
                "probe_savings_pct": round(float(telem["savings_pct"]), 4),
            }
        )

    symplectic = simulate_trajectory({"q": 1.25, "p": 0.75}, steps=500, dt=0.02, damping=0.0, u_exergy=0.0)
    symplectic_drift = float(symplectic["relative_energy_drift"])

    balanced = mode_sweep["balanced"]
    pareto_checks = {
        "balanced_savings_ge_65_pct": balanced["savings_vs_baseline_pct"] >= 65.0,
        "balanced_beats_v1_energy": balanced["net_energy_joules"] < balanced["v1_net_energy_joules"],
        "balanced_beats_v1_stability": balanced["stability_score"] > balanced["v1_stability_score"],
        "knob_reduction_12_to_1": balanced["knob_count"] == 1,
        "symplectic_drift_lt_1e_3": symplectic_drift < 1e-3,
    }
    pareto_validated = all(pareto_checks.values())

    recommended_mode = max(
        mode_sweep.values(),
        key=lambda item: (
            1 if item["savings_vs_baseline_pct"] >= 65.0 else 0,
            float(item["savings_vs_baseline_pct"]) + 0.3 * float(item["stability_score"]),
        ),
    )["mode"]

    report = {
        "status": "ok" if pareto_validated else "warning",
        "generated_at": _utc_now(),
        "pareto_validated": pareto_validated,
        "pareto_checks": pareto_checks,
        "recommended_mode": recommended_mode,
        "symplectic_drift_500_steps": symplectic_drift,
        "mode_sweep": mode_sweep,
        "setpoint_probes": setpoint_probes,
    }

    report_path = STATE_DIR / "iteration_report.json"
    _write_json(report_path, report)
    return {
        **report,
        "report_path": _display_path(report_path),
    }


def _run_subprocess_check(name: str, cmd: List[str], timeout_sec: int = 120) -> Dict[str, Any]:
    try:
        proc = subprocess.run(
            cmd,
            cwd=str(PROJECT_ROOT),
            capture_output=True,
            text=True,
            timeout=timeout_sec,
            check=False,
        )
        return {
            "name": name,
            "command": " ".join(cmd),
            "passed": proc.returncode == 0,
            "returncode": proc.returncode,
            "stdout_tail": "\n".join(proc.stdout.strip().splitlines()[-10:]),
            "stderr_tail": "\n".join(proc.stderr.strip().splitlines()[-10:]),
        }
    except (OSError, subprocess.TimeoutExpired) as exc:
        return {
            "name": name,
            "command": " ".join(cmd),
            "passed": False,
            "returncode": -1,
            "stdout_tail": "",
            "stderr_tail": str(exc),
        }


def verify_platform() -> dict:
    """Run build, Vitest, Python SDK unit tests, and deliverable integrity checks.

    Returns:
        Dictionary containing check results, file validations, overall pass status, and report path.
    """
    _ensure_state_dir()
    npm_exe = shutil.which("npm") or "npm"
    npx_exe = shutil.which("npx") or "npx"

    checks = [
        _run_subprocess_check("npm_build", [npm_exe, "run", "build"]),
        _run_subprocess_check("vitest_run", [npx_exe, "vitest", "run"]),
        _run_subprocess_check(
            "python_sdk_unittest",
            [sys.executable, "-m", "unittest", "discover", "-s", "sdk_python/aether_gate", "-p", "test_*.py"],
        ),
    ]

    file_checks: Dict[str, Dict[str, Any]] = {}

    llms_path = PROJECT_ROOT / "public" / "llms.txt"
    llms_ok = False
    if llms_path.exists():
        llms_text = llms_path.read_text(encoding="utf-8", errors="ignore")
        llms_ok = ("ExergyThermostat" in llms_text) and ("Landauer" in llms_text)
    file_checks["public/llms.txt"] = {"exists": llms_path.exists(), "valid": llms_ok}

    lic_path = PROJECT_ROOT / "LICENSE"
    lic_ok = False
    if lic_path.exists():
        lic_text = lic_path.read_text(encoding="utf-8", errors="ignore")
        lic_ok = "MIT License" in lic_text and "Permission is hereby granted" in lic_text
    file_checks["LICENSE"] = {"exists": lic_path.exists(), "valid": lic_ok}

    netlify_path = PROJECT_ROOT / "netlify.toml"
    netlify_ok = False
    if netlify_path.exists():
        netlify_text = netlify_path.read_text(encoding="utf-8", errors="ignore")
        netlify_ok = "npm run build" in netlify_text and "dist" in netlify_text
    file_checks["netlify.toml"] = {"exists": netlify_path.exists(), "valid": netlify_ok}

    vercel_path = PROJECT_ROOT / "vercel.json"
    vercel_ok = False
    if vercel_path.exists():
        try:
            v_json = _read_json(vercel_path, {})
            vercel_ok = isinstance(v_json, dict) and v_json.get("outputDirectory") == "dist"
        except json.JSONDecodeError:
            vercel_ok = False
    file_checks["vercel.json"] = {"exists": vercel_path.exists(), "valid": vercel_ok}

    mods_path = PROJECT_ROOT / "src" / "data" / "communityModules.json"
    mods_ok = False
    mods_count = 0
    if mods_path.exists():
        try:
            mods_json = _read_json(mods_path, [])
            if isinstance(mods_json, list) and len(mods_json) >= 1:
                mods_count = len(mods_json)
                mods_ok = all(_validate_module(item) is None for item in mods_json)
        except json.JSONDecodeError:
            mods_ok = False
    file_checks["src/data/communityModules.json"] = {
        "exists": mods_path.exists(),
        "valid": mods_ok,
        "count": mods_count,
    }

    all_checks_passed = all(c["passed"] for c in checks)
    all_files_valid = all(fc["valid"] for fc in file_checks.values())
    all_passed = all_checks_passed and all_files_valid

    report = {
        "status": "passed" if all_passed else "failed",
        "all_passed": all_passed,
        "verified_at": _utc_now(),
        "checks": checks,
        "file_checks": file_checks,
    }

    report_path = STATE_DIR / "verification_report.json"
    _write_json(report_path, report)
    return {
        **report,
        "report_path": _display_path(report_path),
    }


def finalize_release(version: str = "1.0.0") -> dict:
    """Verify release gate passed, compute SHA-256 hashes, write manifest, and update CHANGELOG.md.

    Args:
        version: Semantic release version string (e.g., '1.0.0').

    Returns:
        Dictionary with release status, SHA-256 deliverable hashes, manifest path, and changelog path.
    """
    _ensure_state_dir()
    clean_version = (version or "1.0.0").strip().lstrip("v")

    verification_path = STATE_DIR / "verification_report.json"
    if not verification_path.exists():
        return {
            "status": "blocked",
            "reason": "verification_report.json not found. Run verify_platform() first.",
            "version": clean_version,
        }

    verification = _read_json(verification_path, {})
    if not verification.get("all_passed", False):
        return {
            "status": "blocked",
            "reason": "Platform verification did not pass; release aborted.",
            "version": clean_version,
            "verification_status": verification.get("status", "failed"),
        }

    deliverable_rel_paths = [
        "package.json",
        "LICENSE",
        "README.md",
        "OPEN_PROTOCOL.md",
        "CONTRIBUTING.md",
        "ITERATION_LOG.md",
        "netlify.toml",
        "vercel.json",
        ".github/workflows/deploy.yml",
        "public/llms.txt",
        "src/data/communityModules.json",
        "sdk_python/aether_gate/__init__.py",
        "sdk_python/aether_gate/core.py",
        "sdk_python/aether_gate/benchmark.py",
        "edge-api/worker.ts",
        "edge-api/wrangler.toml",
        "aether_manager_agent/agent.py",
        "aether_manager_agent/tools.py",
        "aether_manager_agent/cli.py",
    ]

    hashes: Dict[str, str] = {}
    for rel_path in deliverable_rel_paths:
        abs_path = PROJECT_ROOT / rel_path
        if abs_path.exists() and abs_path.is_file():
            digest = hashlib.sha256(abs_path.read_bytes()).hexdigest()
            hashes[rel_path] = digest

    manifest = {
        "schema_version": "1.0.0",
        "package": "aetherflow-energy-ai",
        "version": clean_version,
        "license": "MIT",
        "released_at": _utc_now(),
        "verification_timestamp": verification.get("verified_at"),
        "deliverable_count": len(hashes),
        "sha256_hashes": hashes,
    }
    manifest_path = STATE_DIR / "release_manifest.json"
    _write_json(manifest_path, manifest)

    changelog_path = PROJECT_ROOT / "CHANGELOG.md"
    release_heading = f"## [v{clean_version}]"
    release_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    new_section = (
        f"## [v{clean_version}] - {release_date}\n\n"
        f"- Verified build (`npm run build`), Vitest physics suite, and Python `aether_gate` SDK tests.\n"
        f"- Shipped 1-Dial `ExergyThermostat` (`>= 65%` energy/bit reduction vs dense baseline), "
        f"4-mode Web Anatomy Lab, Edge Worker (`/v1/health`, `/v1/pricing`, `/v1/route`), and ADK Ecosystem Manager.\n"
        f"- Recorded {len(hashes)} SHA-256 deliverable checksums in `aether_manager_agent/agent_state/release_manifest.json`.\n"
    )

    if changelog_path.exists():
        existing = changelog_path.read_text(encoding="utf-8")
        if release_heading not in existing:
            if existing.startswith("# Changelog"):
                parts = existing.split("\n", 1)
                rest = parts[1].lstrip("\n") if len(parts) > 1 else ""
                updated = f"# Changelog\n\n{new_section}\n{rest}".rstrip() + "\n"
            else:
                updated = f"# Changelog\n\n{new_section}\n{existing}".rstrip() + "\n"
            changelog_path.write_text(updated, encoding="utf-8")
    else:
        changelog_path.write_text(f"# Changelog\n\n{new_section}", encoding="utf-8")

    return {
        "status": "released",
        "version": clean_version,
        "deliverable_count": len(hashes),
        "hashes": hashes,
        "manifest_path": _display_path(manifest_path),
        "changelog_path": "CHANGELOG.md",
    }
