import json
import pathlib
import sys
import unittest

HERE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))
import validate as V  # noqa: E402

EX = HERE / "examples"


def ledger():
    return json.loads((EX / "events.example.json").read_text())


def rehash(led):
    prev = V.GENESIS
    for ev in led["events"]:
        ev["prev"] = prev
        ev["hash"] = V.event_hash(ev)
        prev = ev["hash"]
    return led


class TestLedger(unittest.TestCase):
    def test_example_ledger_ok(self):
        self.assertEqual(V.check_ledger(ledger()), [])

    def test_empty_ledger_ok(self):
        self.assertEqual(V.check_ledger({"ctp": "0.1", "events": []}), [])

    def test_tamper_detected(self):
        led = ledger()
        led["events"][0]["agent_id"] = "someone-else"
        self.assertTrue(any("hash does not match" in e for e in V.check_ledger(led)))

    def test_broken_chain_detected(self):
        led = ledger()
        led["events"][1]["prev"] = "f" * 64
        self.assertTrue(any("prev does not match" in e for e in V.check_ledger(led)))

    def test_seq_gap_detected(self):
        led = ledger()
        led["events"][1]["seq"] = 5
        self.assertTrue(any("seq should be" in e for e in V.check_ledger(led)))

    def test_verified_needs_independent_run(self):
        led = ledger()
        led["events"][1]["city_state"] = "verified"
        self.assertTrue(V.check_ledger(rehash(led)))

    def test_verified_ok_only_with_verifier(self):
        led = ledger()
        ev = led["events"][1]
        ev["city_state"] = "verified"
        ev["evidence"]["test_kind"] = "independent"
        ev["evidence"]["verifier"] = "example-reviewer"
        self.assertEqual(V.check_ledger(rehash(led)), [])

    def test_built_requires_signature(self):
        led = ledger()
        led["events"][0]["city_state"] = "built"
        self.assertTrue(V.check_ledger(rehash(led)))

    def test_completed_requires_evidence(self):
        led = ledger()
        del led["events"][0]["evidence"]["head_sha"]
        self.assertTrue(V.check_ledger(rehash(led)))

    def test_secret_pattern_blocked(self):
        led = ledger()
        led["events"][0]["evidence"]["files"] = ["ghp_" + "a" * 30]
        self.assertTrue(any("blocked pattern" in e for e in V.check_ledger(rehash(led))))

    def test_non_github_pr_url_rejected(self):
        led = ledger()
        led["events"][0]["evidence"]["pr_url"] = "https://evil.example/pull/1"
        self.assertTrue(V.check_ledger(rehash(led)))


class TestGrantAndTool(unittest.TestCase):
    def grant(self):
        return json.loads((EX / "grant.example.json").read_text())

    def test_grant_ok(self):
        self.assertEqual(V.check_grant(self.grant()), [])

    def test_human_only_tool_rejected(self):
        g = self.grant()
        g["tools"].append("repo.merge")
        self.assertTrue(any("human-only" in e for e in V.check_grant(g)))

    def test_expired_grant_rejected(self):
        g = self.grant()
        g["expires"] = "2020-01-01T00:00:00Z"
        self.assertIn("grant expired", V.check_grant(g))

    def test_tool_ok(self):
        t = json.loads((EX / "tool.repo.propose_change.json").read_text())
        self.assertEqual(V.check_tool(t), [])

    def test_propose_tool_needs_human_gate(self):
        t = json.loads((EX / "tool.repo.propose_change.json").read_text())
        t["x-city"]["gate"] = "none"
        self.assertTrue(V.check_tool(t))

    def test_human_only_tool_cannot_be_exposed(self):
        t = json.loads((EX / "tool.repo.propose_change.json").read_text())
        t["name"] = "repo.merge"
        self.assertTrue(any("human-only" in e for e in V.check_tool(t)))


if __name__ == "__main__":
    unittest.main()
