#!/usr/bin/env python3
# City QA: the analysis step of the improvement loop. Read-only. It serves docs/ on localhost, loads the
# city in headless Chromium at 1280px and 390px, and reports what it sees: console errors, missing files,
# whether the walking figures move, overflow, and overlapping HUD buttons. It never edits the repo.
# Visual findings can be queued for the visual designer role (--enqueue --state DIR). Bugs are only
# reported, for a human, because the visual role may not edit code.
# Needs: pip install playwright && playwright install chromium (only for the browser step).
import argparse, functools, hashlib, http.server, json, pathlib, re, socketserver, sys, threading

LOCAL_REF = re.compile(r"""(?:src|href)=["']([^"':#?]+\.(?:js|css|json|md|html))["']""")
JSON_FILES = ("crx-agents.json", "city-events.json", "city-flows.json", "city-models.json")
VISUAL_FILES = ("visual/visual.css", "visual/visual.js")
HUD = ("#quality", "#home", "#lens")
VIEWPORTS = (("desktop", 1280, 800), ("mobile", 390, 844))


def finding(fid, kind, severity, title, detail=""):
    return {"id": fid, "kind": kind, "severity": severity, "title": title, "detail": str(detail)[:400]}


def short(s):
    return hashlib.sha256(s.encode()).hexdigest()[:8]


def static_checks(docs):
    docs, out = pathlib.Path(docs), []
    idx = docs / "index.html"
    if not idx.is_file():
        return [finding("static:no-index", "bug", "high", "docs/index.html is missing")]
    html = idx.read_text(encoding="utf-8", errors="replace")
    refs = set(LOCAL_REF.findall(html))
    for r in sorted(refs):
        if not (docs / r).is_file():
            out.append(finding("static:missing:" + r, "bug", "high", "index.html references a missing file: " + r))
    for v in VISUAL_FILES:
        if v not in refs:
            out.append(finding("static:unwired:" + v, "bug", "medium", "index.html does not load " + v, "The visual role's output has no effect until it is linked."))
    for j in JSON_FILES:
        p = docs / j
        if p.is_file():
            try:
                json.loads(p.read_text(encoding="utf-8"))
            except ValueError as e:
                out.append(finding("static:json:" + j, "bug", "high", "Invalid JSON: " + j, e))
    return out


def rects_overlap(a, b, min_area=4.0):
    w = min(a["x"] + a["width"], b["x"] + b["width"]) - max(a["x"], b["x"])
    h = min(a["y"] + a["height"], b["y"] + b["height"]) - max(a["y"], b["y"])
    return w > 0 and h > 0 and w * h > min_area


