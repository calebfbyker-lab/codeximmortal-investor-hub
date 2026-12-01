import json, os, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import daily as D


def make(fail=None):
    calls = []

    def step(name, cmd, cwd):
        calls.append((name, cmd))
        return {"step": name, "ok": name != fail, "rc": 0 if name != fail else 1, "tail": "t"}
    return calls, step


def repo():
    d = tempfile.mkdtemp()
    for sub in ("ctp/tests", "agents/tests"):
        os.makedirs(os.path.join(d, sub))
    return d


class T(unittest.TestCase):
    def test_all_green_runs_runner_dry(self):
        calls, step = make()
        res = D.run_daily(repo(), tempfile.mkdtemp(), False, step, True)
        names = [c[0] for c in calls]
        self.assertEqual(names[0], "guardian")
        self.assertEqual(names[-2:], ["scan", "runner"])
        self.assertNotIn("--live", calls[-1][1])
        self.assertTrue(all(r["ok"] for r in res))

    def test_guardian_failure_stops_before_runner(self):
        calls, step = make("guardian")
        res = D.run_daily(repo(), tempfile.mkdtemp(), False, step, True)
        self.assertEqual([c[0] for c in calls], ["guardian"])
        self.assertTrue(res[-1].get("skipped"))

    def test_test_failure_stops_before_runner(self):
        calls, step = make("tests:ctp/tests")
        D.run_daily(repo(), tempfile.mkdtemp(), False, step, True)
        self.assertNotIn("runner", [c[0] for c in calls])

    def test_kill_switch_runs_nothing(self):
        calls, step = make()
        st = tempfile.mkdtemp()
        open(os.path.join(st, "STOP"), "w").close()
        res = D.run_daily(repo(), st, False, step, True)
        self.assertEqual(calls, [])
        self.assertTrue(res[0]["skipped"])

    def test_no_fcntl_skips_runner_but_checks_run(self):
        calls, step = make()
        res = D.run_daily(repo(), tempfile.mkdtemp(), False, step, False)
        self.assertNotIn("runner", [c[0] for c in calls])
        self.assertIn("fcntl", res[-1]["tail"])

    def test_live_only_when_asked(self):
        calls, step = make()
        D.run_daily(repo(), tempfile.mkdtemp(), True, step, True)
        self.assertIn("--live", calls[-1][1])

    def test_log_written(self):
        calls, step = make()
        st = tempfile.mkdtemp()
        D.run_daily(repo(), st, False, step, True)
        with open(os.path.join(st, "daily.jsonl"), encoding="utf-8") as f:
            rows = [json.loads(l) for l in f]
        self.assertEqual(len(rows), len(calls))

    def test_real_step_reports_failure(self):
        r = D.run_step("x", [sys.executable, "-c", "import sys; sys.exit(3)"], ".")
        self.assertEqual((r["ok"], r["rc"]), (False, 3))
        r = D.run_step("y", ["definitely-not-a-program-xyz"], ".")
        self.assertFalse(r["ok"])


if __name__ == "__main__":
    unittest.main()
