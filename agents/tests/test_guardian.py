import json, os, shutil, sys, tempfile, unittest
from datetime import datetime, timedelta, timezone
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(HERE, ".."))
sys.path.insert(0, os.path.join(REPO_ROOT, "ctp"))
import guardian as G
import ledger_service as L

AG = {"planner-1": "planner", "builder-1": "builder", "checker-1": "checker"}
SECRET = "ghp_" + "A" * 30


def build_ledger(path):
    led = L.ChatLedger(path, AG, {"human"})
    led.append({"agent_id": "planner-1", "kind": "task_assigned", "task_id": "T-1", "body": "start work"})
    led.append({"agent_id": "builder-1", "kind": "diff_proposed", "task_id": "T-1", "body": "diff ready"})
    led.append({"agent_id": "checker-1", "kind": "check_result", "task_id": "T-1",
                "check": "lint", "result": "pass", "body": "lint passed"})
    led.append({"agent_id": "builder-1", "kind": "review_request", "task_id": "T-1",
                "pr": 7, "body": "review please"})
    return led


def fixture(tamper=None, manifest=True, ledger=True):
    d = tempfile.mkdtemp()
    rules_path = os.path.join(d, "agents", "rules.json")
    for sub in ("agents", "ctp", "docs", "ctp/schemas"):
        os.makedirs(os.path.join(d, sub), exist_ok=True)
    shutil.copy(os.path.join(REPO_ROOT, "agents", "rules.json"), rules_path)
    shutil.copy(os.path.join(REPO_ROOT, "ctp", "ledger_service.py"),
                os.path.join(d, "ctp", "ledger_service.py"))
    with open(rules_path) as f:
        rules = json.load(f)
    for rel in rules["manifest_files"]:
        p = os.path.join(d, rel)
        if not os.path.isfile(p):
            with open(p, "w") as f:
                f.write("fixture stub\n")
    fresh = (datetime.now(timezone.utc) - timedelta(days=5)).strftime("%Y-%m-%d")
    with open(os.path.join(d, "docs", "footer.html"), "w") as f:
        f.write("snapshot %s; metrics are illustrative\n" % fresh)
    if manifest:
        with open(os.path.join(d, "agents", "PROTECTED.sha256"), "w") as f:
            for rel in rules["manifest_files"]:
                f.write("%s  %s\n" % (G.sha256_file(os.path.join(d, rel)), rel))
    if ledger:
        build_ledger(os.path.join(d, "city-chat.json"))
    if tamper == "file":
        with open(os.path.join(d, "ctp", "validate.py"), "a") as f:
            f.write("# tampered\n")
    elif tamper == "secret":
        with open(os.path.join(d, "notes.txt"), "w") as f:
            f.write("token " + SECRET + "\n")
    elif tamper == "banned":
        with open(os.path.join(d, "docs", "pitch.md"), "w") as f:
            f.write("returns are guaranteed\n")
    elif tamper == "stale":
        stale = (datetime.now(timezone.utc) - timedelta(days=200)).strftime("%Y-%m-%d")
        with open(os.path.join(d, "docs", "old.html"), "w") as f:
            f.write("snapshot %s\n" % stale)
    elif tamper == "ledger":
        p = os.path.join(d, "city-chat.json")
        with open(p) as f:
            data = json.load(f)
        data["messages"][1]["body"] = "rewritten"
        with open(p, "w") as f:
            json.dump(data, f)
    return d


class GuardianTests(unittest.TestCase):
    def statuses(self, d):
        return {k: s for k, (s, _) in G.run_checks(d, None).items()}

    def test_clean_repo_passes(self):
        d = fixture()
        st = self.statuses(d)
        for k in ("protected_manifest", "chat_ledger", "secrets", "claims_language", "freshness"):
            self.assertEqual(st[k], "pass", k)
        self.assertEqual(G.main(["--repo", d]), 0)

    def test_tampered_protected_file_fails(self):
        d = fixture(tamper="file")
        self.assertEqual(self.statuses(d)["protected_manifest"], "fail")
        self.assertEqual(G.main(["--repo", d]), 1)

    def test_missing_manifest_warns_not_fails(self):
        d = fixture(manifest=False)
        self.assertEqual(self.statuses(d)["protected_manifest"], "warn")
        self.assertEqual(G.main(["--repo", d]), 0)

    def test_secret_detected(self):
        d = fixture(tamper="secret")
        self.assertEqual(self.statuses(d)["secrets"], "fail")
        self.assertEqual(G.main(["--repo", d]), 1)

    def test_banned_language_fails(self):
        d = fixture(tamper="banned")
        self.assertEqual(self.statuses(d)["claims_language"], "fail")

    def test_stale_content_warns(self):
        d = fixture(tamper="stale")
        st = self.statuses(d)
        self.assertEqual(st["freshness"], "warn")
        self.assertEqual(G.main(["--repo", d]), 0)

    def test_tampered_ledger_fails(self):
        d = fixture(tamper="ledger")
        self.assertEqual(self.statuses(d)["chat_ledger"], "fail")
        self.assertEqual(G.main(["--repo", d]), 1)

    def test_no_ledger_warns(self):
        d = fixture(ledger=False)
        self.assertEqual(self.statuses(d)["chat_ledger"], "warn")
        self.assertEqual(G.main(["--repo", d]), 0)

    def test_kill_switch(self):
        home = tempfile.mkdtemp()
        with mock.patch("os.path.expanduser", lambda p: p.replace("~", home)):
            self.assertEqual(G.check_kill_switch()[0], "pass")
            os.makedirs(os.path.join(home, ".codeximmortal-agent"))
            open(os.path.join(home, ".codeximmortal-agent", "STOP"), "w").close()
            self.assertEqual(G.check_kill_switch()[0], "warn")

    def test_missing_rules_is_config_error(self):
        self.assertEqual(G.main(["--repo", tempfile.mkdtemp()]), 2)


if __name__ == "__main__":
    unittest.main()
