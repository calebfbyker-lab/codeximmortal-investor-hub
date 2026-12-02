#!/usr/bin/env python3
# City QA: the analysis step of the improvement loop. Read-only. It serves docs/ on localhost, loads the
# city in headless Chromium at 1280px and 390px, and reports what it sees: console errors, HTTP errors with
# their URLs, missing files, whether the walking figures move, overflow, overlapping HUD buttons, text contrast
# and label overlap. It also computes one comparable score per run. It never edits the repo.
# Visual findings can be queued for the visual designer role (--enqueue --state DIR). Bugs are only
# reported, for a human, because the visual role may not edit code.
# Needs: pip install playwright && playwright install chromium (only for the browser step).
import argparse, functools, hashlib, http.server, json, pathlib, re, socketserver, sys, threading

LOCAL_REF = re.compile(r"""(?:src|href)=["']([^"':#?]+\.(?:js|css|json|md|html))["']""")
JSON_FILES = ("crx-agents.json", "city-events.json", "city-flows.json", "city-models.json")
VISUAL_FILES = ("visual/visual.css", "visual/visual.js")
HUD = ("#quality", "#home", "#lens")
VIEWPORTS = (("desktop", 1280, 800), ("mobile", 390, 844))
GL_NOISE = re.compile(r"GL Driver Message|GPU stall|SwiftShader", re.I)
SEV_COST = {"high": 10, "medium": 5, "low": 1}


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
FPS_JS = "(ms) => new Promise(res => { let f = 0; const t0 = performance.now(); function s() { f++; if (performance.now() - t0 < ms) requestAnimationFrame(s); else res(Math.round(f / ((performance.now() - t0) / 1000) * 10) / 10); } requestAnimationFrame(s); })"
METRICS_JS = r"""() => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(parseFloat); return {r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1}; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const over = (fg, bg) => ({r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1});
  const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { st.push(c); if (c.a >= 1) break; } } let base = {r: 255, g: 255, b: 255, a: 1}; for (let i = st.length - 1; i >= 0; i--) base = over(st[i], base); return base; };
  let n = 0, low = 0, min = 21;
  document.querySelectorAll('.tagline,.notice,.legend,.meta,h1,h2,h3,p,li button,footer,.m,button,a').forEach(el => {
    if (el.closest('#stage')) return;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || !(el.textContent || '').trim()) return;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') return;
    const fg = parse(cs.color); if (!fg) return;
    const bg = bgOf(el), f = over(fg, bg), a = lum(f), b = lum(bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    n++; if (ratio < 4.5) low++; if (ratio < min) min = ratio; });
  const rs = [...document.querySelectorAll('.lb')].filter(e => e.style.display !== 'none').map(e => e.getBoundingClientRect()).filter(r => r.width > 0).slice(0, 120);
  let ov = 0; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) ov++; }
  const nav = performance.getEntriesByType('navigation')[0];
  return {text_checked: n, low_contrast: low, min_contrast: n ? Math.round(min * 100) / 100 : null, labels: rs.length, label_overlaps: ov, load_ms: nav ? Math.round(nav.loadEventEnd) : null};
}"""


def browser_checks(url, out_dir, wait=6.0, gap=3.0, fps_ms=1500):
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
                if m.type in ("error", "warning") and not GL_NOISE.search(m.text) and not m.text.startswith("Failed to load resource"):
                    msgs.append((m.type, m.text))

            def on_response(r, msgs=msgs):
                if r.status >= 400:
                    msgs.append(("http", "%d %s" % (r.status, r.url)))

            pg.on("console", on_console)
            pg.on("response", on_response)
            pg.on("pageerror", lambda e, msgs=msgs: msgs.append(("pageerror", str(e))))
            pg.on("requestfailed", lambda r, msgs=msgs: msgs.append(("requestfailed", r.url)))
            pg.goto(url, wait_until="load")
            pg.wait_for_timeout(int(wait * 1000))
            pg.screenshot(path=str(out_dir / (name + ".png")))
            for kind, text in list(dict.fromkeys(msgs))[:8]:
                sev = "low" if kind == "warning" or (kind == "http" and text.endswith("/favicon.ico")) else "high"
                label = "HTTP error" if kind == "http" else "Console " + kind
                fid = ("http:%s:%s" if kind == "http" else "console:%s:%s") % (name, short(kind + text))
                fs.append(finding(fid, "bug", sev, "%s at %s" % (label, name), text))
            m = pg.evaluate(METRICS_JS)
            m["fps"] = pg.evaluate(FPS_JS, fps_ms)
            metrics[name] = m
            if m["low_contrast"]:
                fs.append(finding("visual:contrast:" + name, "visual", "medium", "%d text elements below 4.5:1 contrast at %dpx width" % (m["low_contrast"], w), "lowest ratio %s" % m["min_contrast"]))
            if m["label_overlaps"] > 8:
                fs.append(finding("visual:labels:" + name, "visual", "low", "%d building labels overlap at %dpx width" % (m["label_overlaps"], w)))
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
                    metrics["agents"]["moved"] = moved
                    if not moved:
                        fs.append(finding("agents:static", "bug", "high", "Agent figures are not moving", "count=%s stats=%s" % (info["count"], info["stats"])))
            ctx.close()
        b.close()
    return fs, metrics


def score(report):
    # Higher is better. Weights are judgment calls; compare runs on the same machine only.
    s = 100.0 - sum(SEV_COST.get(f["severity"], 1) for f in report["findings"])
    d = report.get("metrics", {}).get("desktop") or {}
    if d.get("min_contrast"):
        s += min(d["min_contrast"], 12) * 0.5
    s -= min(d.get("label_overlaps") or 0, 100) * 0.1
    s -= min(d.get("low_contrast") or 0, 40) * 0.25
    if d.get("fps"):
        s += min(d["fps"], 60) * 0.05
    if d.get("load_ms"):
        s -= min(d["load_ms"] / 1000.0, 6) * 0.5
    return round(s, 2)


def compare(old, new):
    o, n = score(old), score(new)
    old_high = {f["id"] for f in old["findings"] if f["severity"] == "high"}
    new_high = [f["id"] for f in new["findings"] if f["severity"] == "high" and f["id"] not in old_high]
    if new_high:
        return {"old": o, "new": n, "verdict": "revert", "reason": "new high-severity findings: " + ", ".join(new_high[:3])}
    if n > o:
        return {"old": o, "new": n, "verdict": "keep", "reason": "score rose by %.2f" % (n - o)}
    return {"old": o, "new": n, "verdict": "revert", "reason": "score did not rise (%.2f to %.2f)" % (o, n)}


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


def run(docs, out_dir, browser=True, wait=6.0, gap=3.0, fps_ms=1500):
    findings, metrics, skipped = static_checks(docs), {}, []
    if browser:
        srv, port = serve(docs)
        try:
            bf, metrics = browser_checks("http://127.0.0.1:%d/index.html" % port, out_dir, wait, gap, fps_ms)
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
    report["score"] = score(report)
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
    print(json.dumps({"score": rep["score"], "counts": rep["counts"], "skipped": rep["skipped"], "queued": rep.get("queued", []), "report": str(pathlib.Path(a.out) / "qa-report.json")}, indent=1))
    return 1 if a.strict and rep["counts"]["bug"] else 0


if __name__ == "__main__":
    sys.exit(main())
