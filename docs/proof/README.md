# Proof bundle

No proof bundle has been published yet.

When `proof/prove.py` has been run, this folder will hold:

| File | Content |
|---|---|
| `message.json` | The signed message: algorithm, commit, whether the working tree was dirty, audit-chain head, entry count, test result |
| `signature.hex` | The ML-DSA signature over the exact bytes of `message.json` |
| `public_key.hex` | The public key |
| `chain.json` | Each journal entry's canonical body and hash, so a browser can re-check the chain |
| `test_output.txt` | Output of the demo tests on the signing machine |

See [proof/README.md](../../proof/README.md) for how to produce it, and the proof page (`../proof.html`) for the in-browser check.
