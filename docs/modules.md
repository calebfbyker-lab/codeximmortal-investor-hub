# Module registry and maturity

Updated 2026-11-30 from a file-level review of the private `codeximmortal-warlab` repository (module code listing) and the public `codeximmortalmaster` README. Counts may change.

**How to read this page.** Maturity uses the evidence ladder from the README: specified, built, tested, deployed, revenue-generating. "Built" means the code file exists. It does not mean the code has been run, tested, reviewed or certified. File counts and sizes are not proof of quality. A public CI run, independent review and signature tests are still pending (see milestones M1 to M3 in the README).

## Summary of what exists

| Item | Count | Notes |
|---|---|---|
| Python module files in the War Lab modules folder | 38 | CI-001 to CI-021, CI-023, CI-026, CI-027, CI-028e to CI-032e, CI-054 to CI-056, CI-059, CI-060, CI-062 to CI-064, CI-070 |
| Substantive modules (1 KB or larger) | 34 | About 747 KB of source in total. Line count not yet measured. |
| Stubs (under 250 bytes) | 4 | CI-029e, CI-030e, CI-031e, CI-032e |
| Test files in the modules folder | 3 | CI-060, CI-062, CI-070. Not yet run in public CI. |
| Per-module README or blueprint documents | about 30 | Design documentation alongside the code |

Other private repositories (revenue operations, commerce experiments, kernel substrate, simulation app) have not yet been counted.

## By area

| Area | Examples | Maturity |
|---|---|---|
| PQC Spine | CI-001 PQC-ARCH, CI-006 KEY-ROTATION | BUILT (code exists, untested). The ML-DSA signer using liboqs is in the public `codeximmortalmaster` repo with tests and CI evidence pending. |
| Shard Vault | CI-002 SHARD-VAULT, CI-007 STORAGE-POLICY, CI-008 CUSTODY-CHAIN | BUILT (code exists, untested). Recovery drills not evidenced. |
| MN-NET mesh | CI-003 MN-NET-CORE, CI-017 LANGRAPH-WARLAB, CI-018 FEDERATED-MESH | BUILT (code exists, untested). CI-003 states in its own header that it implements a minority-vote fault-tolerance model checked against single-agent faults. It is not a PBFT-style protocol (no view changes or partition handling). |
| NFT Vault | CI-004 NFT-MINT, CI-005 ZK-PROOF | BUILT (code exists, untested). No contract address or verifier evidence. |
| Playbooks | CI-011 LOCKDOWN-LATTICE, CI-012 TRUST-PURGE, CI-013 SOVEREIGN-RESTORE | BUILT (code exists, untested) |
| Threat operations | CI-009 THREAT-BOARD, CI-010 RED-TEAM, CI-014 HNDL-TRIAGE, CI-019 OSINT-FUSION, CI-020 KILL-CHAIN-MAP | BUILT (code exists, untested) |
| AI pipeline and data | CI-015 AI-PIPELINE, CI-016 OLLAMA-DEPLOY, CI-021 SOVEREIGN-DB, CI-023 FULL-STACK-ARCH | BUILT (code exists, untested) |
| Domain security | CI-026 ICS-SCADA-SEC, CI-027 SPACE-SEC | BUILT (code exists, untested). Human gate required before any promotion. |
| Commercial and simulation | CI-054 NEGOTIATE, CI-055/056 profit and TCO simulators, CI-059 A2A-GATEWAY, CI-064 REVENUE-CLOSE-PIPELINE | BUILT. Unit tests for CI-054, CI-056 and CI-059 are reported in the build checklist, but their test files were not found in the modules folder. |
| Swarm and economy | CI-060 AGENT-ECONOMY-LEDGER, CI-062 HYDRA-SWARM, CI-063 GENETIC-INTELLIGENCE-SWARM | BUILT. CI-060 and CI-062 have test files (not yet run in public CI). |
| Defense sandbox | CI-070 DEFENSE-SANDBOX | BUILT, with a test file. Synthetic data and simulation only. |
| Guard stubs | CI-029e, CI-030e, CI-031e, CI-032e | SPEC (stubs under 250 bytes) |
| Specified only | CI-058 COALA-MEMORY-MESH (blueprint document) | SPEC |
| Not found in this repository | CI-022, CI-024, CI-025, CI-028 (base), CI-033 to CI-053, CI-057, CI-061, CI-065 and above | No code seen in the War Lab modules folder. May exist elsewhere or be planned. |
| Planned | CI-044, CI-046 to CI-050 | Planned, unbuilt |
| Aux modules | AX-01 to AX-05 | SPEC, except AX-03 REFERENCE |

## Limits

- BUILT does not mean production-ready, tested, reviewed or certified.
- No module has been run in a public CI pipeline yet. Tests are run locally, if at all.
- Several modules use placeholder signatures or simulated execution. Check each module's header for its own stated limits.
- Defense-relevant modules use synthetic data only and remain human-gated.
- Module numbering has known overlaps (for example two CI-026 files). The registry ledger (AX-03) is the authority.

## Next steps

1. Publish a CI run that imports every module and runs the existing tests.
2. Count lines, functions and test coverage per module and replace file sizes with those figures.
3. Reconcile this page with `claims.csv` and the build checklist.
