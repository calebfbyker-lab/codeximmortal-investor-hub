#!/usr/bin/env python3
"""Run one agent task with runner.py, then record it in the local chat ledger over HTTP.

Does not modify runner.py. It reads the dict that runner.run_once returns and posts messages in
the legal order (task_assigned, diff_proposed, check_result..., then rejection or review_request).
Posting is best effort: a ledger failure never changes the run result. Never posts approval.
Tokens come from CTP_TOKEN_PLANNER / CTP_TOKEN_BUILDER / CTP_TOKEN_CHECKER. The chat URL must be
loopback, so tokens are never sent to another host.
Usage: python agents/chat_runner.py [--repo .] [--state DIR] [--live] [--chat-url http://127.0.0.1:8765]
"""
import argparse, json, os, sys, urllib.error, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

TOKEN_ENV = {"planner": "CTP_TOKEN_PLANNER", "builder": "CTP_TOKEN_BUILDER", "checker": "CTP_TOKEN_CHECKER"}
LOOPBACK = ("http://127.0.0.1", "http://localhost")


def pr_number(url):
    tail = str(url).rstrip("/").rsplit("/", 1)[-1]
    return int(tail) if tail.isdigit() else None


def messages_for(out, live):
    tid = out.get("task")
    if not tid:
        return []
    msgs = [("planner", {"kind": "task_assigned", "task_id": tid,
                         "body": "Task %s picked up by the local runner (%s)." % (tid, "live" if live else "dry run")})]
    checks = out.get("checks")
    if not checks:
        return msgs
    msgs.append(("builder", {"kind": "diff_proposed", "task_id": tid,
                             "body": "Runner produced a diff in a sandboxed worktree (%s)." % ("live" if live else "dry run")}))
    failed = []
    for c in checks:
        name, ok = str(c[0]), bool(c[1])
        if not ok:
            failed.append(name)
        msgs.append(("checker", {"kind": "check_result", "task_id": tid, "check": name,
                                 "result": "pass" if ok else "fail",
                                 "body": "check %s %s" % (name, "passed" if ok else "failed")}))
    if failed:
        body = ("%d check(s) failed: %s" % (len(failed), ", ".join(failed)))[:480]
        msgs.append(("checker", {"kind": "rejection", "task_id": tid, "body": body}))
    elif out.get("pr_url") and pr_number(out["pr_url"]):
        msgs.append(("builder", {"kind": "review_request", "task_id": tid, "pr": pr_number(out["pr_url"]),
                                 "body": "Draft PR opened. Waiting for a human."}))
    return msgs


def post(base, token, sub, timeout=5):
    if not base.startswith(LOOPBACK):
        raise ValueError("chat url must be loopback")
    req = urllib.request.Request(base.rstrip("/") + "/ledger/messages", data=json.dumps(sub).encode(),
                                 method="POST", headers={"Authorization": "Bearer " + token,
                                                         "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.load(e)
        except Exception:
            return e.code, {}


def run_with_chat(repo, state, live, base, run=None, env=None):
    if run is None:
        import runner
        run = runner.run_once
    env = os.environ if env is None else env
    out = run(repo, state, live)
    if not base:
        return out
    chat = {"posted": 0, "errors": []}
    try:
        for role, sub in messages_for(out, live):
            tok = env.get(TOKEN_ENV[role], "")
            if not tok:
                chat["errors"].append("missing %s" % TOKEN_ENV[role])
                continue
            code, body = post(base, tok, sub)
            if code == 201:
                chat["posted"] += 1
            else:
                chat["errors"].append("%s %s: %s" % (sub["kind"], code, str(body.get("error", ""))[:80]))
    except Exception as e:
        chat["errors"].append("chat failed: %s" % str(e)[:80])
    out["chat"] = chat
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=".")
    ap.add_argument("--state", default=os.path.join(os.path.expanduser("~"), ".codeximmortal-agent"))
    ap.add_argument("--live", action="store_true")
    ap.add_argument("--chat-url", default=os.environ.get("CTP_CHAT_URL"))
    a = ap.parse_args(argv)
    print(json.dumps(run_with_chat(a.repo, a.state, a.live, a.chat_url), indent=1, default=str))
    return 0


if __name__ == "__main__":
    sys.exit(main())
