#!/usr/bin/env python3
"""growth_tool.py: offline checks for docs/city-growth.json (the simulated Civic Quarter).

Commands
  validate [path]                 Check the file against the same rules city-growth.js applies in the browser.
  merge CANDIDATES [--top N] [--epoch E] [--write] [--data path]
                                  Policy-filter proposals made by any offline generator (a local model, a sandbox job, a person),
                                  keep the top N by score, and append them as status "proposed". Nothing is ever written as approved.
  test                            Run the built-in unit tests.

What this is not: it does not call any AI model, and it does not run CI-068 Environment Forge or the CI-061 tournament. Whatever produces
the candidates file (and its "score") runs elsewhere. This tool only enforces the fail-closed rules and keeps the human gate: a person
flips a status to "approved" in a reviewed pull request. Python standard library only.

Candidate file shape: {"candidates": [ {id, kind, name, seed, parent, source_env_template, tools, what, why, not, proposed_by,
capabilities, synthetic_data_only, score}, ... ]}   (epoch, status, ev and review are set here, not by the generator)
"""
import json, re, sys, unittest, argparse, copy

KINDS = ["cafe", "restaurant", "grocery", "market", "school", "clinic"]
STAT = ["proposed", "approved", "rejected", "retired"]
TYPES = ["module", "prototype", "registry_agent", "doc", "repo"]
TEMPLATES = [None, "ai_startup", "industrial_sales", "quant_research", "sre_reliability", "supply_chain", "soc_defense"]
FORBIDDEN = {"brokerage", "contract_execution", "custody", "customer_messaging", "e_signature", "email_send", "exchange_order",
             "live_connector", "money_movement", "payment", "production_deploy", "refund", "trade_execution", "wallet"}
PUBLIC_REPOS = {"codeximmortalagent", "codeximmortalmaster", "codeximmortal-homelab-starter", "codeximmortal-investor-hub",
                "codeximmortal-model-lab", "codex-local-llm", "CodexImmortal-ImmortalOS", "codeximmortal-mcp", "codeximmortal-commerceos"}
MAX_N, MAX_DEPTH, MAX_CHILDREN = 12, 5, 4
ID_RE = re.compile(r"^gr-[a-z0-9-]{3,40}$")
PATH_RE = re.compile(r"^[A-Za-z0-9_./-]{1,80}$")


def s(v, n):
    return isinstance(v, str) and 0 < len(v) <= n


def check_item(b, seen, candidate=False):
    """Return an error string, or '' when the entry is acceptable."""
    if not isinstance(b, dict):
        return "not an object"
    if not (isinstance(b.get("id"), str) and ID_RE.match(b["id"])):
        return "bad id"
    if b["id"] in seen:
        return "duplicate id " + b["id"]
    if b.get("kind") not in KINDS:
        return "unknown kind %r" % b.get("kind")
    if not s(b.get("name"), 60):
        return "bad name"
    if not candidate:
        if b.get("ev") != "simulation":
            return "evidence label must be simulation"
        if b.get("status") not in STAT:
            return "bad status"
        e = b.get("epoch")
        if not (isinstance(e, int) and not isinstance(e, bool) and 1 <= e <= 99):
            return "bad epoch"
    sd = b.get("seed")
    if not (isinstance(sd, int) and not isinstance(sd, bool) and 0 <= sd <= 99999):
        return "bad seed"
    for k in ("what", "why", "not"):
        if not s(b.get(k), 400):
            return "%s is required (max 400 chars)" % k
    if not s(b.get("proposed_by"), 100):
        return "proposed_by is required"
    p = b.get("parent")
    if p is not None and not s(p, 44):
        return "bad parent"
    if b.get("source_env_template") not in TEMPLATES:
        return "unknown source_env_template"
    tools = b.get("tools")
    if not isinstance(tools, list) or len(tools) > 8:
        return "tools must be a list of at most 8"
    for t in tools:
        if not isinstance(t, dict) or t.get("type") not in TYPES or not s(t.get("ref"), 60) or not s(t.get("label"), 160):
            return "bad tool entry"
        if "path" in t and not (isinstance(t["path"], str) and PATH_RE.match(t["path"]) and ".." not in t["path"] and not t["path"].startswith("/")):
            return "bad tool path"
        if "repo" in t and t["repo"] not in PUBLIC_REPOS:
            return "tool repo is not a public repository"
    caps = b.get("capabilities") or []
    if not isinstance(caps, list):
        return "capabilities must be a list"
    bad = sorted(FORBIDDEN & set(map(str, caps)))
    if bad:
        return "forbidden capability: " + ", ".join(bad)
    if candidate and b.get("synthetic_data_only") is not True:
        return "synthetic_data_only must be true"
    return ""


