#!/usr/bin/env python3
"""Daily loop: guardian, tests, claims lint, scan, then one runner pass (dry-run by default).

Stops early on any failure. Never merges or pushes main. --live is passed to the runner only
when you give it here. agents/runner.py needs fcntl (Linux, macOS, WSL); on Windows that step
is skipped and reported. Writes one JSON line per step to <state>/daily.jsonl.
Usage: python agents/daily.py [--repo .] [--state DIR] [--live]
"""
import argparse, importlib.util, json, os, subprocess, sys, time

TEST_DIRS = ("ctp/tests", "agents/tests", "tools/tests")


def run_step(name, cmd, cwd):
    try:
        r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=900)
    except (OSError, subprocess.TimeoutExpired) as e:
        return {"step": name, "ok": False, "rc": -1, "tail": str(e)[:200]}
    out = (r.stdout + "\n" + r.stderr).strip().splitlines()
    return {"step": name, "ok": r.returncode == 0, "rc": r.returncode, "tail": " | ".join(out[-3:])[:300]}


def plan(repo, state, live):
    py = sys.executable
    steps = [("guardian", [py, "agents/guardian.py", "--repo", "."])]
    for d in TEST_DIRS:
        if os.path.isdir(os.path.join(repo, d)):
            steps.append(("tests:" + d, [py, "-m", "unittest", "discover", "-s", d]))
    steps.append(("claims_lint", [py, "agents/claims_lint.py", "--root", "."]))
    run_cmd = [py, "agents/runner.py", "run", "--repo", ".", "--state", state] + (["--live"] if live else [])
    return steps, [("scan", [py, "agents/runner.py", "scan", "--repo", ".", "--state", state]), ("runner", run_cmd)]


def run_daily(repo, state, live=False, step=run_step, has_fcntl=None):
    if has_fcntl is None:
        has_fcntl = importlib.util.find_spec("fcntl") is not None
    os.makedirs(state, exist_ok=True)
    results = []

    def record(r):
        r["ts"] = int(time.time())
        results.append(r)
        with open(os.path.join(state, "daily.jsonl"), "a", encoding="utf-8") as f:
            f.write(json.dumps(r) + "\n")

    if os.path.exists(os.path.join(state, "STOP")):
        record({"step": "all", "ok": True, "rc": 0, "tail": "kill switch present; nothing ran", "skipped": True})
        return results
    checks, runner_steps = plan(repo, state, live)
    for name, cmd in checks:
        r = step(name, cmd, repo)
        record(r)
        if not r["ok"]:
            record({"step": "runner", "ok": False, "rc": 0, "tail": "not run: %s failed" % name, "skipped": True})
            return results
    if not has_fcntl:
        record({"step": "runner", "ok": True, "rc": 0, "tail": "skipped: runner.py needs fcntl (use WSL or Linux)", "skipped": True})
        return results
    for name, cmd in runner_steps:
        r = step(name, cmd, repo)
        record(r)
        if not r["ok"]:
            break
    return results


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=".")
    ap.add_argument("--state", default=os.path.join(os.path.expanduser("~"), ".codeximmortal-agent"))
    ap.add_argument("--live", action="store_true")
    a = ap.parse_args(argv)
    res = run_daily(os.path.abspath(a.repo), a.state, a.live)
    for r in res:
        print("%-22s %-4s %s" % (r["step"], "OK" if r["ok"] else "FAIL", r["tail"]))
    return 0 if all(r["ok"] for r in res) else 1


if __name__ == "__main__":
    sys.exit(main())
