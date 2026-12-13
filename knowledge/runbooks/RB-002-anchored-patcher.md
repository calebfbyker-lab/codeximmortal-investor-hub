---
id: RB-002
title: Write and run an anchored patcher
status: draft
tier: 1
owner: Caleb Byker
source: patch_panel_persist.js, patch_game_steward.js, patch_page_ci_copy.js
tested: each patcher has tests in tools/world_game
---

## Purpose
Change a large file with exact edits instead of rewriting it, so nothing else moves.

## Steps
1. List each edit as: an id, the exact text to find (`from`), the replacement (`to`), and a marker that is present only after the edit.
2. For every edit: if the marker is already in the file, skip it; otherwise count the matches of `from`. Check: exactly one.
3. If any edit fails its count, stop and write nothing (all or nothing).
4. Apply the edits in memory, then check each patched JavaScript file still parses.
5. Write the files. Run the patcher a second time. Check: it says already patched and changes nothing.
6. Run the test suite.

## If a check fails
The anchors have moved. Read the current file, update the patcher, and repeat. Never loosen a count to "at least one".

## Rollback
`git checkout -- path` for each patched file.
