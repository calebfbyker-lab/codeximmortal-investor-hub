# Network gateway, action ledger and the commit-gap forecaster

Status: written and tested in Node (35 new tests in five files in tools/world_game: gateway, net-ledger, net-predict, net-observer, net-runlogged, plus one page-wiring guard test). Nothing has been run against the real GitHub API or in a browser yet.
Invariants kept: simulation state stays separate from canon; nothing here writes canon; fetched data is untrusted and read-only; agents only write proposals for a human to read.

## What it is
| Piece | File | Purpose |
|---|---|---|
| Gateway | docs/world/net/gateway.js | The only code that may use the network. Two fixed read-only operations on this repository's public GitHub metadata: repoSnapshot, recentCommits. Browser and Node. |
| Ledger | tools/agents/net/ledger.js | Append-only, hash-chained JSONL (.codex-observations/ledger.jsonl, git-ignored). Tamper-evident. |
| Forecaster | tools/agents/net/predict.js | Forecasts the gap to the next commit, scored every time against two baselines. |
| Observer agent | tools/agents/net/observer.js | Proposal-only. Fetches both observations, appends to the ledger, merges commit history across runs, writes .codex-observations/proposal-net.json. |
| Command logger | tools/run-logged.js | Runs a command and records it in the same ledger, with secrets redacted. |
| Page wiring | docs/index.html | Loads the gateway only with ?game=on; it is enabled only with ?game=on&net=on and exposes window.CodexNet (log() shows every attempt). |

## Why it is shaped this way
- No operation takes a URL, method, header, token or body. A caller cannot aim the gateway anywhere else.
- Redirects are refused, credentials are omitted, the timeout covers reading the body, the size cap is enforced while streaming, and the content type and schema are checked. Only numbers, dates, short hashes and the repo name are returned; commit messages and descriptions are never returned, so they cannot carry instructions.
- One request at a time, 10 attempts a minute and 30 an hour per gateway, and the observer also counts the last hour of the ledger so separate runs share one cap (GitHub allows 60 unauthenticated requests an hour per address).
- If the audit sink fails, the request is not made.
- Limits you should know: it is an application-level gateway, not a sandbox. Code that can run arbitrary Node or shell can bypass it, so for anything sensitive enforce egress at the process or network level. The destination host is fixed but the connection IP is not pinned; that is why no operation accepts a host. The ledger is tamper-evident, not tamper-proof: someone who can write the file can rewrite all of it, so copy the head hash elsewhere if that matters. One writer at a time.

## Run it
cmd:         set CODEX_NET=1 && node tools\agents\net\observer.js
PowerShell:  $env:CODEX_NET = "1"; node tools\agents\net\observer.js; Remove-Item Env:CODEX_NET
Browser:     open the page with ?game=on&net=on, then in the console:  await CodexNet.recentCommits()   and   CodexNet.log()
Every few hours (Task Scheduler): schtasks /Create /SC HOURLY /MO 6 /TN CodexObserver /TR "C:\full\path\to\repo\tools\agents\net\observe.cmd"
Results are in .codex-observations\proposal-net.json. Read it; nothing acts on it.

## The forecaster, honestly
It predicts the hours until the next commit with an exponentially weighted average whose weight is chosen from the past only (tests prove no leakage). It is scored on a rolling one-step-ahead basis against "same as the last gap" and "running mean". Fixed verdict rules, set before seeing any real results:
- UNKNOWN: fewer than 30 evaluated points.
- USEFUL: at least 30 points, at least 5% lower error than the better baseline, and a win on at least 55% of points.
- NOT_BETTER_THAN_BASELINE: otherwise.
Commit gaps are bursty, so NOT_BETTER_THAN_BASELINE is a normal answer. The forecast is informational and must not drive an action unless the verdict is USEFUL. History grows with each observer run because commits are merged across runs by short hash.
Test series are synthetic: a series with level shifts and noise where the model should win, and a random walk where it should not. The first real verdict is the real test.

## Logging every action on this machine
Three layers, from least to most system-wide. Redaction is best effort; do not type secrets on a command line.
1. Wrapper (any shell, repo root): node tools\run-logged.js git status. Logs command, redacted arguments, folder, git HEAD, exit code and duration to the hash-chained ledger. Add a PowerShell alias in $PROFILE:  function cx { node C:\full\path\to\repo\tools\run-logged.js @args }
2. PowerShell transcripts: add to $PROFILE:  Start-Transcript -Path "$HOME\Documents\CodexLogs\ps-$(Get-Date -Format yyyyMMdd).txt" -Append | Out-Null   (Microsoft: Start-Transcript records all or part of a session; adding it to the profile records the whole session.)
   Script block logging (event 4104, Microsoft-Windows-PowerShell/Operational): set EnableScriptBlockLogging = 1 under HKLM\SOFTWARE\Policies\Microsoft\Windows\PowerShell\ScriptBlockLogging for Windows PowerShell 5.1, or under ...\PowerShellCore\ScriptBlockLogging for PowerShell 7. Needs an elevated prompt.
3. Command Prompt and everything else: Windows process creation auditing with command lines (event 4688), elevated prompt required:
   auditpol /set /subcategory:"Process Creation" /success:enable /failure:enable
   reg add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System\Audit" /v ProcessCreationIncludeCmdLine_Enabled /t REG_DWORD /d 1 /f
   Command lines then appear in plain text in the Security log, readable by anyone who can read it.
Layers 2 and 3 are standard Windows settings and have not been tested on this machine.

## Next
- Feed proposal-net.json into the existing proposal review flow once it is on this branch.
- Add operations only as named, fixed, read-only functions with their own schema and tests. Any operation that takes a caller-supplied host needs connection-time IP checks and redirect re-validation first.
- Show CodexNet.repoSnapshot() in the HUD as "public data, not agent activity", outside the simulation state so the seeded digest never changes.