def validate_doc(d):
    """Return a list of problems for the whole file (empty list = valid)."""
    out = []
    if not isinstance(d, dict) or d.get("version") != 1 or not isinstance(d.get("buildings"), list):
        return ["file shape: need version 1 and a buildings list"]
    seen = {}
    for i, b in enumerate(d["buildings"]):
        e = check_item(b, seen)
        if e:
            out.append("%s: %s" % (b.get("id") if isinstance(b, dict) else "#%d" % i, e))
            continue
        seen[b["id"]] = b
    live = [b for b in seen.values() if b["status"] in ("proposed", "approved")]
    if len(live) > MAX_N:
        out.append("more than %d live buildings (%d)" % (MAX_N, len(live)))
    depth, kids = {}, {}
    for b in sorted(live, key=lambda x: (x["epoch"], x["id"])):
        p = b["parent"]
        if p is None:
            depth[b["id"]] = 0
            continue
        pb = seen.get(p)
        if pb is None or p not in depth or pb["epoch"] >= b["epoch"]:
            out.append("%s: parent %s is missing, not live, or not from an earlier epoch" % (b["id"], p))
            continue
        depth[b["id"]] = depth[p] + 1
        if depth[b["id"]] > MAX_DEPTH:
            out.append("%s: generation %d is over the limit of %d" % (b["id"], depth[b["id"]], MAX_DEPTH))
        kids[p] = kids.get(p, 0) + 1
        if kids[p] > MAX_CHILDREN:
            out.append("%s: parent %s has more than %d children" % (b["id"], p, MAX_CHILDREN))
    return out


def merge(data, cands, top, epoch):
    """Return (new_data, accepted_ids, rejected_messages). Never writes status approved."""
    data = copy.deepcopy(data)
    seen = {b["id"]: b for b in data["buildings"]}
    rejected, ok = [], []
    for c in cands:
        e = check_item(c, seen, candidate=True)
        if not e and c.get("parent") is not None and c["parent"] not in seen:
            e = "parent %s is not in the file" % c["parent"]
        if e:
            rejected.append("%s: %s" % (c.get("id") if isinstance(c, dict) else "?", e))
            continue
        if not isinstance(c.get("score"), (int, float)) or isinstance(c.get("score"), bool):
            rejected.append("%s: score is required (number)" % c["id"])
            continue
        ok.append(c)
    ok.sort(key=lambda x: (-x["score"], x["id"]))
    if epoch is None:
        epoch = max([b["epoch"] for b in data["buildings"]] or [0]) + 1
    added = []
    for c in ok[:top]:
        b = {k: c[k] for k in ("id", "kind", "name", "seed", "parent", "source_env_template", "tools", "what", "why", "not", "proposed_by") if k in c}
        b.setdefault("source_env_template", None)
        b.update({"epoch": epoch, "ev": "simulation", "status": "proposed", "review": None, "capabilities": list(c.get("capabilities") or [])})
        trial = copy.deepcopy(data)
        trial["buildings"].append(b)
        problems = validate_doc(trial)
        if problems:
            rejected.append("%s: %s" % (c["id"], "; ".join(problems)))
            continue
        data["buildings"].append(b)
        added.append(b["id"])
    for c in ok[top:]:
        rejected.append("%s: not in the top %d by score" % (c["id"], top))
    return data, added, rejected


