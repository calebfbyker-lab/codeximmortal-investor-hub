import json, pathlib, sys, tempfile, unittest
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import registry_gaps as rg


def make(rows, note="CRX-003 to CRX-004 are not included yet."):
    d = pathlib.Path(tempfile.mkdtemp())
    (d / "crx-agents.json").write_text(json.dumps({"note": note, "agents": rows}))
    return d


class T(unittest.TestCase):
    def test_finds_missing_ids_and_matches_note(self):
        r = rg.report(make([["CRX-001", "A", 0, "L0"], ["CRX-002", "B", 0, ""], ["CRX-005", "C", 1, "L1"]]), 1, 5)
        self.assertEqual(r["missing_ids"], ["CRX-003", "CRX-004"])
        self.assertEqual(r["problems"], [])
        self.assertEqual(r["no_authority_text"], ["CRX-002"])

    def test_note_that_disagrees_is_a_problem(self):
        r = rg.report(make([["CRX-001", "A", 0, "L0"], ["CRX-002", "B", 0, "L0"], ["CRX-003", "C", 0, "L0"]]), 1, 5)
        self.assertTrue(r["problems"])

    def test_duplicate_names_are_listed_not_failed(self):
        r = rg.report(make([["CRX-001", "Same", 0, "L0"], ["CRX-002", "Same", 0, "L0"], ["CRX-005", "X", 0, "L0"]]), 1, 5)
        self.assertEqual(r["duplicate_names"], {"Same": ["CRX-001", "CRX-002"]})

    def test_missing_registry_is_reported(self):
        self.assertTrue(rg.report(tempfile.mkdtemp())["problems"])

    def test_profiles_missing_is_stated(self):
        r = rg.report(make([["CRX-001", "A", 0, "L0"]]), 1, 1)
        self.assertIn("missing", r["profiles"])


if __name__ == "__main__":
    unittest.main()
