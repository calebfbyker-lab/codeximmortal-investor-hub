#!/usr/bin/env python3
# Skill records with benchmark-gated promotion and rollback. A skill is only promoted if it
# scores strictly higher than the current version on the fixed benchmark.
import json, pathlib, re, subprocess, sys, time


def path(d, name):
    return pathlib.Path(d) / (name + ".json")


def load(d, name):
    p = path(d, name)
    return json.loads(p.read_text()) if p.exists() else None


def save(d, rec):
    pathlib.Path(d).mkdir(parents=True, exist_ok=True)
    path(d, rec["name"]).write_text(json.dumps(rec, indent=1))


def score(prompt, bench, cmd, timeout=60):
    ok = 0
    for t in bench["tasks"]:
        r = subprocess.run(cmd, input=json.dumps({"skill": prompt, "input": t["input"]}), capture_output=True, text=True, timeout=timeout)
        out = r.stdout
        good = r.returncode == 0 and all(re.search(m, out, re.I) for m in t.get("must", [])) and not any(re.search(m, out, re.I) for m in t.get("must_not", []))
        ok += good
    return [ok, len(bench["tasks"])]


def promote(d, name, candidate, bench, cmd, model="[unknown]"):
    cur = load(d, name)
    cand = score(candidate, bench, cmd)
    if cur is None:
        rec = {"name": name, "version": 1, "prompt": candidate, "score": cand, "model": model, "history": []}
        save(d, rec)
        return True, cand, None
    curs = score(cur["prompt"], bench, cmd)
    if cand[0] / cand[1] > curs[0] / curs[1]:
        cur["history"].append({"version": cur["version"], "prompt": cur["prompt"], "score": cur["score"], "model": cur.get("model"), "ts": int(time.time())})
        cur.update(version=cur["version"] + 1, prompt=candidate, score=cand, model=model)
        save(d, cur)
        return True, cand, curs
    return False, cand, curs


def rollback(d, name):
    rec = load(d, name)
    if not rec or not rec["history"]:
        return False
    prev = rec["history"].pop()
    rec.update(version=prev["version"], prompt=prev["prompt"], score=prev["score"], model=prev.get("model"))
    save(d, rec)
    return True


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("op", choices=["promote", "rollback", "show"])
    ap.add_argument("--dir", default="agents/skills")
    ap.add_argument("--name", required=True)
    ap.add_argument("--candidate-file")
    ap.add_argument("--bench", default="agents/bench/tasks.json")
    ap.add_argument("--cmd", nargs="+")
    a = ap.parse_args()
    if a.op == "promote":
        done, cs, cu = promote(a.dir, a.name, pathlib.Path(a.candidate_file).read_text(), json.loads(pathlib.Path(a.bench).read_text()), a.cmd)
        print(json.dumps({"promoted": done, "candidate": cs, "current": cu}))
    elif a.op == "rollback":
        print(rollback(a.dir, a.name))
    else:
        print(json.dumps(load(a.dir, a.name), indent=1))
