---
id: RB-001
title: Verify a pushed file by git blob sha
status: draft
tier: 2
owner: Caleb Byker
source: brain.json one-digit transcription error, fixed in 773109a
tested: procedure used on 773109a; not automated yet
---

## Purpose
A file pushed by transcription can differ from its source by a single character. A blob sha comparison catches it.

## When to use it
Any large or generated file (weights, JSON, long scripts) written to the repository by a tool rather than by git itself.

## Steps
1. Get the source blob sha: `git rev-parse SOURCE_BRANCH:path/to/file`. Check: it prints 40 hex characters.
2. Get the pushed blob sha: `git rev-parse BRANCH:path/to/file`, or the sha the GitHub file view reports. Check: 40 hex characters.
3. Compare. Check: the two are identical.
4. For a file that only exists in memory, compute it first: sha1 of `blob <byte length>\0` followed by the bytes.

## If a check fails
Do not merge. Re-push from the source (merge or cherry-pick the branch, not retyping). If you must find the difference, compare the files with a diff tool.

## Rollback
Revert the commit that added the file.
