"""Hash-chained audit journal.

Each entry commits to the previous entry's hash, so editing or deleting an
earlier entry breaks verification. The HMAC "signature" uses a demo key and is a
PLACEHOLDER for a real post-quantum signature (ML-DSA); it proves nothing about
identity in this demo.
"""
import hashlib
import hmac
import json

GENESIS = "0" * 64


def _digest(body):
    return hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest()


class Journal:
    def __init__(self, key=b"demo-placeholder-key"):
        self.entries = []
        self._key = key

    def append(self, agent, kind, payload):
        prev = self.entries[-1]["hash"] if self.entries else GENESIS
        body = {
            "seq": len(self.entries),
            "tick": f"T+{len(self.entries):04d}",
            "agent": agent,
            "kind": kind,
            "payload": payload,
            "prev": prev,
        }
        h = _digest(body)
        sig = hmac.new(self._key, h.encode(), hashlib.sha256).hexdigest()
        entry = {**body, "hash": h, "placeholder_sig": sig}
        self.entries.append(entry)
        return entry

    def verify(self):
        """Return (ok, first_bad_index or None)."""
        prev = GENESIS
        for i, e in enumerate(self.entries):
            body = {k: e[k] for k in ("seq", "tick", "agent", "kind", "payload", "prev")}
            if e["prev"] != prev or e["seq"] != i or _digest(body) != e["hash"]:
                return False, i
            expected = hmac.new(self._key, e["hash"].encode(), hashlib.sha256).hexdigest()
            if not hmac.compare_digest(expected, e["placeholder_sig"]):
                return False, i
            prev = e["hash"]
        return True, None
