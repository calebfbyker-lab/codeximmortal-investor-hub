import json, pathlib, sys, tempfile, unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import agent, city_evolve as ev, city_qa as qa

KW = {"wait": 0.3, "gap": 0.5, "fps_ms": 200}
BANNED = "guar" + "anteed"
HUD = '<button id="quality" style="position:absolute;left:10px;top:10px;width:90px">q</button><button id="home" style="position:absolute;left:%s;top:10px;width:90px">h</button>'
MOVING = "<script>window.__crx={agents:function(){return [['A',performance.now()/1000,0,'walk',0]]},count:function(){return 1},stats:function(){return {handoffs:0}},verts:function(){return 5}}</script>"
LINKS = '<link rel="stylesheet" href="visual/visual.css"><script src="visual/visual.js"></script>'


def fake_repo(home_left):
    r = pathlib.Path(tempfile.mkdtemp())
    (r / "docs" / "visual").mkdir(parents=True)
    (r / "agents").mkdir()
    (r / "docs" / "index.html").write_text("<!doctype html><meta name=viewport content='width=device-width'><body>" + HUD % home_left + MOVING + LINKS)
    (r / "docs" / "visual" / "visual.css").write_text("")
    (r / "docs" / "visual" / "visual.js").write_text("")
    (r / "agents" / "rules.json").write_text(json.dumps({"banned_phrases": [BANNED], "protected_globs": []}))
    return r


def state_with_task(title="Visual: fix it"):
    s = pathlib.Path(tempfile.mkdtemp())
    (s / "tasks").mkdir()
    (s / "tasks" / "T-1000.json").write_text(json.dumps({"id": "T-1000", "title": title, "kind": "visual", "priority": 3, "files": ["docs/index.html"]}))
    return s


def with_model(reply, fn):
    old = agent.call_model
    agent.call_model = lambda prompt, env: reply if isinstance(reply, str) else json.dumps(reply)
    try:
        return fn()
    finally:
        agent.call_model = old


def css_edit(css):
    return {"summary": "s", "edits": [{"path": "docs/visual/visual.css", "content": css}]}


def browser_ok():
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            p.chromium.launch().close()
        return True
    except Exception:
        return False


@unittest.skipUnless(browser_ok(), "playwright chromium not available")
class Evolve(unittest.TestCase):
    ENV = {"AGENT_MODEL": "m"}

    def run_attempt(self, repo, state, reply):
        task = ev.next_task(state)
        return with_model(reply, lambda: ev.attempt(repo, state, task, self.ENV, **KW))

    def test_kept_when_score_rises(self):
        repo, st = fake_repo("50px"), state_with_task()
        out = self.run_attempt(repo, st, css_edit("#home{left:200px !important}"))
        self.assertEqual(out["result"], "kept")
        self.assertGreater(out["new"], out["old"])
        self.assertIn("200px", (repo / "docs/visual/visual.css").read_text())
        self.assertTrue((st / "done" / "T-1000.json").is_file())

    def test_reverted_when_edit_makes_it_worse(self):
        repo, st = fake_repo("120px"), state_with_task()
        out = self.run_attempt(repo, st, css_edit("body::after{content:'';display:block;width:2000px;height:1px}"))
        self.assertEqual(out["result"], "reverted")
        self.assertEqual((repo / "docs/visual/visual.css").read_text(), "")

    def test_rejected_edit_never_reaches_repo(self):
        repo, st = fake_repo("50px"), state_with_task()
        out = self.run_attempt(repo, st, css_edit("@import 'x.css';"))
        self.assertEqual(out["result"], "rejected")
        self.assertEqual((repo / "docs/visual/visual.css").read_text(), "")

    def test_dry_run_scores_but_does_not_write(self):
        repo, st = fake_repo("50px"), state_with_task()
        task = ev.next_task(st)
        out = with_model(css_edit("#home{left:200px !important}"), lambda: ev.attempt(repo, st, task, self.ENV, apply=False, **KW))
        self.assertEqual(out["result"], "reverted")
        self.assertEqual((repo / "docs/visual/visual.css").read_text(), "")

    def test_propose_filters_dedupes_and_caps(self):
        repo, st = fake_repo("120px"), pathlib.Path(tempfile.mkdtemp())
        reply = {"tasks": [{"title": "Increase label contrast"}, {"title": "Say it is %s safe" % BANNED}, {"title": "x" * 200},
                           {"title": "Tighten HUD spacing"}, {"title": "Add focus rings"}]}
        made = with_model(reply, lambda: ev.propose(repo, st, self.ENV, **KW))
        self.assertEqual(len(made), 3)
        titles = [json.loads(p.read_text())["title"] for p in sorted((st / "tasks").glob("*.json"))]
        self.assertTrue(all(t.startswith("Proposed: ") for t in titles))
        self.assertFalse(any(BANNED in t for t in titles))
        again = with_model(reply, lambda: ev.propose(repo, st, self.ENV, **KW))
        self.assertEqual(len(again), 0)

    def test_propose_survives_garbage_model_output(self):
        repo, st = fake_repo("120px"), pathlib.Path(tempfile.mkdtemp())
        self.assertEqual(with_model("not json", lambda: ev.propose(repo, st, self.ENV, **KW)), [])


class NoBrowser(unittest.TestCase):
    def test_next_task_only_picks_visual_and_orders_by_priority(self):
        s = pathlib.Path(tempfile.mkdtemp())
        (s / "tasks").mkdir()
        for tid, kind, pri in (("T-1001", "visual", 5), ("T-1002", "bug", 1), ("T-1003", "visual", 2)):
            (s / "tasks" / (tid + ".json")).write_text(json.dumps({"id": tid, "kind": kind, "priority": pri}))
        self.assertEqual(ev.next_task(s)["id"], "T-1003")

    def test_no_tasks(self):
        self.assertIsNone(ev.next_task(pathlib.Path(tempfile.mkdtemp())))


if __name__ == "__main__":
    unittest.main()
