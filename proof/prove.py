"""Sign a governed-agent demo run with ML-DSA and write a verifiable proof bundle.

Run on a machine you control (for example a homelab box):

    python proof/prove.py ~/.codeximmortal/proof_secret_key.bin

The secret key file must live OUTSIDE the repository. On the first run, when neither
the key file nor docs/proof/public_key.hex exists, a new ML-DSA-65 key pair is made.

What the signature covers: the demo's audit-chain head, entry count, git commit,
whether the demo tests passed on this machine, and the algorithm name. It does not
show that the detection logic is correct.
"""
import json
import os
import pathlib
import subprocess
import sys

import oqs

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "demo"))
from codeximmortal_demo.demo import run  # noqa: E402

ALG = "ML-DSA-65"
OUT = ROOT / "docs" / "proof"
BODY_KEYS = ("seq", "tick", "agent", "kind", "payload", "prev")


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def load_or_create_keys(keyfile, pubfile):
    if keyfile.exists() and pubfile.exists():
        return keyfile.read_bytes(), bytes.fromhex(pubfile.read_text().strip())
    if keyfile.exists() != pubfile.exists():
        sys.exit("Key mismatch: only one of the secret key file and public_key.hex exists. Stop and check.")
    keyfile.parent.mkdir(parents=True, exist_ok=True)
    with oqs.Signature(ALG) as s:
        pub = s.generate_keypair()
        sk = s.export_secret_key()
    fd = os.open(keyfile, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "wb") as f:
        f.write(sk)
    pubfile.write_text(pub.hex())
    print("New key pair created. Back up the secret key file now:", keyfile)
    return sk, pub


def main():
    if len(sys.argv) != 2:
        sys.exit("usage: python proof/prove.py <secret-key-file outside the repo>")
    keyfile = pathlib.Path(sys.argv[1]).expanduser()
    OUT.mkdir(parents=True, exist_ok=True)
    sk, pub = load_or_create_keys(keyfile, OUT / "public_key.hex")

    t = subprocess.run(
        [sys.executable, "-m", "unittest", "discover", "-s", "tests", "-v"],
        cwd=ROOT / "demo", env={**os.environ, "PYTHONPATH": "."},
        capture_output=True, text=True,
    )
    result = run()
    entries = result["journal"].entries
    chain = [
        {"body": json.dumps({k: e[k] for k in BODY_KEYS}, sort_keys=True), "hash": e["hash"]}
        for e in entries
    ]
    msg = json.dumps({
        "alg": ALG,
        "chain_ok": bool(result["chain_ok"]),
        "commit": git("rev-parse", "HEAD"),
        "dirty": bool(git("status", "--porcelain")),
        "entries": len(entries),
        "head": entries[-1]["hash"],
        "tests_passed": t.returncode == 0,
    }, sort_keys=True).encode()

    with oqs.Signature(ALG, sk) as s:
        sig = s.sign(msg)
    with oqs.Signature(ALG) as v:
        if not v.verify(msg, sig, pub):
            sys.exit("Self-check failed: the signature did not verify. Nothing written.")

    (OUT / "message.json").write_bytes(msg)
    (OUT / "signature.hex").write_text(sig.hex())
    (OUT / "chain.json").write_text(json.dumps(chain, indent=1))
    (OUT / "test_output.txt").write_text(t.stdout + t.stderr)
    print("Bundle written to", OUT)
    print("tests_passed:", t.returncode == 0, "| entries:", len(entries))


if __name__ == "__main__":
    main()
