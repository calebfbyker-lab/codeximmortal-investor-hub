# Local agent runner (v0.1)

Status: **untried end to end.** The pieces here passed 27 unit tests in the author's sandbox. Nothing here has pushed a branch, opened a PR, called a model, or run under systemd. The `gh` push and PR path is untested.

`runner.py run` takes one queued task, makes a git worktree on branch `agent/<task-id>`, runs your backend command inside a bubblewrap sandbox, then checks the result. A passing result is committed locally. With `--live` it is pushed and a **draft** PR is opened with `gh`. Without `--live` (the default) nothing leaves your machine and the branch is deleted.

Checks: no protected paths, size caps, secret patterns, local denylist, `claims_lint.py`, and any `ctp/tests` or `agents/tests`.

## Hard limits

- Never merges, never pushes to main, never signs, publishes, spends or sends mail.
- Protected files (`rules.json`, `claims_lint.py`, `sandbox.sh`, `runner.py`, CTP schemas and validator) are hash-checked against `PROTECTED.sha256` before every run. Only a human regenerates it.
- Caps on open agent PRs, runs per hour, files and lines per change, and backend time (see `rules.json`).
- Kill switch: create `~/.codeximmortal-agent/STOP`.
- No backend is configured by default, so a fresh install does nothing.
- The sandbox needs `bwrap`; it blocks network and hides your home directory unless `sandbox_net` is set.

## Setup (human steps)

```
pip install jsonschema
python agents/runner.py update-protected --repo .      # review, then commit the manifest yourself
mkdir -p ~/.codeximmortal-agent
# config.json: {"backend_cmd": ["python3", "/path/to/your_agent.py"], "model": "<name or [unknown]>"}
python agents/runner.py scan --repo .                  # queue tasks from lint findings
python agents/runner.py run --repo .                   # dry run
```

The backend gets `TASK_FILE` (path to the task JSON) and edits files in its working directory. Terms that must never be public go, one per line, in `~/.codeximmortal-agent/denylist.txt`.

Systemd: copy `agents/systemd/*` to `~/.config/systemd/user/`, then `systemctl --user enable --now codeximmortal-agent.timer`. The unit is dry-run only; add `--live` yourself when you trust it.

`skills.py promote` scores a candidate prompt and the current one on `bench/tasks.json` and promotes only if strictly better; `rollback` restores the previous version. Scores are pass rates on six internal text checks, not a measure of model quality.

## Known gaps

- A backend that edits test files can make tests pass, so a human reviews every PR.
- The claims linter checks form (levels, artifacts, labels), not truth.
- The local ledger in the state dir is unsigned and is not committed automatically.
