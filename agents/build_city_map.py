#!/usr/bin/env python3
"""build_city_map.py: build docs/city-map.json from PUBLIC GitHub repositories.

Run it yourself, review the output, and commit it through a pull request. It never writes to GitHub.
Standard library only. Set GITHUB_TOKEN for a higher API rate limit (read-only, public data).

What it does
- Lists public, non-fork, non-archived repos of the owner. Private repos are never read.
- Needs a human-approved config (docs/city-map-config.json). Make a template with --init-config.
- One repo = one district, one top-level directory = one building, one file = one tool card (max 12 per building).
- Drops protected files, secret-looking files and any file whose content trips the simple secret patterns.
- Never invents text. A purpose line comes from the file's own header, else "no description in source".
- Everything is a concept illustration. No revenue, profit or customer figures are produced.
The built-in secret patterns are a basic filter, not a full scan. Review the output before committing.
"""
import argparse, hashlib, json, os, re, sys, urllib.request, urllib.error, datetime

API = "https://api.github.com"
OWNER_DEFAULT = "calebfbyker-lab"
MAX_PER_BUILDING = 12
MAX_FILE_BYTES = 200_000
STATUS_LABEL = "illustration, not observed activity"

PROTECTED = [
    r"^agents/rules\.json$", r"^agents/runner\.py$", r"^agents/agent\.py$", r"(^|/)PROTECTED\.sha256$",
    r"^\.github/", r"^agents/.*(schema|validator)", r"(^|/)schemas?/.*validator",
]
SECRET_NAME = [r"(^|/)\.env", r"\.pem$", r"\.key$", r"\.p12$", r"\.pfx$", r"id_rsa", r"id_ed25519", r"credential", r"secret", r"\.kdbx$"]
SKIP_DIRS = {"node_modules", "vendor", "dist", "build", ".git", "__pycache__", ".venv", "venv", "target"}
SKIP_EXT = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".pdf", ".zip", ".gz", ".tar", ".bin", ".woff", ".woff2",
            ".mp4", ".mp3", ".lock", ".sum", ".pyc", ".onnx", ".pt", ".gguf", ".safetensors"}
SECRET_PATTERNS = [
    r"AKIA[0-9A-Z]{16}", r"ghp_[A-Za-z0-9]{30,}", r"github_pat_[A-Za-z0-9_]{30,}", r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
    r"sk_live_[A-Za-z0-9]{10,}", r"sk-[A-Za-z0-9]{32,}", r"xox[baprs]-[A-Za-z0-9-]{10,}", r"AIza[0-9A-Za-z_-]{35}",
    r"(?i)(api[_-]?key|secret|password|token)\s*[:=]\s*['\"][A-Za-z0-9/+_=-]{16,}['\"]",
]
RISK = [
    ("payments-adjacent", r"(?i)(pay|stripe|checkout|invoice|wallet|billing|refund|payout|settle)"),
    ("crypto-keys", r"(?i)(pqc|mldsa|ml_dsa|ml-dsa|keygen|private_key|keystore|shard|signing)"),
    ("restricted-domain", r"(?i)(kinetic|ot_ics|ics_|biosec|bio_|space_kinetic|weapon)"),
]


def get_json(url, token):
    req = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json", "User-Agent": "city-map-builder"})
    if token:
        req.add_header("Authorization", "Bearer " + token)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def get_raw(repo, path, ref, token):
    url = "%s/repos/%s/contents/%s?ref=%s" % (API, repo, urllib.request.quote(path), ref)
    req = urllib.request.Request(url, headers={"Accept": "application/vnd.github.raw+json", "User-Agent": "city-map-builder"})
    if token:
        req.add_header("Authorization", "Bearer " + token)
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read(MAX_FILE_BYTES + 1).decode("utf-8", "replace")


def sha(s):
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def is_protected(path):
    return any(re.search(p, path) for p in PROTECTED)


def is_secret_name(path):
    return any(re.search(p, path, re.I) for p in SECRET_NAME)


def skip_path(path):
    parts = path.split("/")
    if any(p in SKIP_DIRS for p in parts[:-1]):
        return True
    return os.path.splitext(path)[1].lower() in SKIP_EXT


