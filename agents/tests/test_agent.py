import http.server, json, os, pathlib, subprocess, sys, tempfile, threading, unittest

AG = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(AG))
import agent as A  # noqa: E402

RULES = json.loads((AG / "rules.json").read_text())


def serve(reply_text, style="ollama"):
    seen = {}

    class H(http.server.BaseHTTPRequestHandler):
        def do_POST(self):
            seen["path"] = self.path
            seen["body"] = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            seen["auth"] = self.headers.get("Authorization")
            out = {"choices": [{"message": {"content": reply_text}}]} if style == "openai" else {"message": {"content": reply_text}}
            b = json.dumps(out).encode()
            self.send_response(200)
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)

        def log_message(self, *a):
            pass

    srv = http.server.HTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, seen


def make_root():
    root = pathlib.Path(tempfile.mkdtemp()).resolve()
    (root / "agents").mkdir()
    (root / "agents" / "rules.json").write_text((AG / "rules.json").read_text())
    (root / "claims.csv").write_text("id,claim\n")
    (root / "docs").mkdir()
    subprocess.run(["git", "init", "-q"], cwd=root)
    task = root.parent / (root.name + ".json")
    task.write_text(json.dumps({"id": "T-0001", "title": "fix note", "kind": "manual"}))
    return root, task


def run(reply, style="ollama", extra=None):
    root, task = make_root()
    srv, seen = serve(reply if isinstance(reply, str) else json.dumps(reply), style)
    env = {"TASK_FILE": str(task), "AGENT_MODEL": "m", "AGENT_MODEL_URL": "http://127.0.0.1:%d" % srv.server_port, "AGENT_API_STYLE": style}
    env.update(extra or {})
    try:
        return A.main(env, root), root, seen
    finally:
        srv.shutdown()


class TestAgent(unittest.TestCase):
    def test_writes_valid_edit_ollama(self):
        rc, root, seen = run({"summary": "s", "edits": [{"path": "docs/a.md", "content": "hello\n"}]})
        self.assertEqual(rc, 0)
        self.assertEqual((root / "docs" / "a.md").read_text(), "hello\n")
        self.assertEqual(seen["path"], "/api/chat")
        self.assertFalse(seen["body"]["stream"])

    def test_openai_style_and_key(self):
        rc, root, seen = run({"edits": [{"path": "docs/b.md", "content": "x"}]}, "openai", {"AGENT_API_KEY": "k"})
        self.assertEqual(rc, 0)
        self.assertEqual(seen["path"], "/v1/chat/completions")
        self.assertEqual(seen["auth"], "Bearer k")

    def test_rejects_bad_paths(self):
        for p in ("../x.md", "/etc/x.md", "agents/rules.json", "ctp/schemas/a.json", ".github/w.md", "docs/.git/x.md", "docs/a.exe"):
            rc, root, _ = run({"edits": [{"path": p, "content": "x"}]})
            self.assertEqual(rc, 3, p)

    def test_code_needs_opt_in(self):
        self.assertEqual(run({"edits": [{"path": "docs/a.py", "content": "x"}]})[0], 3)
        self.assertEqual(run({"edits": [{"path": "docs/a.py", "content": "x"}]}, extra={"AGENT_ALLOW_CODE": "1"})[0], 0)

    def test_rejects_non_json_too_many_and_huge(self):
        self.assertEqual(run("not json at all")[0], 3)
        self.assertEqual(run({"edits": [{"path": "docs/%d.md" % i, "content": "x"} for i in range(6)]})[0], 3)
        self.assertEqual(run({"edits": [{"path": "docs/a.md", "content": "x" * 60000}]})[0], 3)

    def test_empty_edits_is_ok_and_writes_nothing(self):
        rc, root, _ = run({"summary": "unsafe", "edits": []})
        self.assertEqual(rc, 0)
        self.assertEqual(list((root / "docs").iterdir()), [])

    def test_missing_model_env(self):
        root, task = make_root()
        self.assertEqual(A.main({"TASK_FILE": str(task)}, root), 2)


if __name__ == "__main__":
    unittest.main()
