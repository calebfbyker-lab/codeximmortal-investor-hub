# Agentic War Lab: defense

## What it is
A defense-oriented R&D environment for governed, auditable AI agents. It is organized as five sovereign layers:

| Layer | Purpose | Registry maturity |
|---|---|---|
| PQC Spine | ML-KEM (FIPS 203), ML-DSA (FIPS 204), SLH-DSA signing and key lifecycle | REFERENCE / SPEC |
| Shard Vault | Shamir secret sharing across IPFS / Arweave / Filecoin with Merkle tamper detection | REFERENCE / SPEC |
| MN-NET mesh | SENTINEL, STRATEGIST, ARCHIVIST, EXECUTOR agents running OODA loops under a 4-node BFT quorum design | REFERENCE / SPEC |
| NFT Vault | ERC-721 attestations on Base L2 with ZK-proof design | SPEC (no contract address confirmed) |
| Playbooks | Lockdown, restore, trust-purge, federation sync | SPEC |

## Problems it targets
- **Harvest-now-decrypt-later exposure**: PQC migration planning and exposure triage (CI-001, CI-014).
- **Unauditable AI decisions**: every decision is designed to be hashed, signed and anchored.
- **Insider and supply-chain risk**: insider trust graph (CI-045), supply-chain SBOM analysis (CI-024), model-poisoning defense (CI-028).
- **Legacy hardware visibility**: a read-only hardware abstraction design for protocols such as MIL-STD-1553B, ARINC 429 and CAN bus. It is passive monitoring only, with no write path to certified hardware.

## Human gates
The design requires commander or human approval before any action touching weapons, navigation, crypto keys, fire control, comms crypto, or autonomous UAS. These are never automated by design.

## Agent memory and interoperability
CI-058 (CoALA-style memory mesh: working, semantic, episodic, procedural, skill memory) and CI-059 (A2A gateway) are blueprints, with reference code delivered for some pieces.

## Evidence status (read this)
- Most of the 50+ registered modules are written specifications. A handful are REFERENCE packages (for example CI-038, CI-040, CI-041, CI-045, CI-051, CI-053).
- The founding spec reports figures such as a Shield Score of 125.1, 95,200 vault shards, 1,912 neural peers, 91,200+ attested NFTs, and a 100% fix rate on 30 live defects. **These are self-reported and have not been independently verified.** They are internal measures, not commercial or operational evidence.
- CI-039 uses a simulated HMAC fallback in place of real ML-DSA-65. CI-045 and CI-051 use placeholder signatures.
- No DoD, NSA or other government endorsement, certification, contract or customer is claimed.
- Standards named in the design (MOSA, SOSA, FACE, CNSA 2.0, FIPS 203/204) are design targets, not compliance certifications.
