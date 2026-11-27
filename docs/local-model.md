# Codex Local: offline-first model and coding agent

Repository: https://github.com/calebfbyker-lab/codex-local-llm (public, Apache-2.0 declared, research preview v0.0.1)

## Pitch
Private, offline-first AI for coding and automation: small models and agent tooling that run on hardware the customer controls, with no hosted model API and no per-token billing.

## What exists today (per the repo README)
- Pure-Python byte-level BPE tokenizer, unit-tested.
- Deterministic coding-task generator with hidden tests, unit-tested.
- Evaluation harness, capability broker (permission and path checks), and a local web UI, unit-tested on small fixtures.
- Governed agents (Protector, Maintainer, Builder, Trainer) that propose, and need human approval for side effects. Actions are written to a hash-chained journal.
- A tiny random-init transformer, training loop and generator. The torch paths have not been run by the maintainers' tooling.

## What does not exist yet
- **No model has been trained.** There are no released weights and no benchmark results.
- No performance claims are made, and none should be inferred.
- The LICENSE text file still needs to be added to the repo.

## Offer (services, not packaged products)
Custom engineering: private local assistants, evaluation harnesses, governed agent workflows, offline and air-gapped deployments, and repository security and hygiene automation.

## Milestones
1. Train the tokenizer on a rights-reviewed corpus.
2. Train a pilot model (roughly 100 to 300M parameters) and publish measured results.
3. Add trajectory fine-tuning and sandboxed tool execution.
4. Publish a model card and weights only after executed evaluation.

## Investor note
Value today is the governed engineering foundation. Model capability is unproven until the pilot results exist. Compute, data rights and hardware costs are not yet quantified.
