@echo off
rem Runs the network observer once (proposal only). Schedule with: schtasks /Create /SC HOURLY /MO 6 /TN CodexObserver /TR "C:\full\path\to\repo\tools\agents\net\observe.cmd"
cd /d "%~dp0\..\..\.."
set CODEX_NET=1
node tools\agents\net\observer.js >> .codex-observations\observer.log 2>&1
