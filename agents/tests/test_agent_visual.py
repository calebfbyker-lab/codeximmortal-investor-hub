import json, pathlib, sys, tempfile, unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import agent, agent_visual as av

BANNED = "guar" + "anteed"
RULES = {"banned_phrases": [BANNED], "protected_globs": []}


def run(reply, root, task=None):
    t = pathlib.Path(root) / "task.json"
    t.write_text(json.dumps(task or {"id": "T-0101", "title": "x", "kind": "visual", "files": []}))
    (pathlib.Path(root) / "agents").mkdir(exist_ok=True)
    (pathlib.Path(root) / "agents" / "rules.json").write_text(json.dumps(RULES))
    old = agent.call_model
    agent.call_model = lambda prompt, env: reply if isinstance(reply, str) else json.dumps(reply)
    try:
        return av.main({"TASK_FILE": str(t), "AGENT_MODEL": "m"}, root)
    finally:
        agent.call_model = old


def edit(path, content):
    return {"summary": "s", "edits": [{"path": path, "content": content}]}


class VisualRole(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.root = pathlib.Path(self.d)

    def test_writes_allowed_css(self):
        self.assertEqual(run(edit("docs/visual/visual.css", ".lb{font-size:12px}"), self.d), 0)
        self.assertIn("12px", (self.root / "docs/visual/visual.css").read_text())

    def test_accepts_code_fenced_json(self):
        raw = "```json\n" + json.dumps(edit("docs/visual/visual.css", "a{color:#fff}")) + "\n```"
        self.assertEqual(run(raw, self.d), 0)

    def test_rejects_other_paths(self):
        for p in ("docs/city.js", "agents/rules.json", "docs/visual/other.css", "../x.css", ".github/a.css"):
            self.assertEqual(run(edit(p, "a{}"), self.d), 3, p)

    def test_rejects_hiding_notice_or_labels(self):
        for css in (".notice{display:none}", ".legend{opacity:0}", ".lb.nd{visibility:hidden}", "#x .evidence{font-size:0}", ".hint{color:transparent}"):
            self.assertEqual(run(edit("docs/visual/visual.css", css), self.d), 3, css)

    def test_allows_hiding_unrelated(self):
        self.assertEqual(run(edit("docs/visual/visual.css", ".spinner{display:none}"), self.d), 0)

    def test_rejects_network_and_injection_js(self):
        for js in ("fetch('/a')", "eval('1')", "el.innerHTML = 'x'", "var u='https://x.io'", "document.cookie='a'", "new Function('x')"):
            self.assertEqual(run(edit("docs/visual/visual.js", js), self.d), 3, js)

    def test_rejects_external_css(self):
        for css in ("@import 'a.css';", "a{background:url(https://x.io/a.png)}"):
            self.assertEqual(run(edit("docs/visual/visual.css", css), self.d), 3, css)

    def test_rejects_banned_phrase_whole_word_only(self):
        self.assertEqual(run(edit("docs/visual/visual.css", "/* %s */a{}" % BANNED), self.d), 3)
        self.assertEqual(run(edit("docs/visual/visual.css", "/* un%s */a{}" % BANNED), self.d), 0)

    def test_rejects_oversize_and_duplicates(self):
        self.assertEqual(run(edit("docs/visual/visual.css", "a{}" + " " * 12001), self.d), 3)
        dup = {"summary": "s", "edits": [{"path": "docs/visual/visual.css", "content": "a{}"}] * 2}
        self.assertEqual(run(dup, self.d), 3)

    def test_empty_edits_ok_and_bad_json_rejected(self):
        self.assertEqual(run({"summary": "none", "edits": []}, self.d), 0)
        with self.assertRaises(ValueError):
            av.validate("nope", RULES)

    def test_seed_is_idempotent_and_ids_match_runner_pattern(self):
        import re
        first = av.seed(self.d)
        self.assertEqual(len(first), 5)
        self.assertEqual(av.seed(self.d), [])
        self.assertTrue(all(re.fullmatch(r"T-\d{4,}", i) for i in first))


if __name__ == "__main__":
    unittest.main()
