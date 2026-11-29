#!/usr/bin/env python3
# Local agent runner. Dry-run by default. Never merges, never pushes to main.
# Commands: run [--live] | enqueue | scan | update-protected | verify | status
import argparse, fcntl, fnmatch, hashlib, json, os, pathlib, re, shutil, subprocess, sys, time

PROTECT_NOTE = "protected paths may only be changed by a human"


def sh(args, cwd=None, check=True, **kw):
    r = subprocess.run(args, cwd=cwd, capture_output=True, text=True, **kw)
    if check and r.returncode:
        raise RuntimeError("%s failed: %s" % (" ".join(map(str, args[:3])), (r.stderr or r.stdout).strip()[:300]))
    return r


def rules_of(repo):
    return json.loads((pathlib.Path(repo) / "agents" / "rules.json").read_text())


def sha(path):
    return hashlib.sha256(pathlib.Path(path).read_bytes()).hexdigest()


def manifest_path(repo):
    return pathlib.Path(repo) / "agents" / "PROTECTED.sha256"


def update_protected(repo):
    repo = pathlib.Path(repo)
    lines = ["%s  %s" % (sha(repo / f), f) for f in rules_of(repo)["manifest_files"] if (repo / f).exists()]
    manifest_path(repo).write_text("\n".join(lines) + "\n")
    return lines


def verify_protected(repo):
    repo = pathlib.Path(repo)
    mp = manifest_path(repo)
    if not mp.exists():
        return ["no PROTECTED.sha256: a human must run update-protected and review the result"]
    errs, listed = [], set()
    for line in mp.read_text().splitlines():
        h, f = line.split("  ", 1)
        listed.add(f)
        if not (repo / f).exists() or sha(repo / f) != h:
            errs.append("protected file changed or missing: " + f)
    try:
        want = rules_of(repo)["manifest_files"]
    except Exception:
        return errs + ["rules.json unreadable or invalid"]
    for f in want:
        if (repo / f).exists() and f not in listed:
            errs.append("protected file not in manifest: " + f)
    return errs


def load_cfg(state):
    cfg = {"backend_cmd": [], "sandbox": True, "sandbox_net": False, "model": "[unknown]", "base": "main", "remote": "origin"}
    p = pathlib.Path(state) / "config.json"
    if p.exists():
        cfg.update(json.loads(p.read_text()))
    return cfg


def log(state, **kw):
    kw["ts"] = int(time.time())
    with open(pathlib.Path(state) / "runs.jsonl", "a") as f:
        f.write(json.dumps(kw) + "\n")
    return kw


def next_task(state):
    tdir = pathlib.Path(state) / "tasks"
    tasks = [json.loads(p.read_text()) | {"_path": str(p)} for p in sorted(tdir.glob("*.json"))] if tdir.exists() else []
    tasks.sort(key=lambda t: (t.get("priority", 5), t["id"]))
    return tasks[0] if tasks else None


