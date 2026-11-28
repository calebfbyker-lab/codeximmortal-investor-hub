import unittest
from codeximmortal_demo.demo import run
from codeximmortal_demo.journal import Journal
from codeximmortal_demo.agents import Sentinel
from codeximmortal_demo.data import generate


class DemoTests(unittest.TestCase):
    def test_chain_verifies(self):
        self.assertTrue(run()["chain_ok"])

    def test_tamper_detected(self):
        self.assertTrue(run()["tamper_detected"])

    def test_empty_journal_edit_detected(self):
        j = Journal(); j.append("A", "k", {"x": 1}); j.append("A", "k", {"x": 2})
        j.entries[0]["payload"]["x"] = 99
        self.assertFalse(j.verify()[0])

    def test_baseline_has_no_findings(self):
        base = [e for e in generate() if not e.id.startswith("E9")]
        self.assertEqual(Sentinel().analyze(base), [])

    def test_planted_anomalies_found(self):
        ids = {f.event_id for f in Sentinel().analyze(generate())}
        self.assertTrue({"E900", "E901", "E902", "E903"} <= ids)

    def test_restricted_action_pending_without_approval(self):
        r = run()
        restricted = [(a, s) for a, s in r["results"] if a.requires_human]
        self.assertTrue(restricted)
        self.assertTrue(all(s == "PENDING_HUMAN" for _, s in restricted))

    def test_restricted_action_runs_only_after_approval(self):
        r = run()
        aid = [a.id for a, _ in r["results"] if a.requires_human][0]
        r2 = run(approve=[aid])
        status = {a.id: s for a, s in r2["results"]}[aid]
        self.assertEqual(status, "SIMULATED_EXECUTED")

    def test_deterministic(self):
        self.assertEqual(run()["journal"].entries[-2]["hash"], run()["journal"].entries[-2]["hash"])


if __name__ == "__main__":
    unittest.main()
