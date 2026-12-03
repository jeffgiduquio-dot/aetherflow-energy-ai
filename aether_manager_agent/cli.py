"""Command-line interface for running the AetherFlow Autonomous Manager Agent locally."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict

from aether_manager_agent.tools import (
    STATE_DIR,
    explore_research,
    finalize_release,
    generate_engagement,
    iterate_architecture,
    reward_contributor,
    verify_platform,
)


def _load_status() -> Dict[str, Any]:
    files = (
        "ledger.json",
        "engagement_digest.md",
        "research_inbox.json",
        "iteration_report.json",
        "verification_report.json",
        "release_manifest.json",
    )
    state: Dict[str, Any] = {}
    for fname in files:
        fpath: Path = STATE_DIR / fname
        if not fpath.exists():
            state[fname] = {"exists": False}
        elif fname.endswith(".json"):
            data = json.loads(fpath.read_text(encoding="utf-8"))
            state[fname] = {
                "exists": True,
                "size_bytes": fpath.stat().st_size,
                "summary_keys": list(data.keys()) if isinstance(data, dict) else "array",
            }
        else:
            state[fname] = {
                "exists": True,
                "size_bytes": fpath.stat().st_size,
            }
    return {"status": "ok", "state_dir": str(STATE_DIR), "artifacts": state}


def run_cycle(
    module_input: str = "src/data/communityModules.json",
    query: str = "thermodynamic computing energy efficient AI",
    version: str = "1.0.0",
) -> Dict[str, Any]:
    """Execute all 6 autonomous manager pillars sequentially and return a JSON summary."""
    reward_res = reward_contributor(module_input)
    engage_res = generate_engagement()
    explore_res = explore_research(query)
    iterate_res = iterate_architecture()
    verify_res = verify_platform()
    finalize_res = finalize_release(version)

    overall_ok = (
        reward_res.get("status") == "ok"
        and engage_res.get("status") == "ok"
        and explore_res.get("status") == "ok"
        and iterate_res.get("pareto_validated") is True
        and verify_res.get("all_passed") is True
        and finalize_res.get("status") == "released"
    )

    return {
        "status": "ok" if overall_ok else "incomplete",
        "pillars": {
            "1_reward": reward_res,
            "2_engage": engage_res,
            "3_explore": explore_res,
            "4_iterate": iterate_res,
            "5_verify": verify_res,
            "6_finalize": finalize_res,
        },
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m aether_manager_agent.cli",
        description="AetherFlow Autonomous Ecosystem Manager CLI",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_cycle = sub.add_parser("run-cycle", help="Run all 6 autonomous pillars sequentially")
    p_cycle.add_argument("--input", default="src/data/communityModules.json")
    p_cycle.add_argument("--query", default="thermodynamic computing energy efficient AI")
    p_cycle.add_argument("--version", default="1.0.0")

    p_reward = sub.add_parser("reward", help="Evaluate community modules and update ledger")
    p_reward.add_argument("--input", default="src/data/communityModules.json")

    sub.add_parser("engage", help="Generate weekly challenges and leaderboard digest")

    p_explore = sub.add_parser("explore", help="Explore and score thermodynamic AI research")
    p_explore.add_argument("--query", default="thermodynamic computing energy efficient AI")

    sub.add_parser("iterate", help="Sweep ExergyThermostat modes and verify Pareto optimality")
    sub.add_parser("verify", help="Run build, Vitest, Python SDK tests, and deliverable checks")

    p_finalize = sub.add_parser("finalize", help="Finalize release manifest and CHANGELOG.md")
    p_finalize.add_argument("--version", default="1.0.0")

    sub.add_parser("status", help="Show current agent_state artifact status")

    args = parser.parse_args(argv)

    if args.command == "run-cycle":
        result = run_cycle(module_input=args.input, query=args.query, version=args.version)
        print(json.dumps(result, indent=2))
        return 0 if result["status"] == "ok" else 1
    if args.command == "reward":
        result = reward_contributor(args.input)
        print(json.dumps(result, indent=2))
        return 0 if result.get("status") == "ok" else 1
    if args.command == "engage":
        result = generate_engagement()
        print(json.dumps(result, indent=2))
        return 0 if result.get("status") == "ok" else 1
    if args.command == "explore":
        result = explore_research(args.query)
        print(json.dumps(result, indent=2))
        return 0 if result.get("status") == "ok" else 1
    if args.command == "iterate":
        result = iterate_architecture()
        print(json.dumps(result, indent=2))
        return 0 if result.get("pareto_validated") else 1
    if args.command == "verify":
        result = verify_platform()
        print(json.dumps(result, indent=2))
        return 0 if result.get("all_passed") else 1
    if args.command == "finalize":
        result = finalize_release(args.version)
        print(json.dumps(result, indent=2))
        return 0 if result.get("status") == "released" else 1
    if args.command == "status":
        result = _load_status()
        print(json.dumps(result, indent=2))
        return 0

    return 1


if __name__ == "__main__":
    sys.exit(main())
