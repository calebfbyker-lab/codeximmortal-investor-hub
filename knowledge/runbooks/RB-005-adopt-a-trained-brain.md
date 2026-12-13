---
id: RB-005
title: Adopt a trained Lots brain
status: draft
tier: 3
owner: Caleb Byker
source: brain.json run2 adoption (blob f607e0c), commit 773109a
tested: results recorded at adoption; not re-run here
---

## Purpose
Decide whether a trained brain replaces the utility AI in the Lots sim, without fooling ourselves.

## Steps
1. Train and evaluate on held-out seeds. Record the held-out score of the brain and of the utility AI, the number of seeds the brain wins, and the number of rule violations.
2. Adopt only if the held-out score is higher, it wins on the agreed share of seeds, and there are zero violations.
3. Put `brain.json` on a branch by git, not by retyping, then verify its blob sha against the source branch (RB-001).
4. Open the page with `?world=on&game=on&brain=on` and check the console line reports the weight count and both scores.
5. Compare again on fresh seeds and longer games before relying on it. A brain that only wins on its own seeds is not proven.

## If a check fails
The loader fails closed to the utility AI. Remove `brain=on` from the address to run without it.

## Rollback
Revert the commit that changed `brain.json`.
