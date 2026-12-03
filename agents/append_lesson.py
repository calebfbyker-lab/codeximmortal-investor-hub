#!/usr/bin/env python3
"""append_lesson.py: append one validated lesson to docs/city-lessons.jsonl (append-only, hash-chained).

A lesson is a proposal written as data. It changes no code. Improvements still land only through a
reviewed pull request. An entry is an illustration of agent learning unless it links a merged PR.

Usage
  python agents/append_lesson.py add --agent CRX-001 --source city_qa --evidence "qa-report.json#score 76.92" \
      --observation "..." --proposal "..." --target docs/city.js
  python agents/append_lesson.py resolve --lesson tl-xxxxxxxxxxxx --outcome accepted --pr-url https://github.com/o/r/pull/1
  python agents/append_lesson.py verify
Standard library only.
"""
import argparse, datetime, hashlib, json, os, re, sys

LOG = "docs/city-lessons.jsonl"
SOURCES = ["city_qa", "generator_warning", "pr_review", "human_note"]
OUTCOMES = ["accepted", "rejected", "superseded"]
AGENT_RE = r"^(CRX-\d{3}|crx:agent:[a-z0-9-]+|mn-net:[a-z-]+)$"
PROTECTED = [
    r"^agents/rules\.json$", r"^agents/runner\.py$", r"^agents/agent\.py$", r"(^|/)PROTECTED\.sha256$",
    r"^\.github/", r"^agents/.*(schema|validator)", r"(^|/)schemas?/.*validator",
]
SECRET_PATTERNS = [
    r"AKIA[0-9A-Z]{16}", r"ghp_[A-Za-z0-9]{30,}", r"github_pat_[A-Za-z0-9_]{30,}", r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
    r"sk_live_[A-Za-z0-9]{10,}", r"sk-[A-Za-z0-9]{32,}", r"xox[baprs]-[A-Za-z0-9-]{10,}",
]
PR_RE = r"^https://github\.com/[A-Za-z0-9._-]+/[A-Za-z0-9._-]+/pull/\d+$"
GENESIS = "0" * 64
LIMITS = {"observation": 400, "proposal": 400, "evidence": 240, "target_path": 240}


def digest(s):
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def read_entries(path):
    if not os.path.exists(path):
        return [], []
    lines = [l for l in open(path, encoding="utf-8").read().split("\n") if l.strip()]
    return lines, [json.loads(l) for l in lines]


def verify(path):
    lines, entries = read_entries(path)
    prev = GENESIS
    for i, (line, e) in enumerate(zip(lines, entries), 1):
        if e.get("prev_hash") != prev:
            return "line %d: hash chain broken (an earlier line was changed, removed or reordered)" % i
        prev = digest(line)
    return None


def check_text(name, value):
    if not isinstance(value, str) or not value.strip():
        return "%s is required" % name
    if len(value) > LIMITS.get(name, 400):
        return "%s is longer than %d characters" % (name, LIMITS.get(name, 400))
    if any(re.search(p, value) for p in SECRET_PATTERNS):
        return "%s looks like it contains a secret" % name
    return None


def validate(entry, entries):
    t = entry.get("entry_type")
    if t == "lesson":
        if not re.match(AGENT_RE, entry.get("agent_id", "")):
            return "agent_id must look like CRX-001, crx:agent:name or mn-net:name"
        if entry.get("source_type") not in SOURCES:
            return "source must be one of %s" % SOURCES
        for k in ("evidence", "observation", "proposal", "target_path"):
            err = check_text(k, entry.get(k))
            if err:
                return err
        tp = entry["target_path"]
        if tp.startswith("/") or ".." in tp.split("/"):
            return "target_path must be a relative path inside the repo"
        if any(re.search(p, tp) for p in PROTECTED):
            return "target_path is protected; agents may not propose edits there"
        if entry.get("status") != "proposed":
            return "new lessons must have status proposed"
        return None
    if t == "resolution":
        ids = {e.get("lesson_id") for e in entries if e.get("entry_type") == "lesson"}
        if entry.get("lesson_id") not in ids:
            return "lesson_id does not exist in the log"
        if any(e.get("entry_type") == "resolution" and e.get("lesson_id") == entry["lesson_id"] for e in entries):
            return "this lesson is already resolved; add a new lesson instead"
        if entry.get("outcome") not in OUTCOMES:
            return "outcome must be one of %s" % OUTCOMES
        if entry["outcome"] == "accepted" and not re.match(PR_RE, entry.get("pr_url", "")):
            return "accepted needs the merged pull request URL (https://github.com/owner/repo/pull/N)"
        return None
    return "entry_type must be lesson or resolution"


def append(path, entry):
    bad = verify(path)
    if bad:
        raise SystemExit("refusing to append: " + bad)
    lines, entries = read_entries(path)
    err = validate(entry, entries)
    if err:
        raise SystemExit("rejected: " + err)
    entry["prev_hash"] = digest(lines[-1]) if lines else GENESIS
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path, "a", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(entry, sort_keys=True, ensure_ascii=False) + "\n")
    return entry


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--log", default=LOG)
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("add")
    for k in ("agent", "evidence", "observation", "proposal", "target"):
        a.add_argument("--" + k, required=True)
    a.add_argument("--source", required=True, choices=SOURCES)
    r = sub.add_parser("resolve")
    r.add_argument("--lesson", required=True)
    r.add_argument("--outcome", required=True, choices=OUTCOMES)
    r.add_argument("--pr-url", default="")
    sub.add_parser("verify")
    n = ap.parse_args(argv)
    if n.cmd == "verify":
        bad = verify(n.log)
        print(bad or "ok: chain intact")
        return 1 if bad else 0
    if n.cmd == "add":
        base = {"entry_type": "lesson", "agent_id": n.agent, "source_type": n.source, "evidence": n.evidence,
                "observation": n.observation, "proposal": n.proposal, "target_path": n.target, "status": "proposed", "ts": now()}
        base["lesson_id"] = "tl-" + digest(json.dumps(base, sort_keys=True))[:12]
        e = append(n.log, base)
    else:
        base = {"entry_type": "resolution", "lesson_id": n.lesson, "outcome": n.outcome, "ts": now()}
        if n.pr_url:
            base["pr_url"] = n.pr_url
        e = append(n.log, base)
    print("appended", e.get("lesson_id"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