class Tests(unittest.TestCase):
    def base(self):
        return {"version": 1, "buildings": []}

    def cand(self, i="gr-cafe-5001", **kw):
        c = {"id": i, "kind": "cafe", "name": "Test Cafe (simulated)", "seed": 1, "parent": None, "source_env_template": "ai_startup",
             "tools": [], "what": "w", "why": "y", "not": "n", "proposed_by": "test", "capabilities": [], "synthetic_data_only": True, "score": 1.0}
        c.update(kw)
        return c

    def test_merge_marks_proposed_only(self):
        d, a, r = merge(self.base(), [self.cand()], 4, None)
        self.assertEqual(a, ["gr-cafe-5001"])
        self.assertEqual(d["buildings"][0]["status"], "proposed")
        self.assertEqual(d["buildings"][0]["ev"], "simulation")
        self.assertEqual(d["buildings"][0]["epoch"], 1)

    def test_forbidden_capability_rejected(self):
        d, a, r = merge(self.base(), [self.cand(capabilities=["payment"])], 4, None)
        self.assertEqual(a, [])
        self.assertIn("forbidden", r[0])

    def test_non_synthetic_rejected(self):
        d, a, r = merge(self.base(), [self.cand(synthetic_data_only=False)], 4, None)
        self.assertEqual(a, [])

    def test_top_n_by_score(self):
        cs = [self.cand("gr-cafe-%d" % (6000 + i), score=float(i)) for i in range(6)]
        d, a, r = merge(self.base(), cs, 4, None)
        self.assertEqual(len(a), 4)
        self.assertIn("gr-cafe-6005", a)
        self.assertNotIn("gr-cafe-6000", a)

    def test_child_limit(self):
        d = self.base()
        d, a, r = merge(d, [self.cand("gr-root-1000")], 4, 1)
        for i in range(5):
            d, a, r = merge(d, [self.cand("gr-kid-%d" % (7000 + i), parent="gr-root-1000")], 4, 2 + i)
        kids = [b for b in d["buildings"] if b["parent"] == "gr-root-1000"]
        self.assertEqual(len(kids), 4)

    def test_depth_limit(self):
        d = self.base()
        d, a, r = merge(d, [self.cand("gr-gen-0000")], 4, 1)
        for g in range(1, 7):
            d, a, r = merge(d, [self.cand("gr-gen-%04d" % g, parent="gr-gen-%04d" % (g - 1))], 4, 1 + g)
        self.assertEqual(len(d["buildings"]), 6)

    def test_unknown_kind_and_parent(self):
        d, a, r = merge(self.base(), [self.cand(kind="casino"), self.cand("gr-cafe-5002", parent="gr-nope-1")], 4, None)
        self.assertEqual(a, [])
        self.assertEqual(len(r), 2)

    def test_cap_of_twelve(self):
        d = self.base()
        for i in range(12):
            d, a, r = merge(d, [self.cand("gr-cafe-%d" % (8000 + i))], 4, 1)
        d, a, r = merge(d, [self.cand("gr-cafe-8999")], 4, 2)
        self.assertEqual(a, [])

    def test_validate_catches_bad_evidence(self):
        d, a, r = merge(self.base(), [self.cand()], 4, None)
        d["buildings"][0]["ev"] = "tested"
        self.assertTrue(validate_doc(d))


def main(argv):
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    v = sub.add_parser("validate"); v.add_argument("path", nargs="?", default="docs/city-growth.json")
    m = sub.add_parser("merge"); m.add_argument("candidates"); m.add_argument("--data", default="docs/city-growth.json")
    m.add_argument("--top", type=int, default=4); m.add_argument("--epoch", type=int); m.add_argument("--write", action="store_true")
    sub.add_parser("test")
    a = ap.parse_args(argv)
    if a.cmd == "test":
        return 0 if unittest.main(argv=["x"], exit=False).result.wasSuccessful() else 1
    if a.cmd == "validate":
        probs = validate_doc(json.load(open(a.path, encoding="utf-8")))
        print("\n".join(probs) if probs else "ok")
        return 1 if probs else 0
    data = json.load(open(a.data, encoding="utf-8"))
    cands = json.load(open(a.candidates, encoding="utf-8")).get("candidates", [])
    new, added, rej = merge(data, cands, max(0, min(a.top, MAX_CHILDREN)), a.epoch)
    print("added (status proposed, needs human review):", added or "none")
    for r in rej:
        print("rejected:", r)
    if a.write and added:
        json.dump(new, open(a.data, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
        print("wrote", a.data)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
