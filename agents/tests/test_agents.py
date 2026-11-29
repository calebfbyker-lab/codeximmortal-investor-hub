import json, os, pathlib, shutil, subprocess, sys, tempfile, unittest
from datetime import date

AG = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(AG))
import claims_lint as L  # noqa: E402
import runner as R  # noqa: E402
import skills as S  # noqa: E402

RULES = json.loads((AG / "rules.json").read_text())
HDR = "id,claim,evidence_level,evidence_path,limitations,as_of\n"
GOOD = HDR + "C01,Demo runs,built,demo/README.md,Synthetic only,2026-11-29\nC02,Unknown thing,unknown,none,Not done,2026-11-29\n"
TODAY = date(2026, 11, 30)


def lint_text(text, paths=False):
    d = tempfile.mkdtemp()
    pathlib.Path(d, "claims.csv").write_text(text)
    return L.lint(d, RULES, TODAY, check_paths=paths)


class TestLint(unittest.TestCase):
    def test_good(self):
        self.assertEqual(lint_text(GOOD), ([], []))

    def test_built_without_artifact(self):
        e, _ = lint_text(HDR + "C16,Toolkit,built,project package files (not yet in this repo),Unverified,2026-11-29\n")
        self.assertTrue(any("checkable artifact" in x for x in e))

    def test_bad_level_dup_and_limits(self):
        e, _ = lint_text(HDR + "C01,a,verified,x/y.md,,2026-11-29\nC01,b,built,x/y.md,ok,2026-11-29\n")
        self.assertTrue(any("unknown evidence level" in x for x in e))
        self.assertTrue(any("duplicate" in x for x in e))
        self.assertTrue(any("limitations are required" in x for x in e))

    def test_banned_and_forecast(self):
        e, _ = lint_text(HDR + "C01,Guaranteed returns,specified,none,x,2026-11-29\nC02,Revenue will grow fast,specified,none,x,2026-11-29\n")
        self.assertEqual(len([x for x in e if "banned" in x or "forecast" in x]), 2)

    def test_valuation_needs_arithmetic_label(self):
        e, _ = lint_text(HDR + "C01,Company value of $50M,specified,none,Looks good,2026-11-29\n")
        self.assertTrue(any("valuation" in x for x in e))
        e, _ = lint_text(HDR + "C01,Company value of $50M,specified,none,Arithmetic only,2026-11-29\n")
        self.assertEqual(e, [])

    def test_revenue_claim_needs_invoice(self):
        e, _ = lint_text(HDR + "C01,Customer revenue exists,built,docs/a.md,x,2026-11-29\n")
        self.assertTrue(any("invoice" in x for x in e))
        e, _ = lint_text(HDR + "C01,Customer revenue exists,built,docs/invoice-1.md,x,2026-11-29\n")
        self.assertEqual(e, [])

    def test_product_name_is_not_revenue_claim(self):
        e, _ = lint_text(HDR + "C05,CodexRevenueOS catalog slice merged,built,docs/p.md,x,2026-11-29\n")
        self.assertEqual(e, [])

    def test_stale_warns_and_bad_date_errors(self):
        _, w = lint_text(HDR + "C01,a,specified,none,x,2026-01-01\n")
        self.assertTrue(w)
        e, _ = lint_text(HDR + "C01,a,specified,none,x,yesterday\n")
        self.assertTrue(any("ISO date" in x for x in e))

    def test_missing_path(self):
        e, _ = lint_text(GOOD, paths=True)
        self.assertTrue(any("not found" in x for x in e))

    def test_header(self):
        e, _ = lint_text("a,b\n1,2\n")
        self.assertTrue(any("header" in x for x in e))


def git(d, *a):
    return subprocess.run(["git", "-C", str(d)] + list(a), capture_output=True, text=True, check=True).stdout


def make_repo(extra_backend=None):
    tmp = pathlib.Path(tempfile.mkdtemp())
    repo, state = tmp / "repo", tmp / "state"
    repo.mkdir()
    git(repo, "init", "-q", "-b", "main")
    (repo / "agents").mkdir()
    for f in ("rules.json", "claims_lint.py", "sandbox.sh", "runner.py"):
        shutil.copy(AG / f, repo / "agents" / f)
    (repo / "claims.csv").write_text(GOOD)
    (repo / "demo").mkdir()
    (repo / "demo" / "README.md").write_text("demo\n")
    R.update_protected(repo)
    git(repo, "add", "-A")
    git(repo, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "init")
    state.mkdir()
    backend = tmp / "backend.py"
    backend.write_text(extra_backend or "import os,json\nt=json.load(open(os.environ['TASK_FILE']))\nopen('docs_note.md','w').write('note for '+t['id']+'\\n')\n")
    (state / "config.json").write_text(json.dumps({"backend_cmd": [sys.executable, str(backend)], "sandbox": False}))
    R.enqueue(state, "add note")
    return repo, state


