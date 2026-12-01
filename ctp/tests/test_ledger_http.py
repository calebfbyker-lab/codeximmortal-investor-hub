import json, os, sys, tempfile, threading, unittest, urllib.error, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import ledger_service as L, ledger_http as H

TOK = {"t-planner-0000000": "planner-1", "t-builder-00000000": "builder-1",
       "t-checker-0000000": "checker-1", "t-human-000000000": "human"}


def call(base, method, path, tok=None, body=None, raw=None):
    data = raw if raw is not None else (None if body is None else json.dumps(body).encode())
    req = urllib.request.Request(base + path, method=method, data=data)
    if tok:
        req.add_header("Authorization", "Bearer " + tok)
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)


class T(unittest.TestCase):
    def setUp(self):
        d = tempfile.mkdtemp()
        led = L.ChatLedger(os.path.join(d, "c.json"), H.AGENTS, {"human"})
        self.srv = H.make_server(led, TOK)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.base = "http://127.0.0.1:%d" % self.srv.server_address[1]

    def tearDown(self):
        self.srv.shutdown()
        self.srv.server_close()

    def test_binds_loopback(self):
        self.assertEqual(self.srv.server_address[0], "127.0.0.1")

    def test_auth_required(self):
        self.assertEqual(call(self.base, "GET", "/ledger/head")[0], 401)
        self.assertEqual(call(self.base, "POST", "/ledger/messages", "bad", {})[0], 401)

    def test_identity_from_token_not_body(self):
        c, r = call(self.base, "POST", "/ledger/messages", "t-planner-0000000",
                    {"agent_id": "human", "kind": "task_assigned", "task_id": "t1", "body": "go"})
        self.assertEqual((c, r["message"]["agent_id"]), (201, "planner-1"))

    def test_agent_cannot_approve(self):
        call(self.base, "POST", "/ledger/messages", "t-planner-0000000", {"kind": "task_assigned", "task_id": "t1", "body": "go"})
        c, _ = call(self.base, "POST", "/ledger/messages", "t-builder-00000000", {"kind": "approval", "task_id": "t1", "body": "ok", "pr": 1})
        self.assertEqual(c, 422)

    def test_forged_seq_rejected_and_size_limit(self):
        c, _ = call(self.base, "POST", "/ledger/messages", "t-planner-0000000",
                    {"kind": "task_assigned", "task_id": "t1", "body": "go", "seq": 9})
        self.assertEqual(c, 422)
        c, _ = call(self.base, "POST", "/ledger/messages", "t-planner-0000000", raw=b"x" * 5000)
        self.assertEqual(c, 413)
        c, _ = call(self.base, "POST", "/ledger/messages", "t-planner-0000000", raw=b"not json")
        self.assertEqual(c, 400)

    def test_head_reports_unsigned(self):
        c, r = call(self.base, "GET", "/ledger/head", "t-planner-0000000")
        self.assertEqual((c, r["signed"], r["anchored"]), (200, False, False))

    def test_load_tokens_rules(self):
        good = {k: "x" * 15 + str(i) for i, k in enumerate(H.TOKEN_ENV)}
        self.assertEqual(len(H.load_tokens(good)), 4)
        with self.assertRaises(SystemExit):
            H.load_tokens(dict(good, CTP_TOKEN_HUMAN="short"))
        with self.assertRaises(SystemExit):
            H.load_tokens(dict(good, CTP_TOKEN_HUMAN=good["CTP_TOKEN_PLANNER"]))


if __name__ == "__main__":
    unittest.main()
