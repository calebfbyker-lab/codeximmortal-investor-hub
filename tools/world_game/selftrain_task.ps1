<# tools/world_game/selftrain_task.ps1: nightly self-training for the Lots brain.
   WHAT IT DOES: runs tools/world_game/selftrain.js (train -> gate -> auto-adopt/rollback) and appends the full output to docs/world/lots/reports/selftrain-nightly.log.
   The loop itself never touches the network; only -Publish (optional) commits and pushes the resulting brain.json / lineage / log to git.
   INSTALL (one-time, from an ordinary PowerShell window, no admin needed for a current-user task):
     powershell -ExecutionPolicy Bypass -File tools/world_game/selftrain_task.ps1 -Install
   That registers a daily 3:00 AM Task Scheduler job named "CodexImmortal SelfTrain" pointing at this script. Change time/rounds with:
     powershell -ExecutionPolicy Bypass -File tools/world_game/selftrain_task.ps1 -Install -At 04:30 -Rounds 2 -Workers 4
   RUN ONCE MANUALLY (same as the scheduled job will do):
     powershell -ExecutionPolicy Bypass -File tools/world_game/selftrain_task.ps1 -Rounds 2 -Workers 4
   UNINSTALL:  schtasks /Delete /TN "CodexImmortal SelfTrain" /F
   Simulation only. #>
param([switch]$Install,[switch]$Publish,[int]$Rounds=2,[int]$Workers=4,[string]$At="03:00")
$root=Split-Path (Split-Path (Split-Path $PSCommandPath))
if($Install){
  $me=$PSCommandPath
  schtasks.exe /Create /F /SC DAILY /ST $At /TN "CodexImmortal SelfTrain" /TR "powershell.exe -ExecutionPolicy Bypass -File `$"$me`$" -Rounds $Rounds -Workers $Workers"
  if($LASTEXITCODE -eq 0){Write-Host "installed: daily $At run of $Rounds round(s), $Workers worker(s). Log: docs/world/lots/reports/selftrain-nightly.log"}
  exit $LASTEXITCODE
}
Set-Location $root
$logDir=Join-Path $root "docs/world/lots/reports"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log=Join-Path $logDir "selftrain-nightly.log"
"=== selftrain nightly $(Get-Date -Format o) rounds=$Rounds workers=$Workers ===" | Add-Content $log
node tools/world_game/selftrain.js --rounds $Rounds --workers $Workers 2>&1 | Add-Content $log
if($Publish){
  git add docs/world/lots/brain.json docs/world/lots/brain.lineage.json docs/world/lots/reports/selftrain-nightly.log 2>$null
  git commit -m "nightly selftrain (automatic)" 2>$null
  git push 2>$null
  "publish attempted $(Get-Date -Format o)" | Add-Content $log
}
