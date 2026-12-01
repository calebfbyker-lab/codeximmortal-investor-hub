import os, sys, tempfile, threading, unittest
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
sys.path.insert(0, os.path.join(HERE, "..", "..", "agents"))
import ledger_service as L, ledger_http as H, chat_runner as C

PASS = [("has_changes", True, "1 files"), ("size_caps", True, "x"), ("claims_lint", True, "ok"), ("tests:ctp/tests", True, "OK")]
FAIL = PASS[:2] + [("claims_lint", False, "bad")]
PR = "https://github.com/o/r/pull/21"
AG = {"planner-1": "planner", "builder-1": "builder", "checker-1": "checker"}
ENV = {"CTP_TOKEN_PLANNER": "p" * 16, "CTP_TOKEN_BUILDER": "b" * 16, "CTP_TOKEN_CHECKER": "c" * 16}


def accepted(out, live):
    led = L.ChatLedger(os.path.join(tempfile.mkdtemp(), "c.json"), AG, {"human"})
    ids = {"planner": "planner-1", "builder": "builder-1", "checker": "checker-1"}
    for role, sub in C.messages_for(out, live):
        led.append(dict(sub, agent_id=ids[role]))
    return led


class T(unittest.TestCase):
    def test_pr_opened_ends_in_review_request(self):
        led = accepted({"task": "T-0001", "checks": PASS, "pr_url": PR, "result": "pr_opened"}, True)
        self.assertEqual([m["kind"] for m in led.messages][-1], "review_request")
        self.assertEqual(led.messages[-1]["pr"], 21)

    def test_rejected_ends_in_rejection(self):
        led = accepted({"task": "T-0002", "checks": FAIL, "result": "rejected"}, True)
        self.assertEqual(led.messages[-1]["kind"], "rejection")

    def test_dry_run_has_no_review_request(self):
        led = accepted({"task": "T-0003", "checks": PASS, "result": "dry_run_ok"}, False)
        self.assertNotIn("review_request", [m["kind"] for m in led.messages])

    def test_failed_run_only_assigns(self):
        led = accepted({"task": "T-0004", "result": "failed", "error": "no backend_cmd"}, False)
        self.assertEqual([m["kind"] for m in led.messages], ["task_assigned"])

    def test_never_posts_approval_and_no_task_no_messages(self):
        kinds = {s["kind"] for _, s in C.messages_for({"task": "T-1", "checks": PASS, "pr_url": PR}, True)}
        self.assertNotIn("approval", kinds)
        self.assertEqual(C.messages_for({"result": "no_tasks"}, False), [])

    def test_pr_number(self):
        self.assertEqual(C.pr_number(PR), 21)
        self.assertIsNone(C.pr_number("https://x/y/compare"))

    def test_non_loopback_refused(self):
        with self.assertRaises(ValueError):
            C.post("http://example.org:8765", "t" * 16, {})

    def test_end_to_end_over_http_and_failures_do_not_change_result(self):
        d = tempfile.mkdtemp()
        led = L.ChatLedger(os.path.join(d, "c.json"), H.AGENTS, {"human"})
        toks = {ENV["CTP_TOKEN_PLANNER"]: "planner-1", ENV["CTP_TOKEN_BUILDER"]: "builder-1",
                ENV["CTP_TOKEN_CHECKER"]: "checker-1", "h" * 16: "human"}
        srv = H.make_server(led, toks)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        base = "http://127.0.0.1:%d" % srv.server_address[1]
        fake = {"task": "T-0009", "checks": PASS, "pr_url": PR, "result": "pr_opened"}
        try:
            out = C.run_with_chat(".", d, True, base, run=lambda *a: dict(fake), env=ENV)
            self.assertEqual((out["result"], out["chat"]["posted"], out["chat"]["errors"]), ("pr_opened", 7, []))
            self.assertEqual(L.verify_chain(led.messages), (True, None))
            again = C.run_with_chat(".", d, True, base, run=lambda *a: dict(fake), env=ENV)
            self.assertEqual(again["result"], "pr_opened")
            self.assertTrue(again["chat"]["errors"])
        finally:
            srv.shutdown()
            srv.server_close()
        down = C.run_with_chat(".", d, True, base, run=lambda *a: dict(fake), env=ENV)
        self.assertEqual(down["result"], "pr_opened")
        self.assertTrue(down["chat"]["errors"])
        nobase = C.run_with_chat(".", d, True, None, run=lambda *a: dict(fake), env=ENV)
        self.assertNotIn("chat", nobase)


if __name__ == "__main__":
    unittest.main()
