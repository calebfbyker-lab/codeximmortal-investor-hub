---
id: RB-004
title: CI fails within seconds
status: draft
tier: 0
owner: Caleb Byker
source: PRs #59, #60, #72, #75
tested: observed on those PRs; cause not confirmed here
---

## Purpose
Tell a real test failure from a run that never started.

## Steps
1. Open the failed check. Note how long it ran. Check: a real test run takes longer than a few seconds.
2. Read the job log. Check: whether any test output exists.
3. If there is no test output and the run ended in 1 to 3 seconds, treat it as a startup failure. Earlier PRs reported an account-level billing or settings problem; confirm the cause in the repository's Actions settings.
4. Run the tests locally: `node --test "tools/world_game/*.test.js"` (Node 21 or later for the quoted glob).
5. Write in the PR that CI did not run the tests and the local result is the evidence.

## If a check fails
If the log shows test output and a failing test, it is a real failure: fix it.

## Rollback
Not applicable.
