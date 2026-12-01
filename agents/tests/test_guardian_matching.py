import os, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import guardian as G

RULES = {"banned_phrases": ["guaranteed", "proven", "risk-free"],
         "secret_patterns": [r"ghp_[A-Za-z0-9]{20,}", r"AKIA[0-9A-Z]{16}"]}
FAKE_KEY = "AKIA" + "Z" * 16
FAKE_TOKEN = "ghp_" + "B" * 30


def repo_with(files):
    d = tempfile.mkdtemp()
    for rel, text in files.items():
        p = os.path.join(d, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "w", encoding="utf-8") as f:
            f.write(text)
    return d


def claims(text):
    return G.check_claims(repo_with({"docs/a.md": text}), RULES)[0]


def secrets(text):
    return G.check_secrets(repo_with({"ctp/t.py": text}), RULES)[0]


class ClaimsTests(unittest.TestCase):
    def test_disclaimers_and_substrings_pass(self):
        for t in ("Awards are not guaranteed.", "Not Guaranteed at all", "unproven demand",
                  "capability is unproven", "this cannot be guaranteed", "no guaranteed returns",
                  "never guaranteed"):
            self.assertEqual(claims(t), "pass", t)

    def test_real_claims_fail(self):
        for t in ("Returns are guaranteed.", "a proven product", "risk-free growth",
                  "casino guaranteed wins", "Guaranteed."):
            self.assertEqual(claims(t), "fail", t)

    def test_allow_marker_skips_line_only(self):
        self.assertEqual(claims("guaranteed <!-- guardian:allow -->"), "pass")
        self.assertEqual(claims("guaranteed <!-- guardian:allow -->\nreturns are guaranteed"), "fail")


class SecretsTests(unittest.TestCase):
    def test_known_fixture_ignored(self):
        self.assertEqual(secrets('for b in ("AKIAABCDEFGHIJKLMNOP", ""):'), "pass")

    def test_other_keys_still_fail(self):
        self.assertEqual(secrets(FAKE_KEY), "fail")
        self.assertEqual(secrets("t = '" + FAKE_TOKEN + "'"), "fail")
        self.assertEqual(secrets("AKIAABCDEFGHIJKLMNOP " + FAKE_KEY), "fail")


if __name__ == "__main__":
    unittest.main()
