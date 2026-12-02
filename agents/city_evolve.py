#!/usr/bin/env python3
# City evolve: the try-compare-keep loop for the visual designer role. For one queued visual task it
# (1) scores the city with city_qa, (2) lets the model edit a COPY of docs/ (only docs/visual/visual.css
# and docs/visual/visual.js, via agent_visual's validation), (3) scores the copy, and (4) writes the edit
# back to your working tree only if the score rose and no new high-severity finding appeared.
# It never commits, pushes or merges: kept edits show up in `git status` for a human to review.
# `propose` asks the model for up to 3 small visual tasks based on the current QA report.
# Env: AGENT_MODEL (required), AGENT_MODEL_URL, AGENT_API_STYLE, as in agent.py.
import argparse, hashlib, json, os, pathlib, re, shutil, sys, tempfile, time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import agent, agent_visual, city_qa

PROPOSE_SYSTEM = (
    "You plan small visual improvements for a static investor-data-room web page with a 3D canvas. A QA report with a score is given. "
    "Reply with JSON only: {\"tasks\": [{\"title\": \"<one imperative sentence, under 140 characters>\"}]} with at most 3 tasks. "
    "Each task must be doable by editing only docs/visual/visual.css or docs/visual/visual.js (layout, spacing, type, contrast, focus styles, motion). "
    "Never propose adding claims, numbers or copy, hiding notices or labels, network calls, or editing any other file. "
    "If nothing measurable can be improved, return an empty tasks list."
)


def read(p):
    try:
        return pathlib.Path(p).read_text(encoding="utf-8")
    except OSError:
        return ""


def log(state, **kw):
    kw["ts"] = int(time.time())
    p = pathlib.Path(state)
    p.mkdir(parents=True, exist_ok=True)
    with open(p / "evolve.jsonl", "a") as f:
        f.write(json.dumps(kw) + "\n")
    return kw


def next_task(state):
    tdir = pathlib.Path(state) / "tasks"
    ts = [json.loads(p.read_text()) | {"_path": str(p)} for p in sorted(tdir.glob("T-*.json"))] if tdir.exists() else []
    ts = [t for t in ts if t.get("kind") == "visual"]
    ts.sort(key=lambda t: (t.get("priority", 5), t["id"]))
    return ts[0] if ts else None


def finish(state, task, result):
    done = pathlib.Path(state) / "done"
    done.mkdir(parents=True, exist_ok=True)
    shutil.move(task["_path"], done / pathlib.Path(task["_path"]).name)
    return result


def qa(docs, out, **kw):
    return city_qa.run(docs, out, True, kw.get("wait", 6.0), kw.get("gap", 3.0), kw.get("fps_ms", 1500))


def attempt(repo, state, task, env, apply=True, **kw):
    repo, qa_out = pathlib.Path(repo).resolve(), pathlib.Path(state) / "qa"
    base = qa(repo / "docs", qa_out / "before", **kw)
    tmp = pathlib.Path(tempfile.mkdtemp())
    shutil.copytree(repo / "docs", tmp / "docs")
    (tmp / "agents").mkdir()
    shutil.copy(repo / "agents" / "rules.json", tmp / "agents" / "rules.json")
    tf = tmp / "task.json"
    tf.write_text(json.dumps({k: v for k, v in task.items() if k != "_path"}))
    code = agent_visual.main(dict(env, TASK_FILE=str(tf)), tmp)
    if code != 0:
        return finish(state, task, log(state, task=task["id"], result="rejected", code=code, score=base["score"]))
    changed = [rel for rel in agent_visual.ALLOWED if read(tmp / rel) != read(repo / rel)]
    if not changed:
        return finish(state, task, log(state, task=task["id"], result="no_change", score=base["score"]))
    new = qa(tmp / "docs", qa_out / "after", **kw)
    cmp = city_qa.compare(base, new)
    if cmp["verdict"] == "keep" and apply:
        for rel in changed:
            (repo / rel).parent.mkdir(parents=True, exist_ok=True)
            (repo / rel).write_text(read(tmp / rel), encoding="utf-8")
    return finish(state, task, log(state, task=task["id"], result="kept" if cmp["verdict"] == "keep" and apply else "reverted",
                                   files=changed, old=cmp["old"], new=cmp["new"], reason=cmp["reason"]))


def propose(repo, state, env, report=None, **kw):
    repo = pathlib.Path(repo).resolve()
    report = report or qa(repo / "docs", pathlib.Path(state) / "qa" / "propose", **kw)
    prompt = "QA SCORE: %s\nFINDINGS:\n%s\nMETRICS: %s\n\nCURRENT docs/visual/visual.css:\n%s" % (
        report["score"], "\n".join("- %s %s" % (f["severity"], f["title"]) for f in report["findings"][:20]) or "(none)",
        json.dumps(report.get("metrics", {}))[:1500], agent.read_capped(repo / "docs" / "visual" / "visual.css", 6000) or "(empty)")
    old = agent.SYSTEM
    agent.SYSTEM = PROPOSE_SYSTEM
    try:
        raw = agent.call_model(prompt, env)
    finally:
        agent.SYSTEM = old
    try:
        items = json.loads(agent_visual.strip_fence(raw)).get("tasks", [])
    except (ValueError, AttributeError):
        return []
    rules = json.loads((repo / "agents" / "rules.json").read_text())
    tdir = pathlib.Path(state) / "tasks"
    tdir.mkdir(parents=True, exist_ok=True)
    seen_p = pathlib.Path(state) / "proposed.txt"
    seen = set(seen_p.read_text().split()) if seen_p.exists() else set()
    made = []
    for it in items if isinstance(items, list) else []:
        if len(made) >= 3:
            break
        title = it.get("title") if isinstance(it, dict) else None
        if not isinstance(title, str) or not title.strip() or len(title) > 140:
            continue
        try:
            agent_visual.check_banned(title, rules)
        except ValueError:
            continue
        key = hashlib.sha256(title.strip().lower().encode()).hexdigest()[:10]
        if key in seen:
            continue
        tid = city_qa.next_task_id(state)
        (tdir / (tid + ".json")).write_text(json.dumps({"id": tid, "title": "Proposed: " + title.strip(), "kind": "visual", "priority": 4, "files": ["docs/index.html"]}))
        seen.add(key)
        made.append(tid)
    seen_p.write_text("\n".join(sorted(seen)))
    return made


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["run", "propose"])
    ap.add_argument("--repo", default=".")
    ap.add_argument("--state", default=str(pathlib.Path.home() / ".codeximmortal-agent-visual"))
    ap.add_argument("--dry", action="store_true", help="score the edit but never write it back")
    a = ap.parse_args(argv)
    if not os.environ.get("AGENT_MODEL"):
        print("AGENT_MODEL is not set", file=sys.stderr)
        return 2
    if a.cmd == "propose":
        print(json.dumps({"queued": propose(a.repo, a.state, os.environ)}))
        return 0
    if (pathlib.Path(a.state) / "STOP").exists():
        print(json.dumps({"result": "stopped"}))
        return 0
    task = next_task(a.state)
    if not task:
        print(json.dumps({"result": "no_tasks"}))
        return 0
    print(json.dumps(attempt(a.repo, a.state, task, os.environ, apply=not a.dry)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
