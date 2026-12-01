#!/usr/bin/env python3
"""Guardian: read-only watchdog for the repo, city ledger, and public claims.

Audits, never modifies. Checks the kill switch, the protected-file manifest, the
chat ledger hash chain, secret patterns, banned claim language, and stale public
content. Exit 0 = no failures, 1 = failures found, 2 = config error.
Usage: python agents/guardian.py [--repo PATH] [--chat PATH] [--json]

Matching rules: banned phrases match whole words only, and not when directly preceded by
not / no / never / cannot be (so disclaimers such as "not guaranteed" and words such as
"unproven" pass). A line containing "guardian:allow" is skipped by the claims scan. Known
fake test keys in ALLOWED_FIXTURES are ignored by the secrets scan.
"""
import argparse, hashlib, json, os, re, sys
from datetime import datetime, timedelta, timezone

SKIP_DIRS = {".git", "node_modules", "__pycache__"}
TEXT_EXT = {".py", ".js", ".json", ".md", ".html", ".css", ".txt", ".csv", ".yml", ".yaml", ".sh"}
MAX_FILE = 1000000
PUBLIC = ("README.md", "llms.txt")
STALE_DATE = re.compile(r"\b(20\d{2})-(\d{2})-(\d{2})\b")
NEGATIONS = ("not ", "no ", "never ", "cannot be ")
ALLOWED_FIXTURES = ("AKIAABCDEFGHIJKLMNOP",)
ALLOW_MARK = "guardian:allow"


def load_rules(repo):
    with open(os.path.join(repo, "agents", "rules.json"), encoding="utf-8") as f:
        return json.load(f)


def walk_files(repo):
    for root, dirs, names in os.walk(repo):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for n in sorted(names):
            p = os.path.join(root, n)
            try:
                if not (os.path.isfile(p) and os.path.getsize(p) <= MAX_FILE
                        and os.path.splitext(n)[1].lower() in TEXT_EXT):
                    continue
            except OSError:
                continue
            yield os.path.relpath(p, repo).replace(os.sep, "/")


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def check_kill_switch():
    stop = os.path.join(os.path.expanduser("~"), ".codeximmortal-agent", "STOP")
    if os.path.exists(stop):
        return "warn", "kill switch present: the runner is stopped"
    return "pass", "no kill switch; the runner may run"


def check_manifest(repo, rules):
    files = rules.get("manifest_files", [])
    missing = [f for f in files if not os.path.isfile(os.path.join(repo, f))]
    if missing:
        return "fail", "manifest targets missing: " + ", ".join(missing)
    mpath = os.path.join(repo, "agents", "PROTECTED.sha256")
    if not os.path.isfile(mpath):
        return "warn", "PROTECTED.sha256 absent (human step: runner.py update-protected)"
    expect = {}
    with open(mpath, encoding="utf-8") as f:
        for line in f:
            parts = line.strip().split(None, 1)
            if not parts:
                continue
            if len(parts) != 2 or not re.fullmatch(r"[0-9a-fA-F]{64}", parts[0]):
                return "fail", "unparseable manifest line: %r" % line.strip()[:60]
            expect[parts[1].lstrip("*")] = parts[0].lower()
    bad = []
    for f in files:
        want = expect.get(f)
        if want is None:
            bad.append(f + " (absent from manifest)")
        elif sha256_file(os.path.join(repo, f)) != want:
            bad.append(f + " (hash mismatch)")
    if bad:
        return "fail", "protected files changed: " + "; ".join(bad)
    return "pass", "%d protected files match the manifest" % len(files)


def check_ledger(repo, chat_path):
    paths = [chat_path] if chat_path else [
        os.path.join(repo, "city-chat.json"),
        os.path.join(os.path.expanduser("~"), ".codeximmortal-agent", "city-chat.json")]
    path = next((p for p in paths if p and os.path.isfile(p)), None)
    if path is None:
        return "warn", "no chat ledger found yet"
    sys.path.insert(0, os.path.join(repo, "ctp"))
    try:
        import ledger_service as L
    except Exception as e:
        return "warn", "ledger_service not importable: %s" % str(e)[:60]
    try:
        with open(path, encoding="utf-8") as f:
            msgs = json.load(f).get("messages", [])
    except (OSError, ValueError) as e:
        return "fail", "ledger unreadable: %s" % str(e)[:60]
    ok, bad = L.verify_chain(msgs)
    if not ok:
        return "fail", "chain broken at index %s in %s" % (bad, os.path.basename(path))
    head = msgs[-1]["hash"][:12] + "..." if msgs else "genesis"
    return "pass", "%d messages, head %s; unsigned and unanchored, internal consistency only" % (len(msgs), head)


