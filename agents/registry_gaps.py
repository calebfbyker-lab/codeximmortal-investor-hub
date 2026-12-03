#!/usr/bin/env python3
"""registry_gaps.py: read-only report of what is missing from the city's agent registry.

Compares docs/crx-agents.json with the CRX ids it should cover, lists gaps and oddities, and checks whether
reviewed profiles exist. It never writes to the repo and never invents agents. Standard library only.

Usage
  python agents/registry_gaps.py [--docs docs] [--first 1] [--last 85] [--json]
"""
import argparse, collections, json, pathlib, re, sys

MN_NET = ["mn-net:sentinel", "mn-net:strategist", "mn-net:archivist", "mn-net:executor"]
NOTE_RANGE = re.compile(r"CRX-(\d{3}) to CRX-(\d{3}) are not included", re.I)


def load(path):
    p = pathlib.Path(path)
    if not p.is_file():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def report(docs, first=1, last=85):
    docs = pathlib.Path(docs)
    reg = load(docs / "crx-agents.json")
    out = {"problems": [], "notes": []}
    if reg is None:
        out["problems"].append("docs/crx-agents.json is missing")
        return out
    rows = reg.get("agents", [])
    ids = [r[0] for r in rows]
    nums = sorted(int(i[4:]) for i in ids if re.fullmatch(r"CRX-\d{3}", i))
    have = set(nums)
    want = set(range(first, last + 1))
    missing = sorted(want - have)
    extra = sorted(have - want)
    out["listed"] = len(ids)
    out["missing_ids"] = ["CRX-%03d" % n for n in missing]
    out["outside_range"] = ["CRX-%03d" % n for n in extra]
    dup_ids = [i for i, c in collections.Counter(ids).items() if c > 1]
    if dup_ids:
        out["problems"].append("duplicate ids: " + ", ".join(dup_ids))
    names = collections.defaultdict(list)
    for r in rows:
        names[r[1]].append(r[0])
    out["duplicate_names"] = {n: v for n, v in names.items() if len(v) > 1}
    out["no_authority_text"] = [r[0] for r in rows if not (len(r) > 3 and str(r[3]).strip())]
    m = NOTE_RANGE.search(reg.get("note", ""))
    if m:
        stated = set(range(int(m.group(1)), int(m.group(2)) + 1))
        if stated != set(missing):
            out["problems"].append("the registry note says CRX-%s to CRX-%s are missing, but the missing ids are %s" % (m.group(1), m.group(2), out["missing_ids"]))
        else:
            out["notes"].append("missing ids match the registry's own note")
    prof = load(docs / "city-agents.json")
    if prof is None:
        out["profiles"] = "docs/city-agents.json is missing, so no agent has a reviewed profile"
    else:
        have_p = {p.get("agent_id") for p in (prof if isinstance(prof, list) else prof.get("agents", []))}
        out["profiles"] = {"count": len(have_p), "registry_without_profile": sorted(set(ids) - have_p)[:200], "mn_net_without_profile": [a for a in MN_NET if a not in have_p]}
    t = docs / "templates"
    out["templates_present"] = sorted(p.name for p in t.glob("*.template.json")) if t.is_dir() else []
    return out


def text(r):
    L = []
    if "listed" in r:
        L.append("registry lists %d agents" % r["listed"])
        L.append("missing ids (%d): %s" % (len(r["missing_ids"]), ", ".join(r["missing_ids"]) or "none"))
        if r["outside_range"]:
            L.append("outside the expected range: " + ", ".join(r["outside_range"]))
        for n, v in r["duplicate_names"].items():
            L.append("same name on several ids (check, not necessarily wrong): %s -> %s" % (n, ", ".join(v)))
        L.append("%d entries have no authority text" % len(r["no_authority_text"]))
        L.append("profiles: %s" % (r["profiles"] if isinstance(r["profiles"], str) else json.dumps(r["profiles"])[:300]))
        L.append("templates present: " + (", ".join(r["templates_present"]) or "none"))
    for n in r["notes"]:
        L.append("note: " + n)
    for p in r["problems"]:
        L.append("PROBLEM: " + p)
    return "\n".join(L)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--docs", default="docs")
    ap.add_argument("--first", type=int, default=1)
    ap.add_argument("--last", type=int, default=85)
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args(argv)
    r = report(a.docs, a.first, a.last)
    print(json.dumps(r, indent=1) if a.json else text(r))
    return 1 if r["problems"] else 0


if __name__ == "__main__":
    sys.exit(main())