def kind_of(path):
    low = path.lower()
    base = os.path.basename(low)
    ext = os.path.splitext(low)[1]
    if re.search(r"(^|/)(tests?|__tests__)/", low) or base.startswith("test_") or base.endswith(("_test.py", ".test.js", ".test.ts", ".spec.ts")):
        return "test"
    if base.endswith(".schema.json") or "/schema" in low:
        return "schema"
    if ext == ".md":
        return "blueprint" if "blueprint" in base else "doc"
    if ext in (".txt", ".rst"):
        return "doc"
    if ext in (".py", ".js", ".ts", ".tsx", ".go", ".rs", ".sol"):
        return "module"
    if ext in (".sh", ".ps1", ".bat"):
        return "script"
    if ext in (".json", ".yml", ".yaml", ".toml", ".ini", ".cfg"):
        return "config"
    return None


def risk_of(path):
    for name, pat in RISK:
        if re.search(pat, path):
            return name
    return "none"


def priority(path, kind):
    base = os.path.basename(path).lower()
    score = {"blueprint": 0, "doc": 2, "module": 1, "schema": 3, "script": 4, "test": 5, "config": 6}.get(kind, 9)
    if base.startswith("readme"):
        score = -1
    return (score, path.count("/"), path)


def purpose_from(text, path):
    if not text:
        return None
    ext = os.path.splitext(path)[1].lower()
    lines = [l.rstrip() for l in text.splitlines()[:40]]
    if ext == ".md":
        for l in lines:
            if l.startswith("#"):
                return re.sub(r"^#+\s*", "", l).strip()[:160] or None
        return None
    if ext == ".py":
        m = re.match(r'\s*(?:#![^\n]*\n)?\s*(?:"""|\'\'\')(.*?)(?:"""|\'\'\')', text, re.S)
        if m:
            first = next((x.strip() for x in m.group(1).splitlines() if x.strip()), "")
            return first[:160] or None
        return None
    if ext in (".js", ".ts", ".tsx", ".go", ".rs", ".sol"):
        m = re.match(r"\s*/\*+\s*(.*?)\*/", text, re.S)
        if m:
            first = next((x.strip(" *") for x in m.group(1).splitlines() if x.strip(" *")), "")
            return first[:160] or None
        for l in lines:
            if l.startswith("//"):
                return l.lstrip("/ ").strip()[:160] or None
            if l.strip():
                break
    return None


def has_secret(text):
    return any(re.search(p, text) for p in SECRET_PATTERNS)


def init_config(owner, token, path):
    repos = [r for r in get_json("%s/users/%s/repos?per_page=100&type=owner" % (API, owner), token)
             if not r.get("private") and not r.get("fork") and not r.get("archived")]
    cfg = {"_note": "Human-approved. boundary must be war-lab, commercial or shared-public. Repos with boundary null are skipped. Private repos may be listed under locked with a description you approve; no files are ever read for them.",
           "owner": owner, "scan_limit": 300,
           "districts": {r["name"]: {"district": r["name"], "boundary": None, "description": (r.get("description") or "no description in source")[:200]} for r in repos},
           "locked": [], "shared_public_paths": []}
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(cfg, f, indent=1)
        f.write("\n")
    print("wrote template", path, "- edit boundary and district names, then run again")


