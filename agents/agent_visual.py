#!/usr/bin/env python3
# Visual designer role backend for runner.py. The model returns text only; this script validates
# and writes. Role scope: exactly two additive files, docs/visual/visual.css and docs/visual/visual.js.
# It cannot touch existing city files, agents/, ctp/ or .github/. It cannot hide evidence labels,
# notices or limitations, add network calls, or add new claims.
# Env: AGENT_MODEL (required), TASK_FILE (set by runner.py); other AGENT_* vars as in agent.py.
# Seed tasks: python agents/agent_visual.py seed --state <state dir>
import json, os, pathlib, re, sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import agent

ALLOWED = ("docs/visual/visual.css", "docs/visual/visual.js")
MAX_BYTES = 12000
JS_FORBIDDEN = [r"\beval\s*\(", r"\bnew\s+Function\b", r"\bfetch\s*\(", "XMLHttpRequest", "WebSocket", "sendBeacon",
                r"document\.cookie", "localStorage", "sessionStorage", r"https?://", r"\bimport\s*\(", "<script",
                r"\.innerHTML\s*=", "document\.write", r"\bwindow\.open\b", "location\s*="]
CSS_FORBIDDEN = ["@import", r"https?://", r"url\(\s*['\"]?\s*(//|data:text/html)", r"expression\s*\(", "javascript:"]
PROTECTED_SELECTOR = re.compile(r"notice|evidence|limit|disclaim|unknown|legend|badge|lb\b|\.lb|label|footer|hint", re.I)
HIDING = re.compile(r"display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(\.0+)?\s*(;|$|!)|font-size\s*:\s*0\b|color\s*:\s*transparent|clip-path\s*:\s*inset\(\s*100%", re.I)

BRIEF = (
    "You are the Visual Designer for the CodexImmortal investor city (a static page with a 3D canvas and HTML labels). "
    "You may only return full new contents for docs/visual/visual.css and/or docs/visual/visual.js. They load after the existing "
    "inline CSS and scripts, so override with equal or higher specificity; do not rewrite existing files. "
    "Goals: legibility, contrast of at least 4.5:1 for text, consistent spacing and type scale, clear hierarchy, "
    "no overlap at 390px and 1280px widths, visible keyboard focus, respect prefers-reduced-motion, keep the page fast "
    "(no heavy per-frame work, no new network calls). "
    "Hard rules: never hide, shrink to nothing, or recolor to transparent any notice, legend, evidence label, badge, footer or hint; "
    "never add claims, numbers, or marketing copy; never add external URLs, fetch, eval or innerHTML; keep each file under 12000 bytes; "
    "keep existing rules in your file unless the task replaces them. "
    "Reply with JSON only: {\"summary\": \"<one sentence>\", \"edits\": [{\"path\": \"docs/visual/visual.css\", \"content\": \"<full file>\"}]}. "
    "If the task cannot be done safely, return an empty edits list."
)

SEEDS = [
    ("T-0101", "Visual: type scale, spacing and color tokens with 4.5:1 text contrast", ["docs/index.html"]),
    ("T-0102", "Visual: building label legibility (size, outline, crowding) without hiding any label", ["docs/index.html", "docs/city-ui.js"]),
    ("T-0103", "Visual: HUD buttons and panels do not overlap at 390px and 1280px widths", ["docs/index.html"]),
    ("T-0104", "Visual: reduced-motion and focus-visible polish for all controls", ["docs/index.html", "docs/city-ui.js"]),
    ("T-0105", "Visual: guided demo callout styling and readable chat panel", ["docs/city-demo.js", "docs/index.html"]),
]


def strip_fence(raw):
    s = raw.strip()
    m = re.match(r"^```[a-zA-Z]*\s*\n(.*?)\n```\s*$", s, re.S)
    return m.group(1) if m else s


