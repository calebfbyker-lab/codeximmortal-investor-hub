#!/usr/bin/env python3
"""CTP v0.1 validator. Checks tool descriptors, grants and the build-event ledger.

Usage:
    python ctp/validate.py tool   <file.json>
    python ctp/validate.py grant  <file.json>
    python ctp/validate.py events <ledger.json>      # {"ctp": "0.1", "events": [...]}

Needs: pip install jsonschema
Signatures are only checked for presence. ML-DSA verification is NOT implemented here.
Optional local denylist: ctp/denylist.local.txt (one literal per line, never committed).
"""
import hashlib
import json
import pathlib
import re
import sys
from datetime import datetime, timezone

import jsonschema

HERE = pathlib.Path(__file__).resolve().parent
GENESIS = "0" * 64
HUMAN_ONLY = {"repo.merge", "repo.push_main", "event.sign", "release.publish", "spend.any", "mail.send"}
BUILTIN_DENY = [r"ghp_[A-Za-z0-9]{20,}", r"-----BEGIN [A-Z ]*PRIVATE KEY-----", r"AKIA[0-9A-Z]{16}"]


def load_schema(name):
    return json.loads((HERE / "schemas" / (name + ".schema.json")).read_text())


def schema_errors(obj, name):
    v = jsonschema.Draft202012Validator(load_schema(name), format_checker=jsonschema.FormatChecker())
    return ["%s: %s" % ("/".join(map(str, e.absolute_path)) or "(root)", e.message) for e in v.iter_errors(obj)]


def local_denylist():
    p = HERE / "denylist.local.txt"
    return [l.strip() for l in p.read_text().splitlines() if l.strip()] if p.exists() else []


def content_errors(obj):
    text = json.dumps(obj, sort_keys=True)
    errs = ["blocked pattern: " + pat for pat in BUILTIN_DENY if re.search(pat, text)]
    errs += ["blocked local term (value not shown)" for t in local_denylist() if t in text]
    return errs


def event_hash(ev):
    body = {k: v for k, v in ev.items() if k not in ("hash", "sig")}
    return hashlib.sha256(json.dumps(body, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def check_tool(d):
    return schema_errors(d, "tool") + content_errors(d) + (
        ["tool is human-only and may not be exposed to agents"] if d.get("name") in HUMAN_ONLY else [])


def check_grant(d, now=None):
    errs = schema_errors(d, "grant") + content_errors(d)
    errs += ["human-only tool in grant: " + t for t in d.get("tools", []) if t in HUMAN_ONLY]
    try:
        exp = datetime.fromisoformat(d["expires"].replace("Z", "+00:00"))
        if exp <= (now or datetime.now(timezone.utc)):
            errs.append("grant expired")
    except Exception:
        errs.append("expires is not a valid timestamp")
    return errs


def check_ledger(led):
    errs = []
    if led.get("ctp") != "0.1" or not isinstance(led.get("events"), list):
        return ["ledger must be an object with ctp '0.1' and an events list"]
    prev, seen = GENESIS, set()
    for i, ev in enumerate(led["events"]):
        tag = "event %d" % i
        errs += [tag + ": " + e for e in schema_errors(ev, "event") + content_errors(ev)]
        if ev.get("seq") != i:
            errs.append(tag + ": seq should be %d" % i)
        if ev.get("prev") != prev:
            errs.append(tag + ": prev does not match previous hash")
        if ev.get("hash") != event_hash(ev):
            errs.append(tag + ": hash does not match content")
        if ev.get("task_id") in seen and ev.get("result") == "completed":
            errs.append(tag + ": duplicate completed task_id")
        seen.add(ev.get("task_id"))
        prev = ev.get("hash", prev)
    return errs


def main(argv):
    if len(argv) != 3 or argv[1] not in ("tool", "grant", "events"):
        print(__doc__)
        return 2
    data = json.loads(pathlib.Path(argv[2]).read_text())
    errs = {"tool": check_tool, "grant": check_grant, "events": check_ledger}[argv[1]](data)
    for e in errs:
        print("FAIL:", e)
    if not errs:
        print("OK (schema, content scan" + (", hash chain; signatures NOT verified" if argv[1] == "events" else "") + ")")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
