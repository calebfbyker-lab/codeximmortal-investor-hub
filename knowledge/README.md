# Knowledge base

Where the CodexImmortal agents (and people) look things up before improving the city, the game or the repo. It is a reading layer, not a control layer.

## The rule that does not change

- Simulation state stays separate from canon. Nothing in this folder is canon, and nothing here is written into canon automatically.
- Agents read this folder. They may **propose** additions (a lesson, a runbook edit, a skill), as plain text for a human to review. They do not write runbooks, playbooks or skills themselves, and they cannot change the generator, the tests or the evaluator.
- Anything worth keeping is exported as a proposal for human review (the proposals inbox is a separate step, `docs/world/proposals/`).
- Codex cash is a simulation score, not money. Registry figures are illustrations, not running agents.

## Layout

| Path | What it holds | Who writes it |
|---|---|---|
| `knowledge/generated/manifest.json` | Every file with git blob sha, size, kind, area | `tools/knowledge/build.js` only |
| `knowledge/generated/graph.json` | Master graph: files as nodes; tests, patches, loads and references as edges | `tools/knowledge/build.js` only |
| `knowledge/generated/predict-eval.json` | Held-out test of the co-change model against a baseline | the loop or `predict.js eval --write` |
| `knowledge/generated/predict-params.json` | The predictor's two settings (alpha, beta) and the last decision | the loop only |
| `knowledge/local/` | Local, git-ignored: loop log and lesson proposals for review | the loop |
| `knowledge/runbooks/` | Step by step procedures with checks (`RB-NNN-name.md`) | A person approves each one |
| `knowledge/playbooks/` | Decision logic that chains runbooks (`PB-NNN-name.md`) | A person approves each one |
| `knowledge/skills/` | Reusable capabilities with a test and a rollback (`SK-NNN-name.md`) | Agent proposes, tests gate it, a person approves |
| `knowledge/TEMPLATES.md` | Front matter and sections for each kind | A person |

## Memory classes (CI-058 CoALA mapping)

Semantic memory is the manifest and graph. Procedural memory is runbooks and playbooks. Skill memory is `skills/`. Episodic memory is lessons and proposals (the inbox, not this folder). Working memory is whatever an agent holds during a task and is never stored here.

## Approval tiers for agents

| Tier | Allowed |
|---|---|
| 0 | Read this folder, run the generator or the predictor, write reports and proposals |
| 1 | Write to its own data, with audit and one-step rollback |
| 2 | Open a branch or PR, edit a runbook or playbook (queued for the owner) |
| 3 | Merge, deploy, payments, deletion: the owner approves each one |

Agents cannot promote themselves between tiers.

## Commands (from the repo root)

```
node tools/knowledge/build.js              # write manifest.json and graph.json
node tools/knowledge/build.js --check      # exit 1 if they are stale
node tools/knowledge/build.js --git        # blob shas from the git index (use on Windows)
node tools/knowledge/predict.js eval --write
node tools/knowledge/predict.js suggest docs/world/game/kernel.js
```

The blob sha in the manifest is what you compare against a branch. On Windows with autocrlf the disk bytes differ from the repository, so use `--git` there.

## What the generator cannot see

It sees file names written in text. Scripts a page builds from a list of names at run time are not seen. A bare file name that exists more than once is skipped rather than guessed. The graph says what mentions what, not what works.

## The predictor

It learns which files tend to change together from git history. It is used only if a held-out evaluation shows it beats "the most often changed files" by a margin; otherwise `suggest` returns that baseline and says so. With too few test commits the result is UNKNOWN. A suggestion is not a decision.

## Local automation (no human in the loop for these)

```
node tools/knowledge/loop.js               # one pass
node tools/knowledge/loop.js --every 10    # repeat every 10 minutes
node tools/knowledge/preflight.js          # the brief for the files git says are changed
```

One pass regenerates the manifest and graph, re-tunes the predictor's settings on a validation window, adopts them only if they also pass a final held-out gate (otherwise rolls back), writes the score agents read, and drops a lesson proposal into `knowledge/local/proposals/` when something changed. Agents run `preflight.js` before editing: it lists the files that usually change together, the tests that cover them, and how far to trust the prediction.

What stays with a person: committing and pushing what the loop produced, merging, promoting a proposal into a runbook, playbook or skill, and any canon change. The loop never commits, never edits `runbooks/`, `playbooks/` or `skills/`, and cannot lower the evaluation gates (the predictor clamps them to at least 30 usable test commits and a 0.02 margin over the baseline).
