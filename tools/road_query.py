#!/usr/bin/env python3
"""Read-only road query: what touches a building, and how well is each road backed?
Returns facts only. It never scores, ranks or promotes anything.
Usage: python tools/road_query.py NODE_ID [--graph P] [--flows P]
"""
import argparse, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import build_flows as B


def brief(flows, node_id):
    roads = []
    for f in flows["flows"]:
        if node_id in (f["from"], f["to"]):
            out = f["from"] == node_id
            roads.append({"id": f["id"], "direction": "out" if out else "in",
                          "other": f["to"] if out else f["from"], "class": f["class"],
                          "source": f["source"], "note": B.NOTES[f["class"]]})
    n_obs = sum(r["class"] == "observed" for r in roads)
    return {"node": node_id, "roads": roads, "count": len(roads),
            "designed_only": sum(r["class"] == "designed" for r in roads),
            "has_observed": n_obs > 0,
            "caveat": "Roads show references, not correctness. No road means verified or tested."}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("node")
    ap.add_argument("--graph", default="docs/graph-data.js")
    ap.add_argument("--flows", default="docs/city-flows.json")
    a = ap.parse_args(argv)
    ids = B.node_ids(a.graph)
    if a.node not in ids:
        print("unknown node %r" % a.node, file=sys.stderr)
        return 1
    with open(a.flows, encoding="utf-8") as f:
        flows = json.load(f)
    errs = B.validate(flows, ids)
    if errs:
        print("\n".join(errs), file=sys.stderr)
        return 1
    print(json.dumps(brief(flows, a.node), indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
