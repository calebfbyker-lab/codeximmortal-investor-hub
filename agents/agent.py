#!/usr/bin/env python3
# Model backend for runner.py. The model only returns text (JSON edits); this script validates
# every path and writes the files. The model never executes anything.
# Env: AGENT_MODEL (required), AGENT_MODEL_URL (default http://127.0.0.1:11434),
#      AGENT_API_STYLE = ollama | openai (default ollama), AGENT_API_KEY (optional),
#      AGENT_ALLOW_CODE=1 to allow .py/.js/.html/.sh edits (default: docs and data only).
import fnmatch, json, os, pathlib, subprocess, sys, urllib.request

MAX_EDITS, MAX_BYTES = 5, 50000
DOC_EXT = {".md", ".txt", ".csv", ".json"}
CODE_EXT = {".py", ".js", ".html", ".css", ".sh"}
SYSTEM = (
    "You edit files in a public investor data-room repository. Reply with JSON only: "
    '{"summary": "<one sentence>", "edits": [{"path": "<repo-relative path>", "content": "<full new file content>"}]}. '
    "Rules: change as little as possible; never raise an evidence level without a linked artifact; keep every limitation; "
    "write [unknown] for facts you do not have; never state forecasts, guaranteed returns or revenue; valuation figures are "
    "arithmetic only; never touch agents/, ctp/schemas, ctp/validate.py or .github/; no secrets, no private details; "
    "if the task cannot be done safely, return an empty edits list."
)


def read_capped(p, n):
    try:
        return pathlib.Path(p).read_text(encoding="utf-8", errors="replace")[:n]
    except OSError:
        return ""


def build_prompt(task, root):
    files = subprocess.run(["git", "ls-files"], cwd=root, capture_output=True, text=True).stdout.split()[:200]
    parts = ["TASK: %s (kind=%s)" % (task.get("title", ""), task.get("kind", "")), "FILES:\n" + "\n".join(files),
             "claims.csv:\n" + read_capped(root / "claims.csv", 12000)]
    for f in task.get("files", [])[:3]:
        p = (root / f).resolve()
        if root in p.parents and p.is_file():
            parts.append("%s:\n%s" % (f, read_capped(p, 8000)))
    return "\n\n".join(parts)


def call_model(prompt, env):
    base = env.get("AGENT_MODEL_URL", "http://127.0.0.1:11434").rstrip("/")
    style, model = env.get("AGENT_API_STYLE", "ollama"), env["AGENT_MODEL"]
    msgs = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": prompt}]
    if style == "openai":
        url, body = base + "/v1/chat/completions", {"model": model, "messages": msgs, "response_format": {"type": "json_object"}}
    else:
        url, body = base + "/api/chat", {"model": model, "messages": msgs, "stream": False, "format": "json"}
    hdr = {"Content-Type": "application/json"}
    if env.get("AGENT_API_KEY"):
        hdr["Authorization"] = "Bearer " + env["AGENT_API_KEY"]
    req = urllib.request.Request(url, json.dumps(body).encode(), hdr)
    with urllib.request.urlopen(req, timeout=int(env.get("AGENT_TIMEOUT", "300"))) as r:
        data = json.load(r)
    return data["choices"][0]["message"]["content"] if style == "openai" else data["message"]["content"]


def validate(edits, root, rules, allow_code):
    if not isinstance(edits, list) or len(edits) > MAX_EDITS:
        raise ValueError("edits must be a list of at most %d" % MAX_EDITS)
    out = []
    for e in edits:
        rel, content = e.get("path"), e.get("content")
        if not isinstance(rel, str) or not isinstance(content, str) or not rel:
            raise ValueError("each edit needs string path and content")
        if len(content.encode()) > MAX_BYTES:
            raise ValueError("edit too large: " + rel)
        pr = pathlib.PurePosixPath(rel.replace("\\", "/"))
        if pr.is_absolute() or ".." in pr.parts or ".git" in pr.parts:
            raise ValueError("bad path: " + rel)
        norm = pr.as_posix()
        if any(fnmatch.fnmatch(norm, g) for g in rules["protected_globs"]):
            raise ValueError("protected path: " + norm)
        ext = pr.suffix.lower()
        if ext not in DOC_EXT and not (allow_code and ext in CODE_EXT):
            raise ValueError("extension not allowed: " + norm)
        target = (root / norm).resolve()
        if root not in target.parents:
            raise ValueError("path escapes repo: " + norm)
        out.append((target, content))
    return out


def main(env=os.environ, root=None):
    root = pathlib.Path(root or os.getcwd()).resolve()
    task = json.loads(pathlib.Path(env["TASK_FILE"]).read_text())
    rules = json.loads((root / "agents" / "rules.json").read_text())
    if not env.get("AGENT_MODEL"):
        print("AGENT_MODEL is not set", file=sys.stderr)
        return 2
    raw = call_model(build_prompt(task, root), env)
    try:
        reply = json.loads(raw)
        edits = validate(reply.get("edits", []), root, rules, env.get("AGENT_ALLOW_CODE") == "1")
    except (ValueError, AttributeError) as e:
        print("rejected model output: %s" % e, file=sys.stderr)
        return 3
    for target, content in edits:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")
    print(json.dumps({"summary": str(reply.get("summary", ""))[:300], "files": [str(t.relative_to(root)) for t, _ in edits]}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
