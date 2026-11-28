# CodexImmortal governed-agent demo report

All data is synthetic. No real systems, users, or credentials are involved.

Events analyzed: 28
Findings: 4

## Findings

| Event | Actor | Category | Score | Reasons |
|---|---|---|---|---|
| E900 | user_c | insider | 0.35 | off-hours login |
| E901 | user_c | insider | 0.45 | bulk download |
| E902 | user_c | insider | 0.4 | privileged role granted |
| E903 | build_bot | supply_chain | 0.7 | dependency hash mismatch |

## Proposed actions and outcomes

| Action | Playbook | Target | Domain | Human required | Outcome |
|---|---|---|---|---|---|
| A0 | quarantine-package | build_bot | BUILD | False | SIMULATED_EXECUTED |
| A1 | trust-purge | user_c | CRYPTO_KEY | True | PENDING_HUMAN |

## Audit chain

Entries: 10
Chain verifies: True
Tamper test (one score edited in a copy) detected: True at entry 1

## What this demo shows and does not show

- Shows: agent roles, rule-based detection, human gate on restricted domains, tamper-evident journal.
- Does not show: real threat detection accuracy, a trained model, post-quantum signatures (the signature field is an HMAC placeholder), or any real-world execution.
- Executor outcomes are simulated; no side effects exist in this code.