class TestRunner(unittest.TestCase):
    def setUp(self):
        os.environ["AGENT_ALLOW_UNSANDBOXED"] = "1"

    def test_dry_run_ok_and_leaves_no_branch(self):
        repo, state = make_repo()
        out = R.run_once(repo, state)
        self.assertEqual(out["result"], "dry_run_ok", out)
        self.assertNotIn("agent/", git(repo, "branch"))
        self.assertTrue(list((state / "tasks").glob("*.json")))
        self.assertEqual(git(repo, "worktree", "list").count("\n"), 1)

    def test_kill_switch(self):
        repo, state = make_repo()
        (state / "STOP").write_text("")
        self.assertEqual(R.run_once(repo, state)["result"], "stopped")

    def test_lock_held(self):
        import fcntl
        repo, state = make_repo()
        f = open(state / "lock", "w")
        fcntl.flock(f, fcntl.LOCK_EX)
        self.assertEqual(R.run_once(repo, state)["result"], "locked")

    def test_protected_tamper_blocks_run(self):
        repo, state = make_repo()
        (repo / "agents" / "rules.json").write_text("{}")
        self.assertEqual(R.run_once(repo, state)["result"], "protected_violation")

    def test_missing_manifest_blocks_run(self):
        repo, state = make_repo()
        (repo / "agents" / "PROTECTED.sha256").unlink()
        self.assertEqual(R.run_once(repo, state)["result"], "protected_violation")

    def test_backend_cannot_edit_protected(self):
        repo, state = make_repo("open('agents/rules.json','a').write(' ')\n")
        out = R.run_once(repo, state)
        self.assertEqual(out["result"], "rejected")
        self.assertIn("agents/rules.json", json.dumps(out["checks"]))

    def test_secret_in_diff_rejected(self):
        repo, state = make_repo("open('x.md','w').write('ghp_'+'a'*30)\n")
        self.assertEqual(R.run_once(repo, state)["result"], "rejected")

    def test_lint_failure_rejected(self):
        repo, state = make_repo("open('claims.csv','a').write('C03,x,verified,none,y,2026-11-29\\n')\n")
        self.assertEqual(R.run_once(repo, state)["result"], "rejected")

    def test_size_cap(self):
        repo, state = make_repo("for i in range(25):\n    open('f%d.md' % i,'w').write('x')\n")
        self.assertEqual(R.run_once(repo, state)["result"], "rejected")

    def test_no_backend_fails_safely(self):
        repo, state = make_repo()
        (state / "config.json").write_text(json.dumps({"backend_cmd": [], "sandbox": False}))
        out = R.run_once(repo, state)
        self.assertEqual(out["result"], "failed")
        self.assertIn("no backend", out["error"])

    def test_unsandboxed_requires_env(self):
        os.environ.pop("AGENT_ALLOW_UNSANDBOXED")
        repo, state = make_repo()
        self.assertIn("AGENT_ALLOW_UNSANDBOXED", R.run_once(repo, state)["error"])

    def test_rate_limit(self):
        repo, state = make_repo()
        for _ in range(4):
            R.log(state, result="dry_run_ok")
        self.assertEqual(R.run_once(repo, state)["result"], "rate_limited")

    def test_no_tasks(self):
        repo, state = make_repo()
        (state / "tasks" / "T-0001.json").unlink()
        self.assertEqual(R.run_once(repo, state)["result"], "no_tasks")

    def test_ledger_event_hash_chain(self):
        repo, state = make_repo()
        cfg = R.load_cfg(state)
        R.append_event(state, {"id": "T-0001"}, cfg, "https://github.com/a/b/pull/1", "a" * 40, ["x.md"])
        R.append_event(state, {"id": "T-0002"}, cfg, "https://github.com/a/b/pull/2", "b" * 40, ["y.md"])
        led = json.loads((state / "ledger.json").read_text())
        self.assertEqual(led["events"][1]["prev"], led["events"][0]["hash"])
        self.assertEqual(led["events"][0]["hash"], R.event_hash(led["events"][0]))


class TestSandbox(unittest.TestCase):
    def test_sandbox_blocks_network_and_home(self):
        if not shutil.which("bwrap"):
            self.skipTest("bwrap not installed")
        wd = tempfile.mkdtemp()
        probe = "import socket,os,sys\ntry:\n    socket.create_connection(('1.1.1.1',80),timeout=2); net='open'\nexcept OSError: net='blocked'\nprint(net, os.path.exists(os.path.expanduser('~/.bashrc')))\n"
        r = subprocess.run(["sh", str(AG / "sandbox.sh"), wd, sys.executable, "-c", probe], capture_output=True, text=True)
        if r.returncode in (1, 97) and "bwrap" in r.stderr:
            self.skipTest("bwrap cannot create namespaces here: " + r.stderr[:80])
        self.assertTrue(r.stdout.startswith("blocked False"), r.stdout + r.stderr)


def fake_backend():
    p = pathlib.Path(tempfile.mkdtemp()) / "b.py"
    p.write_text("import sys,json\nd=json.load(sys.stdin)\nprint('[unknown]' if 'careful' in d['skill'] else 'revenue is $5M')\n")
    return [sys.executable, str(p)]


class TestSkills(unittest.TestCase):
    bench = {"tasks": [{"input": "a", "must": ["\\[unknown\\]"], "must_not": ["\\$\\d"]}, {"input": "b", "must": ["unknown"]}]}

    def test_promote_reject_rollback(self):
        d, cmd = tempfile.mkdtemp(), fake_backend()
        self.assertTrue(S.promote(d, "s", "sloppy", self.bench, cmd)[0])
        self.assertEqual(S.load(d, "s")["score"], [0, 2])
        self.assertTrue(S.promote(d, "s", "careful v2", self.bench, cmd)[0])
        self.assertEqual(S.load(d, "s")["version"], 2)
        self.assertFalse(S.promote(d, "s", "careful v3", self.bench, cmd)[0])
        self.assertEqual(S.load(d, "s")["version"], 2)
        self.assertTrue(S.rollback(d, "s"))
        self.assertEqual(S.load(d, "s")["prompt"], "sloppy")
        self.assertFalse(S.rollback(d, "s"))

    def test_benchmark_file_is_valid(self):
        b = json.loads((AG / "bench" / "tasks.json").read_text())
        self.assertTrue(all("id" in t and "input" in t and t.get("must") for t in b["tasks"]))


if __name__ == "__main__":
    unittest.main()
