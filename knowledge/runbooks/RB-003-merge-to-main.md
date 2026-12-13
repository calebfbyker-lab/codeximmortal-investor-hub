---
id: RB-003
title: Merge a branch to main through a pull request
status: draft
tier: 3
owner: Caleb Byker
source: PR 75 (game/steward) and the chore/ci-paths-and-copy PR
tested: procedure used for PR 75
---

## Purpose
Move reviewed work to main with a clear record.

## Steps
1. Confirm the branch contains only what you expect: list the changed files and read the diff. Check: no surprise files.
2. Check for conflicts: compare any file both sides changed by blob sha. Check: identical, or resolved by hand.
3. Open a pull request into main. State what it adds and what was checked.
4. Look at the check runs. If they fail within a few seconds, see RB-004 before trusting any result.
5. The owner approves the merge. Merge with a merge commit, naming the expected head sha.
6. Read the new head of main. Check: the merge commit is there and the files are as expected.

## If a check fails
Do not merge. Fix on the branch.

## Rollback
Revert the merge commit with `git revert -m 1 MERGE_SHA` in a new PR.