def serve(docs):
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(H, directory=str(docs)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


HUD_JS = "(sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, width: r.width, height: r.height}; }"
AGENTS_JS = "() => (window.__crx && window.__crx.agents) ? window.__crx.agents() : null"
INFO_JS = "() => window.__crx ? {count: window.__crx.count(), stats: window.__crx.stats(), verts: window.__crx.verts()} : null"


def browser_checks(url, out_dir, wait=6.0, gap=3.0):
    from playwright.sync_api import sync_playwright
    out_dir = pathlib.Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    fs, metrics = [], {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        for name, w, h in VIEWPORTS:
            ctx = b.new_context(viewport={"width": w, "height": h}, reduced_motion="no-preference")
            pg, msgs = ctx.new_page(), []

            def on_console(m, msgs=msgs):
                if m.type in ("error", "warning"):
                    msgs.append((m.type, m.text))

            pg.on("console", on_console)
            pg.on("pageerror", lambda e, msgs=msgs: msgs.append(("pageerror", str(e))))
            pg.on("requestfailed", lambda r, msgs=msgs: msgs.append(("requestfailed", r.url)))
            pg.goto(url, wait_until="load")
            pg.wait_for_timeout(int(wait * 1000))
            pg.screenshot(path=str(out_dir / (name + ".png")))
            for kind, text in list(dict.fromkeys(msgs))[:8]:
                fs.append(finding("console:%s:%s" % (name, short(kind + text)), "bug", "high" if kind != "warning" else "low", "Console %s at %s" % (kind, name), text))
            if pg.evaluate("() => document.documentElement.scrollWidth > window.innerWidth + 1"):
                fs.append(finding("visual:overflow:" + name, "visual", "medium", "Page scrolls sideways at %dpx width" % w))
            boxes = {s: pg.evaluate(HUD_JS, s) for s in HUD}
            seen = [s for s in HUD if boxes[s]]
            for i, s1 in enumerate(seen):
                for s2 in seen[i + 1:]:
                    if rects_overlap(boxes[s1], boxes[s2]):
                        fs.append(finding("visual:hud:%s:%s:%s" % (name, s1, s2), "visual", "medium", "HUD controls %s and %s overlap at %dpx width" % (s1, s2, w)))
            if name == "desktop":
                info = pg.evaluate(INFO_JS)
                metrics["agents"] = info
                a1 = pg.evaluate(AGENTS_JS)
                if info is None or a1 is None:
                    fs.append(finding("agents:not-loaded", "bug", "high", "Agent layer not loaded (window.__crx missing)", "Check the console findings: patch anchors, crx-agents.json fetch, or file:// loading."))
                elif not info["count"]:
                    fs.append(finding("agents:empty", "bug", "high", "Agent layer loaded but has 0 figures"))
                else:
                    pg.wait_for_timeout(int(gap * 1000))
                    a2 = pg.evaluate(AGENTS_JS)
                    moved = sum(1 for x, y in zip(a1, a2) if abs(x[1] - y[1]) + abs(x[2] - y[2]) > 0.01)
                    metrics["agents"]["moved_in_%ss" % gap] = moved
                    if not moved:
                        fs.append(finding("agents:static", "bug", "high", "Agent figures are not moving", "count=%s stats=%s" % (info["count"], info["stats"])))
            ctx.close()
        b.close()
    return fs, metrics


def next_task_id(state):
    nums = [999]
    for d in ("tasks", "done"):
        for p in (pathlib.Path(state) / d).glob("T-*.json"):
            m = re.fullmatch(r"T-(\d{4,})", p.stem)
            if m:
                nums.append(int(m.group(1)))
    return "T-%04d" % (max(nums) + 1)


def enqueue(findings, state):
    state = pathlib.Path(state)
    (state / "tasks").mkdir(parents=True, exist_ok=True)
    seen_p = state / "qa-seen.txt"
    seen = set(seen_p.read_text().split()) if seen_p.exists() else set()
    made = []
    for f in findings:
        if f["kind"] != "visual" or f["id"] in seen:
            continue
        tid = next_task_id(state)
        title = ("Visual QA: " + f["title"] + (" (" + f["detail"] + ")" if f["detail"] else ""))[:200]
        (state / "tasks" / (tid + ".json")).write_text(json.dumps({"id": tid, "title": title, "kind": "visual", "priority": 3, "files": ["docs/index.html"], "finding": f["id"]}))
        seen.add(f["id"])
        made.append(tid)
    seen_p.write_text("\n".join(sorted(seen)))
    return made


def run(docs, out_dir, browser=True, wait=6.0, gap=3.0):
    findings, metrics, skipped = static_checks(docs), {}, []
    if browser:
        srv, port = serve(docs)
        try:
            bf, metrics = browser_checks("http://127.0.0.1:%d/index.html" % port, out_dir, wait, gap)
            findings += bf
        except ImportError:
            skipped.append("browser checks skipped: playwright is not installed")
        except Exception as e:
            skipped.append("browser checks failed to run: %s" % str(e)[:200])
        finally:
            srv.shutdown()
            srv.server_close()
    else:
        skipped.append("browser checks skipped by --no-browser")
    report = {"findings": findings, "metrics": metrics, "skipped": skipped,
              "counts": {"bug": sum(f["kind"] == "bug" for f in findings), "visual": sum(f["kind"] == "visual" for f in findings)}}
    out_dir = pathlib.Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "qa-report.json").write_text(json.dumps(report, indent=1))
    return report


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--docs", default="docs")
    ap.add_argument("--out", default=str(pathlib.Path.home() / ".codeximmortal-agent" / "qa"))
    ap.add_argument("--state", default=str(pathlib.Path.home() / ".codeximmortal-agent-visual"))
    ap.add_argument("--no-browser", action="store_true")
    ap.add_argument("--enqueue", action="store_true", help="queue visual findings for the visual designer role")
    ap.add_argument("--strict", action="store_true", help="exit 1 if any bug finding")
    ap.add_argument("--wait", type=float, default=6.0)
    a = ap.parse_args(argv)
    rep = run(a.docs, a.out, not a.no_browser, a.wait)
    if a.enqueue:
        rep["queued"] = enqueue(rep["findings"], a.state)
    print(json.dumps({"counts": rep["counts"], "skipped": rep["skipped"], "queued": rep.get("queued", []), "report": str(pathlib.Path(a.out) / "qa-report.json")}, indent=1))
    return 1 if a.strict and rep["counts"]["bug"] else 0


if __name__ == "__main__":
    sys.exit(main())
