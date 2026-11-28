# Governed-agent demo

A small, runnable demonstration of how CodexImmortal agents behave. It uses **synthetic data only**, has no network access, no credentials, and no real side effects.

## What it shows
| Agent | Role in the demo |
|---|---|
| Sentinel | Scores synthetic events with transparent rules and flags insider-risk and supply-chain signals |
| Strategist | Correlates findings and proposes playbook actions (it only proposes) |
| Executor | Simulates outcomes; actions in restricted domains stay `PENDING_HUMAN` until a person approves them |
| Archivist | Records every step in a hash-chained journal that can be verified and shows tampering |

## Run it
Requires Python 3.10 or newer. No dependencies.

```bash
cd demo
PYTHONPATH=. python -m codeximmortal_demo.demo            # restricted action stays pending
PYTHONPATH=. python -m codeximmortal_demo.demo A1         # a human approves action A1
PYTHONPATH=. python -m unittest discover -s tests -v      # run the tests
```

See [sample_report.md](sample_report.md) for the output of the first command.

## Verified results
The eight unit tests pass in the author's environment. They cover: the audit chain verifies; editing an entry is detected; the baseline data produces no findings; planted anomalies are found; restricted actions are pending without approval and run only after approval; runs are deterministic.

## What this does not show
- It does not measure real detection accuracy. Detection is a handful of fixed rules on synthetic data.
- No trained model is involved.
- The journal's signature field is an HMAC with a demo key. It is a placeholder, not a post-quantum signature (ML-DSA), and proves nothing about identity.
- "Executed" means simulated. Nothing in this code can change a real system.
- It is not a substitute for independent security review.

## Next steps for the demo
1. Replace the placeholder signature with real ML-DSA signing and add tests (milestone M2).
2. Run the tests in continuous integration and publish the result (milestone M1).
3. Add a presenter agent that narrates a run and states evidence levels.
4. Add a second scenario, such as post-quantum exposure triage.
5. Record a short screen capture of a run for investors.
