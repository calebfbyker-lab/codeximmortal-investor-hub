# Templates

All knowledge files start with this front matter. `status` is `draft` until a person approves it; agents never set `approved`.

```
---
id: RB-000            # RB runbook, PB playbook, SK skill
title: Short name
status: draft         # draft | approved | deprecated
tier: 0               # highest automation tier the steps need (0 to 3)
owner: Caleb Byker
source: where the lesson came from (PR, commit, session)
tested: how it was checked, or "not yet"
---
```

## Runbook sections
Purpose. When to use it. Steps (numbered, each with the check that proves it worked). If a check fails. Rollback.

## Playbook sections
Trigger. Decision table (condition, runbook to run, who approves). Stop conditions.

## Skill sections
What it does. Inputs and outputs. Test that proves it. Benchmark result (or "none yet"). Rollback to the previous version.

## Proposal (goes to the inbox, not here)
Subject. What changed in the simulation or the repo. Why it may be worth keeping. Reviewer decision (a person fills it in): approve, hold or reject.
