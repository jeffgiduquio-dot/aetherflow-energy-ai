"""Unit and integration tests for aether_manager_agent."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import aether_manager_agent.cli as cli_mod
import aether_manager_agent.tools as tools_mod
from aether_manager_agent.agent import root_agent


class TestAdkAgentRegistration(unittest.TestCase):
    def test_root_agent_metadata_and_tools(self) -> None:
        self.assertEqual(root_agent.name, "aether_ecosystem_manager")
        self.assertEqual(root_agent.model, "gemini-2.5-flash")
        tool_names = {getattr(t, "__name__", getattr(t, "name", str(t))) for t in root_agent.tools}
        expected = {
            "reward_contributor",
            "generate_engagement",
            "explore_research",
            "iterate_architecture",
            "verify_platform",
            "finalize_release",
        }
        self.assertEqual(tool_names, expected)


class TestAutonomousTools(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp_state = Path(self._tmp.name) / "agent_state"
        self.tmp_state.mkdir(parents=True, exist_ok=True)
        self._orig_tools_state = tools_mod.STATE_DIR
        self._orig_cli_state = cli_mod.STATE_DIR
        tools_mod.STATE_DIR = self.tmp_state
        cli_mod.STATE_DIR = self.tmp_state

    def tearDown(self) -> None:
        tools_mod.STATE_DIR = self._orig_tools_state
        cli_mod.STATE_DIR = self._orig_cli_state
        self._tmp.cleanup()

    def test_1_reward_contributor_persists_ledger(self) -> None:
        res = tools_mod.reward_contributor("src/data/communityModules.json")
        self.assertEqual(res["status"], "ok")
        self.assertEqual(res["evaluated_count"], 4)
        self.assertEqual(res["invalid_count"], 0)
        self.assertGreater(res["total_xp"], 0)
        self.assertGreater(res["total_bounty_credits_usd"], 0.0)
        for mod in res["modules"]:
            self.assertGreaterEqual(mod["simulated_savings_pct"], 50.0)

        ledger_file = self.tmp_state / "ledger.json"
        self.assertTrue(ledger_file.exists())
        ledger = json.loads(ledger_file.read_text(encoding="utf-8"))
        self.assertEqual(len(ledger["modules"]), 4)
        self.assertEqual(len(ledger["contributors"]), 4)

    def test_1b_reward_contributor_rejects_invalid_inline_json(self) -> None:
        bad_json = json.dumps({"id": "bad-mod", "name": "Missing Fields"})
        res = tools_mod.reward_contributor(bad_json)
        self.assertEqual(res["status"], "error")
        self.assertEqual(res["evaluated_count"], 0)
        self.assertEqual(res["invalid_count"], 1)

    def test_2_generate_engagement_creates_digest(self) -> None:
        tools_mod.reward_contributor("src/data/communityModules.json")
        res = tools_mod.generate_engagement()
        self.assertEqual(res["status"], "ok")
        self.assertEqual(res["leaderboard_count"], 4)
        self.assertGreaterEqual(len(res["challenges"]), 3)
        digest_file = self.tmp_state / "engagement_digest.md"
        self.assertTrue(digest_file.exists())
        digest_text = digest_file.read_text(encoding="utf-8")
        self.assertIn("Beat the Landauer Baseline", digest_text)
        self.assertIn("Top Contributor Leaderboard", digest_text)

    def test_3_explore_research_offline_fallback_and_persistence(self) -> None:
        with mock.patch.object(tools_mod, "_fetch_arxiv_entries", side_effect=TimeoutError("offline")):
            res = tools_mod.explore_research("thermodynamic computing energy efficient AI")
        self.assertEqual(res["status"], "ok")
        self.assertEqual(res["source"], "curated_offline_fallback")
        self.assertGreaterEqual(res["entries_count"], 5)
        for entry in res["top_entries"]:
            self.assertGreater(entry["relevance_score"], 40.0)
            self.assertGreater(entry["novelty_score"], 50.0)

        inbox_file = self.tmp_state / "research_inbox.json"
        self.assertTrue(inbox_file.exists())
        inbox = json.loads(inbox_file.read_text(encoding="utf-8"))
        self.assertEqual(inbox["last_source"], "curated_offline_fallback")
        self.assertGreaterEqual(len(inbox["entries"]), 5)

    def test_4_iterate_architecture_validates_pareto(self) -> None:
        res = tools_mod.iterate_architecture()
        self.assertEqual(res["status"], "ok")
        self.assertTrue(res["pareto_validated"])
        self.assertLess(res["symplectic_drift_500_steps"], 1e-3)
        balanced = res["mode_sweep"]["balanced"]
        self.assertGreaterEqual(balanced["savings_vs_baseline_pct"], 65.0)
        self.assertEqual(balanced["knob_count"], 1)
        self.assertTrue((self.tmp_state / "iteration_report.json").exists())

    def test_5_verify_platform_and_6_finalize_release_gate(self) -> None:
        # First ensure finalize_release blocks if verification_report.json is absent
        blocked = tools_mod.finalize_release("1.0.0")
        self.assertEqual(blocked["status"], "blocked")

        # Write a failing report -> must still block
        (self.tmp_state / "verification_report.json").write_text(
            json.dumps({"all_passed": False, "status": "failed"}),
            encoding="utf-8",
        )
        blocked_fail = tools_mod.finalize_release("1.0.0")
        self.assertEqual(blocked_fail["status"], "blocked")

        # Run real verify_platform against current repository
        ver_res = tools_mod.verify_platform()
        self.assertTrue((self.tmp_state / "verification_report.json").exists())
        self.assertEqual(len(ver_res["checks"]), 3)
        self.assertTrue(ver_res["file_checks"]["LICENSE"]["valid"])
        self.assertTrue(ver_res["file_checks"]["public/llms.txt"]["valid"])
        self.assertTrue(ver_res["file_checks"]["netlify.toml"]["valid"])
        self.assertTrue(ver_res["file_checks"]["vercel.json"]["valid"])
        self.assertTrue(ver_res["file_checks"]["src/data/communityModules.json"]["valid"])
        self.assertTrue(ver_res["all_passed"], f"verify_platform checks failed: {ver_res}")

        # Verify SHA-256 manifest generation into tmp_state and idempotent CHANGELOG.md update
        rel_res = tools_mod.finalize_release("1.0.0")
        self.assertEqual(rel_res["status"], "released")
        self.assertGreaterEqual(rel_res["deliverable_count"], 10)
        self.assertTrue((self.tmp_state / "release_manifest.json").exists())
        self.assertTrue((tools_mod.PROJECT_ROOT / "CHANGELOG.md").exists())

    def test_cli_run_cycle_and_status(self) -> None:
        with mock.patch.object(tools_mod, "_fetch_arxiv_entries", side_effect=TimeoutError("offline-test")):
            cycle = cli_mod.run_cycle(version="1.0.0")
        self.assertEqual(cycle["status"], "ok")
        self.assertEqual(len(cycle["pillars"]), 6)

        status = cli_mod._load_status()
        self.assertEqual(status["status"], "ok")
        for fname in (
            "ledger.json",
            "engagement_digest.md",
            "research_inbox.json",
            "iteration_report.json",
            "verification_report.json",
            "release_manifest.json",
        ):
            self.assertTrue(status["artifacts"][fname]["exists"], f"Missing {fname}")


if __name__ == "__main__":
    unittest.main()