def check_css(text):
    for pat in CSS_FORBIDDEN:
        if re.search(pat, text, re.I):
            raise ValueError("forbidden css pattern: " + pat)
    for block in text.split("}"):
        if "{" not in block:
            continue
        sel, body = block.rsplit("{", 1)
        if PROTECTED_SELECTOR.search(sel) and HIDING.search(body + ";"):
            raise ValueError("css hides protected content: " + sel.strip()[-60:])


def check_js(text):
    for pat in JS_FORBIDDEN:
        if re.search(pat, text):
            raise ValueError("forbidden js pattern: " + pat)


def check_banned(text, rules):
    low = text.lower()
    for ph in rules.get("banned_phrases", []):
        if re.search(r"\b" + re.escape(ph.lower()) + r"\b", low):
            raise ValueError("banned phrase: " + ph)


def validate(edits, rules):
    if not isinstance(edits, list) or len(edits) > len(ALLOWED):
        raise ValueError("edits must be a list of at most %d" % len(ALLOWED))
    out, seen = [], set()
    for e in edits:
        rel, content = e.get("path"), e.get("content")
        if not isinstance(rel, str) or not isinstance(content, str):
            raise ValueError("each edit needs string path and content")
        norm = rel.replace("\\", "/")
        if norm not in ALLOWED or norm in seen:
            raise ValueError("path not allowed for this role: " + rel)
        seen.add(norm)
        if len(content.encode()) > MAX_BYTES:
            raise ValueError("edit too large: " + norm)
        check_banned(content, rules)
        (check_css if norm.endswith(".css") else check_js)(content)
        out.append((norm, content))
    return out


def build_prompt(task, root):
    parts = ["TASK: %s (kind=%s)" % (task.get("title", ""), task.get("kind", ""))]
    for f in ALLOWED:
        parts.append("CURRENT %s:\n%s" % (f, agent.read_capped(root / f, MAX_BYTES) or "(empty)"))
    for f in task.get("files", [])[:3]:
        p = (root / f).resolve()
        if root in p.parents and p.is_file() and f.startswith("docs/"):
            parts.append("REFERENCE (read only) %s:\n%s" % (f, agent.read_capped(p, 7000)))
    return "\n\n".join(parts)


def seed(state):
    tdir = pathlib.Path(state) / "tasks"
    tdir.mkdir(parents=True, exist_ok=True)
    made = []
    for tid, title, files in SEEDS:
        p = tdir / (tid + ".json")
        if p.exists() or (pathlib.Path(state) / "done" / (tid + ".json")).exists():
            continue
        p.write_text(json.dumps({"id": tid, "title": title, "kind": "visual", "priority": 4, "files": files}))
        made.append(tid)
    return made


def main(env=os.environ, root=None):
    root = pathlib.Path(root or os.getcwd()).resolve()
    task = json.loads(pathlib.Path(env["TASK_FILE"]).read_text())
    rules = json.loads((root / "agents" / "rules.json").read_text())
    if not env.get("AGENT_MODEL"):
        print("AGENT_MODEL is not set", file=sys.stderr)
        return 2
    agent.SYSTEM = BRIEF
    raw = agent.call_model(build_prompt(task, root), env)
    try:
        reply = json.loads(strip_fence(raw))
        edits = validate(reply.get("edits", []), rules)
    except (ValueError, AttributeError) as e:
        print("rejected model output: %s" % e, file=sys.stderr)
        return 3
    for rel, content in edits:
        t = root / rel
        t.parent.mkdir(parents=True, exist_ok=True)
        t.write_text(content, encoding="utf-8")
    print(json.dumps({"summary": str(reply.get("summary", ""))[:300], "files": [r for r, _ in edits]}))
    return 0


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "seed":
        st = sys.argv[sys.argv.index("--state") + 1] if "--state" in sys.argv else str(pathlib.Path.home() / ".codeximmortal-agent-visual")
        print(json.dumps(seed(st)))
        sys.exit(0)
    sys.exit(main())
