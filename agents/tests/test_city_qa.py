import json, pathlib, sys, tempfile, unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import city_qa as qa


def site(files):
    d = pathlib.Path(tempfile.mkdtemp())
    for name, text in files.items():
        p = d / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)
    return d


def ids(fs):
    return {f["id"] for f in fs}


class Static(unittest.TestCase):
    def test_clean_site_has_no_findings(self):
        d = site({"index.html": '<link href="visual/visual.css"><script src="a.js"></script><script src="visual/visual.js"></script>',
                  "a.js": "", "visual/visual.css": "", "visual/visual.js": "", "crx-agents.json": "{}"})
        self.assertEqual(qa.static_checks(d), [])

    def test_missing_unwired_and_bad_json(self):
        d = site({"index.html": '<script src="gone.js"></script>', "crx-agents.json": "{bad"})
        got = ids(qa.static_checks(d))
        self.assertIn("static:missing:gone.js", got)
        self.assertIn("static:unwired:visual/visual.css", got)
        self.assertIn("static:json:crx-agents.json", got)

    def test_no_index(self):
        self.assertEqual(ids(qa.static_checks(site({"x.txt": "1"}))), {"static:no-index"})


class Helpers(unittest.TestCase):
    def test_overlap(self):
        a = {"x": 0, "y": 0, "width": 10, "height": 10}
        self.assertTrue(qa.rects_overlap(a, {"x": 5, "y": 5, "width": 10, "height": 10}))
        self.assertFalse(qa.rects_overlap(a, {"x": 10, "y": 0, "width": 5, "height": 5}))

    def test_enqueue_only_visual_dedupes_and_avoids_id_clash(self):
        st = pathlib.Path(tempfile.mkdtemp())
        (st / "tasks").mkdir()
        (st / "tasks" / "T-0105.json").write_text("{}")
        fs = [qa.finding("v1", "visual", "medium", "HUD overlap", "x"), qa.finding("b1", "bug", "high", "console")]
        first = qa.enqueue(fs, st)
        self.assertEqual(first, ["T-1000"])
        self.assertEqual(qa.enqueue(fs, st), [])
        t = json.loads((st / "tasks" / "T-1000.json").read_text())
        self.assertEqual(t["kind"], "visual")
        self.assertTrue(t["title"].startswith("Visual QA:"))

    def test_run_without_browser_reports_skip(self):
        d = site({"index.html": "<p>x</p>"})
        out = pathlib.Path(tempfile.mkdtemp())
        rep = qa.run(d, out, browser=False)
        self.assertTrue(rep["skipped"])
        self.assertTrue((out / "qa-report.json").is_file())


def browser_ok():
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            p.chromium.launch().close()
        return True
    except Exception:
        return False


@unittest.skipUnless(browser_ok(), "playwright chromium not available")
class Browser(unittest.TestCase):
    HUD = '<button id="quality" style="position:absolute;left:10px;top:10px;width:90px">q</button><button id="home" style="position:absolute;left:%s;top:10px;width:90px">h</button>'
    MOVING = "<script>window.__crx={agents:function(){return [['A',performance.now()/1000,0,'walk',0]]},count:function(){return 1},stats:function(){return {handoffs:0}},verts:function(){return 5}}</script>"
    STILL = "<script>window.__crx={agents:function(){return [['A',1,1,'idle',0]]},count:function(){return 1},stats:function(){return {handoffs:0}},verts:function(){return 5}}</script>"

    def go(self, body):
        d = site({"index.html": "<!doctype html><meta name=viewport content='width=device-width'><body>" + body})
        srv, port = qa.serve(d)
        try:
            return qa.browser_checks("http://127.0.0.1:%d/index.html" % port, tempfile.mkdtemp(), wait=0.3, gap=0.5)
        finally:
            srv.shutdown()
            srv.server_close()

    def test_healthy_page_has_no_findings(self):
        fs, m = self.go(self.HUD % "120px" + self.MOVING)
        self.assertEqual(fs, [])
        self.assertEqual(m["agents"]["moved_in_0.5s"], 1)

    def test_static_figures_flagged(self):
        fs, _ = self.go(self.HUD % "120px" + self.STILL)
        self.assertIn("agents:static", ids(fs))

    def test_missing_agent_layer_flagged(self):
        fs, _ = self.go(self.HUD % "120px")
        self.assertIn("agents:not-loaded", ids(fs))

    def test_hud_overlap_and_overflow_and_console_error(self):
        fs, _ = self.go(self.HUD % "50px" + '<div style="width:900px">wide</div><script>console.error("boom")</script>' + self.MOVING)
        got = ids(fs)
        self.assertIn("visual:hud:desktop:#quality:#home", got)
        self.assertIn("visual:overflow:mobile", got)
        self.assertTrue(any(i.startswith("console:desktop:") for i in got))


if __name__ == "__main__":
    unittest.main()
