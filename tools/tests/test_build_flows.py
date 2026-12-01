import json, os, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import build_flows as B

IDS = {"wl-demo", "wl-master", "pr-a2a"}


def flow(**kw):
    f = {"id": "f1", "from": "wl-demo", "to": "wl-master", "label": "demo journal to master", "class": "designed", "source": {"doc": "docs/modules.md"}}
    f.update(kw)
    return {"ctp": "0.1", "flows": [f]}


class T(unittest.TestCase):
    def test_ok_designed(self):
        self.assertEqual(B.validate(flow(), IDS), [])

    def test_unknown_node(self):
        self.assertTrue(B.validate(flow(to="nope"), IDS))

    def test_banned_word(self):
        self.assertTrue(B.validate(flow(label="verified link"), IDS))

    def test_observed_needs_ledger_proof(self):
        self.assertTrue(B.validate(flow(**{"class": "observed"}), IDS))
        ok = flow(**{"class": "observed", "source": {"ledger": "city-chat.json", "seq": 3, "hash": "a" * 64}})
        self.assertEqual(B.validate(ok, IDS), [])

    def test_declared_needs_path_commit(self):
        ok = flow(**{"class": "declared", "source": {"path": "a.py", "commit": "29ed549"}})
        self.assertEqual(B.validate(ok, IDS), [])
        bad = flow(**{"class": "declared", "source": {"path": "a.py", "commit": "zz"}})
        self.assertTrue(B.validate(bad, IDS))

    def test_no_verified_class_and_extra_fields(self):
        self.assertTrue(B.validate(flow(**{"class": "verified"}), IDS))
        self.assertTrue(B.validate(flow(style="solid"), IDS))

    def test_duplicate_and_selfloop(self):
        d = flow()
        d["flows"].append(dict(d["flows"][0]))
        self.assertTrue(B.validate(d, IDS))
        self.assertTrue(B.validate(flow(to="wl-demo"), IDS))

    def test_style_comes_from_class(self):
        self.assertIn('"style": "dashed"', B.render(flow()))

    def test_cli_and_check(self):
        d = tempfile.mkdtemp()
        g = os.path.join(d, "g.js")
        with open(g, "w") as f:
            f.write('const NODES=[{id:"wl-demo", x:1},{id:"wl-master"}];')
        fj = os.path.join(d, "f.json")
        with open(fj, "w") as f:
            json.dump(flow(), f)
        o = os.path.join(d, "o.js")
        self.assertEqual(B.main(["--graph", g, "--flows", fj, "--out", o, "--check"]), 2)
        self.assertEqual(B.main(["--graph", g, "--flows", fj, "--out", o]), 0)
        self.assertEqual(B.main(["--graph", g, "--flows", fj, "--out", o, "--check"]), 0)


if __name__ == "__main__":
    unittest.main()
