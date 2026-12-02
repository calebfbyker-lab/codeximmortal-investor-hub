#!/usr/bin/env python3
"""validate_exchange.py: check runbooks, playbooks, the knowledge graph and trade records.

Reads docs/exchange/{runbooks,playbooks,trades}/*.json and docs/exchange/graph.json (any may be absent).
Optional docs/city-agents.json: a list of agent profiles (agent_id, side, authority_ceiling) used for trade checks.
Reports problems and exits 1 if any. It changes nothing and runs nothing. Standard library only.
A step is text for humans or replays. The command check is a heuristic, not a guarantee.
"""
import glob, json, os, re, sys

B = ["war-lab", "commercial", "shared-public"]
LV = ["L0", "L1", "L2", "L3", "L4", "L5"]
SIDE_OK = {"commercial": {"commercial", "shared-public"}, "war-lab": {"war-lab", "shared-public"}}
CMD = [r"^\s*[$>#]\s", r"^\s*(sudo|curl|wget|rm|chmod|git|pip|npm|python|bash|sh|powershell|ssh|scp|docker)\s", r"`{3}", r"\|\s*(sh|bash)\b", r"&&"]
SECRET = [r"AKIA[0-9A-Z]{16}", r"ghp_[A-Za-z0-9]{30,}", r"github_pat_[A-Za-z0-9_]{30,}", r"-----BEGIN [A-Z ]*PRIVATE KEY-----", r"sk_live_[A-Za-z0-9]{10,}", r"xox[baprs]-[A-Za-z0-9-]{10,}"]
PR = r"^https://github\.com/[A-Za-z0-9._-]+/[A-Za-z0-9._-]+/pull/\d+$"


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def text_problem(t):
    if any(re.search(p, t) for p in SECRET):
        return "looks like a secret"
    if any(re.search(p, t, re.I) for p in CMD):
        return "looks like a command; steps must be prose"
    return None


def ok_pair(a, b):
    return a == b or "shared-public" in (a, b)


def check_runbook(r, out, name):
    if r.get("boundary") not in B:
        out.append("%s: boundary missing or invalid" % name)
    if r.get("max_authority") not in LV:
        out.append("%s: max_authority must be L0-L5" % name)
    ns = [s.get("n") for s in r.get("steps", [])]
    if ns != list(range(1, len(ns) + 1)):
        out.append("%s: step numbers must run 1..N in order" % name)
    for s in r.get("steps", []):
        p = text_problem(s.get("text", ""))
        if p:
            out.append("%s step %s: %s" % (name, s.get("n"), p))
    for t in r.get("preconditions", []):
        p = text_problem(t)
        if p:
            out.append("%s precondition: %s" % (name, p))
    src = r.get("source", {})
    if src.get("type") == "file" and not re.match(r"^[a-f0-9]{40}$", src.get("commit_sha", "")):
        out.append("%s: a file source needs commit_sha" % name)


def main(root="docs/exchange", agents_path="docs/city-agents.json"):
    out, warn = [], []
    runbooks, playbooks = {}, {}
    for p in sorted(glob.glob(os.path.join(root, "runbooks", "*.json"))):
        r = load(p)
        check_runbook(r, out, p)
        if r.get("runbook_id") in runbooks:
            out.append("%s: duplicate runbook_id" % p)
        runbooks[r.get("runbook_id")] = r
    for p in sorted(glob.glob(os.path.join(root, "playbooks", "*.json"))):
        pb = load(p)
        playbooks[pb.get("playbook_id")] = pb
        orders = [s.get("order") for s in pb.get("steps", [])]
        if orders != list(range(1, len(orders) + 1)):
            out.append("%s: order must run 1..N" % p)
        for s in pb.get("steps", []):
            rb = runbooks.get(s.get("runbook_id"))
            if not rb:
                out.append("%s: unknown runbook %s" % (p, s.get("runbook_id")))
            elif not ok_pair(pb.get("boundary"), rb.get("boundary")):
                out.append("%s: runbook %s boundary %s does not fit playbook boundary %s" % (p, rb["runbook_id"], rb["boundary"], pb.get("boundary")))
    nodes = {}
    gp = os.path.join(root, "graph.json")
    if os.path.exists(gp):
        g = load(gp)
        for n in g.get("nodes", []):
            if n["id"] in nodes:
                out.append("graph: duplicate node %s" % n["id"])
            nodes[n["id"]] = n
        for e in g.get("edges", []):
            a, b = nodes.get(e["from"]), nodes.get(e["to"])
            if not a or not b:
                out.append("graph: edge %s -> %s points at a missing node" % (e["from"], e["to"]))
            elif not ok_pair(a["boundary"], b["boundary"]):
                out.append("graph: edge %s -> %s crosses the war-lab/commercial boundary" % (e["from"], e["to"]))
    agents = {}
    if os.path.exists(agents_path):
        agents = {a["agent_id"]: a for a in load(agents_path)}
    else:
        warn.append("no %s: trade agent checks skipped" % agents_path)
    for p in sorted(glob.glob(os.path.join(root, "trades", "*.json"))):
        t = load(p)
        art = runbooks.get(t.get("artifact_id")) or playbooks.get(t.get("artifact_id")) or nodes.get(t.get("artifact_id"))
        if not art:
            out.append("%s: artifact %s not found" % (p, t.get("artifact_id")))
            continue
        ab = art.get("boundary")
        if t.get("mode") == "recorded" and not re.match(PR, t.get("pr_url", "")):
            out.append("%s: recorded needs a pull request URL" % p)
        if ab == "shared-public" and not t.get("sanitized"):
            out.append("%s: shared-public trades must be marked sanitized" % p)
        for who in ("from_agent", "to_agent"):
            ag = agents.get(t.get(who))
            if agents and not ag:
                out.append("%s: %s %s is not in the agent profiles" % (p, who, t.get(who)))
            elif ag and ab not in SIDE_OK.get(ag.get("side"), set()):
                out.append("%s: %s (%s side) may not hold a %s artifact" % (p, who, ag.get("side"), ab))
        ag = agents.get(t.get("to_agent"))
        if ag and art.get("max_authority") and LV.index(art["max_authority"]) > LV.index(ag.get("authority_ceiling", "L0")):
            out.append("%s: artifact needs %s but recipient ceiling is %s" % (p, art["max_authority"], ag.get("authority_ceiling")))
    for w in warn:
        print("warning:", w)
    for o in out:
        print("problem:", o)
    print("checked %d runbooks, %d playbooks, %d graph nodes; %d problems" % (len(runbooks), len(playbooks), len(nodes), len(out)))
    return 1 if out else 0


if __name__ == "__main__":
    sys.exit(main(*(sys.argv[1:3])))
