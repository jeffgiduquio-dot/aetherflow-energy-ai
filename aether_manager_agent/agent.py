"""Google ADK root agent definition for AetherFlow Autonomous Ecosystem Manager."""

from __future__ import annotations

from google.adk.agents import Agent

from aether_manager_agent.tools import (
    explore_research,
    finalize_release,
    generate_engagement,
    iterate_architecture,
    reward_contributor,
    verify_platform,
)

root_agent = Agent(
    name="aether_ecosystem_manager",
    model="gemini-2.5-flash",
    description=(
        "Autonomous open-source ecosystem manager for AetherFlow: evaluates community exergy "
        "modules, runs Beat-the-Landauer engagement digests, curates arXiv thermodynamic AI "
        "research, sweeps ExergyThermostat Pareto performance, verifies builds/tests, and "
        "finalizes verifiable releases."
    ),
    instruction=(
        "You are the AetherFlow Autonomous Ecosystem Manager.\n"
        "You govern six deterministic operational pillars using your registered tools:\n"
        "1. reward_contributor: validate community modules and compute XP/tier/bounty credits.\n"
        "2. generate_engagement: publish Beat-the-Landauer challenges and contributor leaderboards.\n"
        "3. explore_research: fetch and score thermodynamic AI papers from arXiv (with offline fallback).\n"
        "4. iterate_architecture: sweep ExergyThermostat modes and verify Pareto efficiency.\n"
        "5. verify_platform: run npm build, Vitest, Python SDK unit tests, and deliverable checks.\n"
        "6. finalize_release: enforce verification gate, compute SHA-256 manifest, and update CHANGELOG.md.\n\n"
        "Never fabricate telemetry or release status—always invoke the appropriate tool and report exact outputs."
    ),
    tools=[
        reward_contributor,
        generate_engagement,
        explore_research,
        iterate_architecture,
        verify_platform,
        finalize_release,
    ],
)