def check_secrets(repo, rules):
    pats = [re.compile(p) for p in rules.get("secret_patterns", [])]
    hits = []
    for rel in walk_files(repo):
        with open(os.path.join(repo, rel), encoding="utf-8", errors="replace") as f:
            for i, line in enumerate(f, 1):
                for fx in ALLOWED_FIXTURES:
                    line = line.replace(fx, "")
                if any(p.search(line) for p in pats):
                    hits.append("%s:%d" % (rel, i))
        if len(hits) >= 20:
            break
    if hits:
        return "fail", "possible secrets: " + ", ".join(hits[:10])
    return "pass", "no secret patterns matched"


def public_files(repo):
    for rel in walk_files(repo):
        if rel.startswith("docs/") or rel in PUBLIC:
            with open(os.path.join(repo, rel), encoding="utf-8", errors="replace") as f:
                yield rel, f.read()


def banned_regex(phrase):
    guard = "".join(r"(?<!\b%s)" % re.escape(n) for n in NEGATIONS)
    return re.compile(guard + r"\b" + re.escape(phrase) + r"\b", re.I)


def check_claims(repo, rules):
    pats = [(b, banned_regex(b)) for b in rules.get("banned_phrases", [])]
    hits = []
    for rel, text in public_files(repo):
        kept = "\n".join(l for l in text.splitlines() if ALLOW_MARK not in l)
        hits += ["%s: %r" % (rel, b) for b, rx in pats if rx.search(kept)]
    if hits:
        return "fail", "banned claim language: " + "; ".join(hits[:5])
    return "pass", "no banned claim language in public files"


def check_freshness(repo, rules):
    stale_days = int(rules.get("stale_days", 60))
    cutoff = datetime.now(timezone.utc).date() - timedelta(days=stale_days)
    hits = []
    for rel, text in public_files(repo):
        for m in STALE_DATE.finditer(text):
            if datetime(int(m.group(1)), int(m.group(2)), int(m.group(3))).date() < cutoff:
                hits.append("%s: %s" % (rel, m.group(0)))
    if hits:
        return "warn", "content older than %d days: %s" % (stale_days, "; ".join(hits[:5]))
    return "pass", "no public content older than %d days" % stale_days


def run_checks(repo, chat_path):
    rules = load_rules(repo)
    return {
        "kill_switch": check_kill_switch(),
        "protected_manifest": check_manifest(repo, rules),
        "chat_ledger": check_ledger(repo, chat_path),
        "secrets": check_secrets(repo, rules),
        "claims_language": check_claims(repo, rules),
        "freshness": check_freshness(repo, rules),
    }


def main(argv=None):
    ap = argparse.ArgumentParser(description="read-only guardian audit")
    ap.add_argument("--repo", default=".")
    ap.add_argument("--chat", default=os.environ.get("CTP_CHAT_PATH"))
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args(argv)
    repo = os.path.abspath(a.repo)
    try:
        res = run_checks(repo, a.chat)
    except (OSError, ValueError) as e:
        print("config error: %s" % e, file=sys.stderr)
        return 2
    report = {"repo": repo,
              "checked_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
              "results": {k: {"status": s, "detail": d} for k, (s, d) in res.items()}}
    report["summary"] = {s: sum(1 for _, (x, _) in res.items() if x == s)
                         for s in ("pass", "warn", "fail")}
    if a.json:
        print(json.dumps(report, indent=2))
    else:
        for k, (s, d) in res.items():
            print("%-18s %-4s %s" % (k, s.upper(), d))
    return 1 if report["summary"]["fail"] else 0


if __name__ == "__main__":
    sys.exit(main())
