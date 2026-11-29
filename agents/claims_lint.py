#!/usr/bin/env python3
# Claims linter. Enforces the evidence rules in agents/rules.json against claims.csv.
# Usage: python agents/claims_lint.py [--root DIR] [--no-paths]
import argparse, csv, json, pathlib, re, sys
from datetime import date

HERE = pathlib.Path(__file__).resolve().parent
COLS = ["id", "claim", "evidence_level", "evidence_path", "limitations", "as_of"]


def local_terms(root):
    out = []
    for p in (pathlib.Path(root) / "ctp" / "denylist.local.txt", pathlib.Path.home() / ".codeximmortal-agent" / "denylist.txt"):
        if p.exists():
            out += [l.strip() for l in p.read_text().splitlines() if l.strip()]
    return out


def items(path):
    return [s.strip() for s in re.split(r";", path) if s.strip()]


def kind(item):
    if item.lower() == "none":
        return "none"
    if item.startswith("http"):
        return "url"
    tok = item.split()[0].split("#")[0]
    if "/" in tok or re.search(r"\.(md|csv|py|js|json|html|txt)$", tok):
        return "local"
    return "other"


def lint(root, rules=None, today=None, check_paths=True):
    root = pathlib.Path(root)
    rules = rules or json.loads((HERE / "rules.json").read_text())
    today = today or date.today()
    errs, warns = [], []
    p = root / "claims.csv"
    if not p.exists():
        return ["claims.csv missing"], []
    text = p.read_text(encoding="utf-8")
    rd = csv.DictReader(text.splitlines())
    if rd.fieldnames != COLS:
        return ["claims.csv header must be exactly: " + ",".join(COLS)], []
    seen = set()
    for r in rd:
        cid = r["id"]
        t = cid + ": "
        if not re.fullmatch(r"C\d{2,}", cid):
            errs.append(t + "bad id")
        if cid in seen:
            errs.append(t + "duplicate id")
        seen.add(cid)
        lvl = r["evidence_level"]
        if lvl not in rules["levels"]:
            errs.append(t + "unknown evidence level '%s'" % lvl)
        if not r["limitations"].strip():
            errs.append(t + "limitations are required")
        try:
            d = date.fromisoformat(r["as_of"])
            if (today - d).days > rules["stale_days"]:
                warns.append(t + "as_of is %d days old" % (today - d).days)
        except ValueError:
            errs.append(t + "as_of is not an ISO date")
        kinds = [kind(i) for i in items(r["evidence_path"])]
        if lvl in rules["needs_artifact"] and not any(k in ("url", "local") for k in kinds):
            errs.append(t + "level '%s' needs a checkable artifact (URL or repo path)" % lvl)
        if check_paths:
            for i in items(r["evidence_path"]):
                if kind(i) == "local":
                    tok = i.split()[0].split("#")[0]
                    if not (root / tok).exists():
                        errs.append(t + "evidence path not found: " + tok)
        c = r["claim"]
        for ph in rules["banned_phrases"]:
            if re.search(r"\b" + re.escape(ph) + r"\b", c, re.I):
                errs.append(t + "banned phrase in claim: " + ph)
        if re.search(rules["forecast_regex"], c, re.I):
            errs.append(t + "forecast wording in claim")
        if "$" in c and re.search(rules["valuation_words"], c, re.I) and not re.search(rules["valuation_limit_regex"], r["limitations"], re.I):
            errs.append(t + "valuation figure without 'arithmetic/illustration' limitation")
        if lvl in rules["needs_artifact"] and re.search(rules["revenue_words"], c, re.I) and "invoice" not in r["evidence_path"].lower():
            errs.append(t + "revenue/customer/sales claim at '%s' needs invoice evidence" % lvl)
    for term in local_terms(root):
        if term in text:
            errs.append("claims.csv contains a locally denied term (value not shown)")
    return errs, warns


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".")
    ap.add_argument("--no-paths", action="store_true")
    a = ap.parse_args(argv)
    errs, warns = lint(a.root, check_paths=not a.no_paths)
    for w in warns:
        print("WARN:", w)
    for e in errs:
        print("FAIL:", e)
    if not errs:
        print("OK")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main())
