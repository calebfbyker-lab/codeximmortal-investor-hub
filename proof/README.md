# Proof bundle: how to produce it

This folder holds the script that signs a run of the governed-agent demo with ML-DSA. It does not need GitHub Actions. Run it on a machine you control.

**Status: untested.** The script and the proof page were written without being run against liboqs. No proof bundle has been published. Nothing here is evidence until a run is published and re-checked.

## Steps
1. Install liboqs and the Python bindings (`oqs-python`). Check that your build offers the final FIPS 204 ML-DSA names: `python -c "import oqs; print(oqs.get_enabled_sig_mechanisms())"`. Older builds expose pre-standard Dilithium and will not match the browser verifier.
2. From the repository root: `python proof/prove.py ~/.codeximmortal/proof_secret_key.bin`.
3. The first run creates a key pair. The secret key stays in that file, outside the repo, with mode 600. Back it up. The public key is written to `docs/proof/public_key.hex`.
4. The script runs the 8 demo tests on your machine, signs the result, checks its own signature, and writes the bundle to `docs/proof/`.
5. Commit `docs/proof/` and publish the public key fingerprint somewhere independent (README, site).
6. Open `docs/proof.html` on the Pages site. It re-checks the hash chain in your browser and tries to verify the signature.

## Running it on a timer (homelab)
A systemd timer or cron job can run `git pull && python proof/prove.py <keyfile>` and push `docs/proof/` to a branch using a deploy key limited to that branch. Keep the secret key off any always-on runner if you can, or use a hardware key.

## What the bundle shows
- The demo's audit chain was intact on that run, and the head hash was signed by the holder of the published key.
- The demo tests passed on the machine that ran the script (self-reported, not re-run by the page).

## What it does not show
- That the detection logic is accurate. The demo uses fixed rules and no measured accuracy.
- Independent review. Another person re-running the script is stronger evidence (milestone M3).
- That the key belongs to any particular person, unless the fingerprint is published in places you control.
