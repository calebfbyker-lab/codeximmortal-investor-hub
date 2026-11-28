"""End-to-end demo: detect -> plan -> gate -> record -> verify -> tamper test."""
import copy
import json
import sys

from .agents import Executor, Sentinel, Strategist
from .data import generate
from .journal import Journal


def run(approve=(), seed=7):
    j = Journal()
    events = generate(seed)
    j.append("ARCHIVIST", "run_start", {"events": len(events), "data": "synthetic", "seed": seed})
    findings = Sentinel().analyze(events)
    for f in findings:
        j.append("SENTINEL", "finding", f.__dict__)
    actions = Strategist().plan(findings)
    results = []
    for a in actions:
        j.append("STRATEGIST", "proposal", a.__dict__)
        status = Executor().run(a, set(approve))
        j.append("EXECUTOR", "outcome", {"action": a.id, "status": status})
        results.append((a, status))
    ok, bad = j.verify()
    j.append("ARCHIVIST", "verify", {"chain_ok": ok})
    # Tamper test on a copy: change one recorded score and re-verify
    t = copy.deepcopy(j)
    for e in t.entries:
        if e["kind"] == "finding":
            e["payload"]["score"] = 0.0
            break
    t_ok, t_bad = t.verify()
    return {"journal": j, "events": events, "findings": findings,
            "results": results, "chain_ok": ok,
            "tamper_detected": (not t_ok), "tamper_index": t_bad}


def report(r):
    L = ["# CodexImmortal governed-agent demo report", "",
         "All data is synthetic. No real systems, users, or credentials are involved.", ""]
    L += [f"Events analyzed: {len(r['events'])}", f"Findings: {len(r['findings'])}", ""]
    L += ["## Findings", "", "| Event | Actor | Category | Score | Reasons |", "|---|---|---|---|---|"]
    for f in r["findings"]:
        L.append(f"| {f.event_id} | {f.actor} | {f.category} | {f.score} | {', '.join(f.reasons)} |")
    L += ["", "## Proposed actions and outcomes", "",
          "| Action | Playbook | Target | Domain | Human required | Outcome |", "|---|---|---|---|---|---|"]
    for a, s in r["results"]:
        L.append(f"| {a.id} | {a.playbook} | {a.target} | {a.domain} | {a.requires_human} | {s} |")
    L += ["", "## Audit chain", "",
          f"Entries: {len(r['journal'].entries)}",
          f"Chain verifies: {r['chain_ok']}",
          f"Tamper test (one score edited in a copy) detected: {r['tamper_detected']} at entry {r['tamper_index']}", ""]
    L += ["## What this demo shows and does not show", "",
          "- Shows: agent roles, rule-based detection, human gate on restricted domains, tamper-evident journal.",
          "- Does not show: real threat detection accuracy, a trained model, post-quantum signatures (the signature field is an HMAC placeholder), or any real-world execution.",
          "- Executor outcomes are simulated; no side effects exist in this code.", ""]
    return "\n".join(L)


if __name__ == "__main__":
    approve = [a for a in sys.argv[1:]]
    print(report(run(approve)))