def event_hash(ev):
    body = {k: v for k, v in ev.items() if k not in ("hash", "sig")}
    return hashlib.sha256(json.dumps(body, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def append_event(state, task, cfg, pr_url, head_sha, files):
    p = pathlib.Path(state) / "ledger.json"
    led = json.loads(p.read_text()) if p.exists() else {"ctp": "0.1", "events": []}
    prev = led["events"][-1]["hash"] if led["events"] else "0" * 64
    ev = {"seq": len(led["events"]), "task_id": task["id"], "agent_id": cfg.get("agent_id", "local-runner"), "tool_calls": 0,
          "model": cfg["model"], "result": "completed", "evidence": {"pr_url": pr_url, "head_sha": head_sha, "files": files[:50]},
          "city_state": "construction", "prev": prev, "hash": "0" * 64, "sig": None}
    ev["hash"] = event_hash(ev)
    led["events"].append(ev)
    p.write_text(json.dumps(led, indent=1))


def local_terms(repo, state):
    out = []
    for p in (pathlib.Path(repo) / "ctp" / "denylist.local.txt", pathlib.Path(state) / "denylist.txt"):
        if p.exists():
            out += [l.strip() for l in p.read_text().splitlines() if l.strip()]
    return out


def run_checks(repo, wt, state, rules, base):
    res = []
    sh(["git", "add", "-A"], cwd=wt)
    names = sh(["git", "diff", "--cached", "--name-only"], cwd=wt).stdout.split()
    stat = sh(["git", "diff", "--cached", "--numstat"], cwd=wt).stdout.split("\n")
    lines = sum(int(x.split("\t")[0]) + int(x.split("\t")[1]) for x in stat if x and "\t" in x and not x.startswith("-"))
    caps = rules["caps"]
    res.append(("has_changes", bool(names), "%d files" % len(names)))
    res.append(("size_caps", len(names) <= caps["max_files"] and lines <= caps["max_changed_lines"], "%d files, %d lines" % (len(names), lines)))
    hit = [n for n in names if any(fnmatch.fnmatch(n, g) for g in rules["protected_globs"])]
    res.append(("no_protected_paths", not hit, ", ".join(hit) or PROTECT_NOTE))
    diff = sh(["git", "diff", "--cached", "-U0"], cwd=wt).stdout
    added = "\n".join(l for l in diff.splitlines() if l.startswith("+") and not l.startswith("+++"))
    bad = [p for p in rules["secret_patterns"] if re.search(p, added)]
    bad += ["local denied term"] * sum(1 for t in local_terms(repo, state) if t in added)
    res.append(("content_scan", not bad, "%d finding(s)" % len(bad)))
    lint = sh([sys.executable, str(pathlib.Path(repo) / "agents" / "claims_lint.py"), "--root", str(wt)], check=False)
    res.append(("claims_lint", lint.returncode == 0, lint.stdout.strip().splitlines()[-1] if lint.stdout.strip() else lint.stderr[:100]))
    for tdir in ("ctp/tests", "agents/tests"):
        if (pathlib.Path(wt) / tdir).exists():
            t = sh([sys.executable, "-m", "unittest", "discover", "-s", tdir], cwd=wt, check=False)
            res.append(("tests:" + tdir, t.returncode == 0, (t.stderr.strip().splitlines() or ["?"])[-1]))
    return res, names


def run_backend(repo, wt, state, cfg, task, timeout):
    if not cfg["backend_cmd"]:
        raise RuntimeError("no backend_cmd configured in state/config.json")
    cmd = list(cfg["backend_cmd"])
    env = dict(os.environ, TASK_FILE=task["_path"], SANDBOX_NET="1" if cfg["sandbox_net"] else "0")
    if cfg["sandbox"]:
        cmd = ["sh", str(pathlib.Path(repo) / "agents" / "sandbox.sh"), str(wt)] + cmd
    elif os.environ.get("AGENT_ALLOW_UNSANDBOXED") != "1":
        raise RuntimeError("sandbox disabled but AGENT_ALLOW_UNSANDBOXED=1 not set")
    r = subprocess.run(cmd, cwd=wt, env=env, capture_output=True, text=True, timeout=timeout)
    if r.returncode:
        raise RuntimeError("backend exit %d: %s" % (r.returncode, r.stderr.strip()[:200]))


def open_pr_count(live):
    if not live:
        return 0
    r = sh(["gh", "pr", "list", "--state", "open", "--json", "headRefName"])
    return sum(1 for p in json.loads(r.stdout) if p["headRefName"].startswith("agent/"))


def run_once(repo, state, live=False):
    repo, state = pathlib.Path(repo).resolve(), pathlib.Path(state)
    state.mkdir(parents=True, exist_ok=True)
    if (state / "STOP").exists():
        return log(state, result="stopped")
    lock = open(state / "lock", "w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        return {"result": "locked"}
    errs = verify_protected(repo)
    if errs:
        return log(state, result="protected_violation", detail=errs)
    rules, cfg = rules_of(repo), load_cfg(state)
    caps = rules["caps"]
    recent = [json.loads(l) for l in (state / "runs.jsonl").read_text().splitlines()] if (state / "runs.jsonl").exists() else []
    started = [r for r in recent if r.get("result") not in ("stopped", "no_tasks", "rate_limited") and r["ts"] > time.time() - 3600]
    if len(started) >= caps["max_runs_per_hour"]:
        return log(state, result="rate_limited")
    if live and open_pr_count(live) >= caps["max_open_prs"]:
        return log(state, result="rate_limited", detail="too many open agent PRs")
    task = next_task(state)
    if not task:
        return log(state, result="no_tasks")
    if not re.fullmatch(r"T-\d{4,}", task["id"]):
        return log(state, result="bad_task", task=task["id"])
    branch, wt = "agent/" + task["id"].lower(), state / "work" / task["id"]
    base = cfg["base"]
    if live:
        sh(["git", "fetch", cfg["remote"]], cwd=repo, check=False)
    sh(["git", "worktree", "add", "-b", branch, str(wt), base], cwd=repo)
    keep_branch, out = False, {"result": "failed", "task": task["id"], "live": live}
    try:
        run_backend(repo, wt, state, cfg, task, caps["backend_timeout_s"])
        checks, names = run_checks(repo, wt, state, rules, base)
        out["checks"] = checks
        if not all(ok for _, ok, _ in checks):
            out["result"] = "rejected"
        else:
            sh(["git", "-c", "user.name=codeximmortal-agent", "-c", "user.email=agent@localhost", "commit", "-m",
                "agent: %s\n\nTask: %s\nModel: %s" % (task.get("title", task["id"]), task["id"], cfg["model"])], cwd=wt)
            head = sh(["git", "rev-parse", "HEAD"], cwd=wt).stdout.strip()
            out["head_sha"], out["files"] = head, names
            if not live:
                out["result"] = "dry_run_ok"
            else:
                sh(["git", "push", "-u", cfg["remote"], branch], cwd=wt)
                body = "Task %s (local agent). Model: %s.\n\nChecks: %s\n\nDraft only. A human must review and merge." % (
                    task["id"], cfg["model"], "; ".join("%s=%s" % (n, "ok" if ok else "FAIL") for n, ok, _ in checks))
                url = sh(["gh", "pr", "create", "--draft", "--base", base, "--head", branch, "--title", "agent: " + task.get("title", task["id"]), "--body", body], cwd=wt).stdout.strip().splitlines()[-1]
                append_event(state, task, cfg, url, head, names)
                out.update(result="pr_opened", pr_url=url)
                keep_branch = True
    except Exception as e:
        out["error"] = str(e)[:300]
    finally:
        sh(["git", "worktree", "remove", "--force", str(wt)], cwd=repo, check=False)
        if not keep_branch:
            sh(["git", "branch", "-D", branch], cwd=repo, check=False)
    if live and out["result"] in ("pr_opened", "rejected", "failed"):
        (state / "done").mkdir(exist_ok=True)
        shutil.move(task["_path"], state / "done" / pathlib.Path(task["_path"]).name)
    return log(state, **{k: v for k, v in out.items() if k != "_path"})


def enqueue(state, title, kind="manual", tid=None, priority=5):
    tdir = pathlib.Path(state) / "tasks"
    tdir.mkdir(parents=True, exist_ok=True)
    if not tid:
        n = len(list(tdir.glob("*.json"))) + len(list((pathlib.Path(state) / "done").glob("*.json"))) + 1
        tid = "T-%04d" % n
    p = tdir / (tid + ".json")
    p.write_text(json.dumps({"id": tid, "title": title, "kind": kind, "priority": priority}))
    return tid


def scan(repo, state):
    sys.path.insert(0, str(pathlib.Path(repo) / "agents"))
    import claims_lint
    errs, warns = claims_lint.lint(repo)
    made = []
    for f in errs + warns:
        key = hashlib.sha256(f.encode()).hexdigest()[:10]
        seen = pathlib.Path(state) / "seen.txt"
        s = set(seen.read_text().split()) if seen.exists() else set()
        if key not in s:
            made.append(enqueue(state, "Fix lint finding: " + f[:120], "fix-lint", priority=1 if f in errs else 3))
            seen.parent.mkdir(parents=True, exist_ok=True)
            seen.write_text("\n".join(sorted(s | {key})))
    return made


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["run", "enqueue", "scan", "update-protected", "verify", "status"])
    ap.add_argument("--repo", default=".")
    ap.add_argument("--state", default=str(pathlib.Path.home() / ".codeximmortal-agent"))
    ap.add_argument("--live", action="store_true")
    ap.add_argument("--title", default="")
    ap.add_argument("--kind", default="manual")
    a = ap.parse_args(argv)
    if a.cmd == "run":
        print(json.dumps(run_once(a.repo, a.state, a.live), indent=1))
    elif a.cmd == "enqueue":
        print(enqueue(a.state, a.title, a.kind))
    elif a.cmd == "scan":
        print(scan(a.repo, a.state))
    elif a.cmd == "update-protected":
        print("\n".join(update_protected(a.repo)))
    elif a.cmd == "verify":
        e = verify_protected(a.repo)
        print("\n".join(e) or "protected files match manifest")
        return 1 if e else 0
    else:
        s = pathlib.Path(a.state)
        print(json.dumps({"stop": (s / "STOP").exists(), "queued": len(list((s / "tasks").glob("*.json"))) if (s / "tasks").exists() else 0}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
