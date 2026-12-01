"""Check ctp/tools.json against ctp/charter.json. Exit 0 only if every rule holds.
Rules: known roles and gates; no human role on agent tools; no forbidden tool names;
agent tools may not write to human-only paths; writes must stay under ctp/proposals/;
status must be implemented or schema_only (nothing is marked verified)."""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def check(charter, tools):
    errs, names = [], set()
    for t in tools.get("tools", []):
        n = t.get("name", "?")
        if n in names:
            errs.append("%s: duplicate" % n)
        names.add(n)
        if set(t) != {"name", "roles", "gate", "writes", "status"}:
            errs.append("%s: fields must be name, roles, gate, writes, status" % n)
            continue
        if n in charter["forbidden_tool_names"]:
            errs.append("%s: forbidden tool name" % n)
        if t["gate"] not in charter["gates"]:
            errs.append("%s: unknown gate" % n)
        if t["status"] not in ("implemented", "schema_only"):
            errs.append("%s: status must be implemented or schema_only" % n)
        if not t["roles"] or any(r not in charter["roles"] or r == "human" for r in t["roles"]):
            errs.append("%s: roles must be agent roles from the charter" % n)
        for w in t["writes"]:
            if not w.startswith("ctp/proposals/"):
                errs.append("%s: writes must stay under ctp/proposals/" % n)
            if any(w.startswith(h) or h.startswith(w) for h in charter["human_only_paths"]):
                errs.append("%s: writes to a human-only path" % n)
        if t["gate"] == "read_only" and t["writes"]:
            errs.append("%s: read_only tool cannot write" % n)
    return errs


def main():
    with open(os.path.join(HERE, "charter.json"), encoding="utf-8") as f:
        c = json.load(f)
    with open(os.path.join(HERE, "tools.json"), encoding="utf-8") as f:
        t = json.load(f)
    errs = check(c, t)
    if errs:
        print("\n".join(errs), file=sys.stderr)
        return 1
    print("charter ok: %d tools" % len(t["tools"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
