import copy, json, os, sys, unittest
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import charter_check as C


def load(n):
    with open(os.path.join(HERE, "..", n), encoding="utf-8") as f:
        return json.load(f)


class T(unittest.TestCase):
    def setUp(self):
        self.c, self.t = load("charter.json"), load("tools.json")

    def test_committed_files_pass(self):
        self.assertEqual(C.check(self.c, self.t), [])

    def bad(self, **kw):
        t = copy.deepcopy(self.t)
        t["tools"][1].update(kw)
        return C.check(self.c, t)

    def test_human_only_write_rejected(self):
        self.assertTrue(self.bad(writes=["docs/graph-data.js"]))
        self.assertTrue(self.bad(writes=["agents/runner.py"]))

    def test_writes_must_be_proposals(self):
        self.assertTrue(self.bad(writes=["docs/other.md"]))

    def test_forbidden_names_and_roles(self):
        self.assertTrue(self.bad(name="merge"))
        self.assertTrue(self.bad(roles=["human"]))
        self.assertTrue(self.bad(roles=["wizard"]))

    def test_status_cannot_claim_verified(self):
        self.assertTrue(self.bad(status="verified"))

    def test_read_only_cannot_write(self):
        self.assertTrue(self.bad(gate="read_only"))


if __name__ == "__main__":
    unittest.main()
