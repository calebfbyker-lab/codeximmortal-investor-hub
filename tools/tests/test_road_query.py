import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import road_query as R

FL = {"ctp": "0.1", "flows": [
    {"id": "a", "from": "n1", "to": "n2", "label": "x", "class": "designed", "source": {"doc": "d.md"}},
    {"id": "b", "from": "n3", "to": "n1", "label": "y", "class": "declared", "source": {"path": "p.py", "commit": "abc1234"}}]}


class T(unittest.TestCase):
    def test_brief_counts_and_directions(self):
        b = R.brief(FL, "n1")
        self.assertEqual((b["count"], b["designed_only"], b["has_observed"]), (2, 1, False))
        self.assertEqual({(r["id"], r["direction"]) for r in b["roads"]}, {("a", "out"), ("b", "in")})

    def test_no_roads(self):
        b = R.brief(FL, "n9")
        self.assertEqual((b["count"], b["roads"]), (0, []))

    def test_no_score_or_verified_fields(self):
        b = R.brief(FL, "n1")
        for k in ("score", "rank", "priority", "verified"):
            self.assertNotIn(k, b)
        self.assertIn("No road means verified", b["caveat"])


if __name__ == "__main__":
    unittest.main()