def build(cfg, token, out, no_scan=False):
    owner = cfg["owner"]
    repos = {r["name"]: r for r in get_json("%s/users/%s/repos?per_page=100&type=owner" % (API, owner), token)}
    budget = 0 if no_scan else int(cfg.get("scan_limit", 300))
    shared = set(cfg.get("shared_public_paths", []))
    districts, warnings = [], []
    for name, c in sorted(cfg.get("districts", {}).items()):
        r = repos.get(name)
        if not r or r.get("private"):
            warnings.append("skipped %s: not a public repo" % name)
            continue
        if c.get("boundary") not in ("war-lab", "commercial", "shared-public"):
            warnings.append("skipped %s: boundary not set in config" % name)
            continue
        branch = r["default_branch"]
        commit = get_json("%s/repos/%s/commits/%s" % (API, r["full_name"], branch), token)["sha"]
        tree = get_json("%s/repos/%s/git/trees/%s?recursive=1" % (API, r["full_name"], commit), token)
        if tree.get("truncated"):
            warnings.append("%s: file tree truncated by GitHub; some files are missing" % name)
        buildings = {}
        for item in tree.get("tree", []):
            if item.get("type") != "blob" or item.get("size", 0) > MAX_FILE_BYTES:
                continue
            p = item["path"]
            if is_protected(p) or is_secret_name(p) or skip_path(p):
                continue
            k = kind_of(p)
            if not k:
                continue
            bname = p.split("/")[0] if "/" in p else "Root files"
            buildings.setdefault(bname, []).append((p, k))
        out_buildings = []
        for bname in sorted(buildings):
            files = sorted(buildings[bname], key=lambda x: priority(x[0], x[1]))
            cards, omitted = [], 0
            for p, k in files:
                if len(cards) >= MAX_PER_BUILDING:
                    omitted += 1
                    continue
                if budget <= 0:
                    omitted += 1
                    continue
                budget -= 1
                try:
                    text = get_raw(r["full_name"], p, commit, token)
                except (urllib.error.URLError, urllib.error.HTTPError):
                    warnings.append("could not read %s/%s" % (name, p))
                    omitted += 1
                    continue
                if len(text) > MAX_FILE_BYTES or has_secret(text):
                    warnings.append("dropped %s/%s (too large or secret pattern)" % (name, p))
                    omitted += 1
                    continue
                risk = risk_of(p)
                cards.append({
                    "card_id": "tc-" + sha(r["full_name"] + p + commit)[:12], "repo": r["full_name"], "path": p, "kind": k,
                    "district": c.get("district", name), "building": bname,
                    "purpose": purpose_from(text, p) or "no description in source", "maturity": "unknown", "visibility": "public",
                    "boundary": "shared-public" if p in shared else c["boundary"], "source_ref": branch, "source_sha": commit,
                    "risk_class": risk, "actions_allowed": ["inspect"] if risk != "none" else ["inspect", "reference", "compare"],
                    "secret_scan": {"status": "clean", "scanned_at": datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")}})
            if cards or omitted:
                out_buildings.append({"id": "b-" + sha(r["full_name"] + "/" + bname)[:10], "name": bname, "cards": cards, "omitted": omitted})
        districts.append({"id": "d-" + sha(r["full_name"])[:10], "name": c.get("district", name), "repo": r["full_name"],
                          "boundary": c["boundary"], "visibility": "public", "description": c.get("description", ""), "buildings": out_buildings})
    locked = [{"name": l["name"], "description": l.get("description", "no description approved"), "visibility": "private-metadata-only", "cards": []}
              for l in cfg.get("locked", [])]
    doc = {"status_label": STATUS_LABEL,
           "note": "Generated from public repository trees. Concept illustration. Not observed activity. No revenue, profit or customer figures. Review before committing.",
           "districts": districts, "locked": locked, "warnings": warnings}
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        json.dump(doc, f, indent=1, sort_keys=True)
        f.write("\n")
    n_cards = sum(len(b["cards"]) for d in districts for b in d["buildings"])
    print("wrote %s: %d districts, %d cards, %d warnings" % (out, len(districts), n_cards, len(warnings)))
    for w in warnings:
        print("  warning:", w)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--config", default="docs/city-map-config.json")
    ap.add_argument("--out", default="docs/city-map.json")
    ap.add_argument("--init-config", action="store_true", help="write a template config of public repos and stop")
    ap.add_argument("--no-scan", action="store_true", help="read no file contents; produces no cards (dry run of districts only)")
    ap.add_argument("--owner", default=OWNER_DEFAULT)
    a = ap.parse_args()
    token = os.environ.get("GITHUB_TOKEN")
    if a.init_config:
        init_config(a.owner, token, a.config)
        return 0
    if not os.path.exists(a.config):
        print("missing", a.config, "- run with --init-config first", file=sys.stderr)
        return 2
    with open(a.config, encoding="utf-8") as f:
        cfg = json.load(f)
    build(cfg, token, a.out, a.no_scan)
    return 0


if __name__ == "__main__":
    sys.exit(main())
