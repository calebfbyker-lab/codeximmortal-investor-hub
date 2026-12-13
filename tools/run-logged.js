/* tools/run-logged.js: run a command and append what happened to the hash-chained ledger (.codex-observations/ledger.jsonl, git-ignored).
   Usage (cmd or PowerShell, from the repo root):   node tools/run-logged.js git status        node tools/run-logged.js node --test "tools/world_game/*.test.js"
   Logged per command: time, command, arguments (secrets redacted), working folder, git HEAD, exit code, duration. Output is not captured, so it still prints as normal.
   Redaction covers GitHub tokens, "Bearer x", key=value pairs named token, password, secret, api key and authorization, sk- keys, and the value after flags such as --token. Redaction is best effort: do not type secrets on a command line.
   Commands run WITHOUT a shell by default (safer; .cmd shims such as npm need --shell as the first argument). This only logs commands started through it; for everything typed in PowerShell, also turn on transcription (see design/NET-GATEWAY.md).
   Tests: node --test tools/world_game/net-runlogged.test.js */
"use strict";
const path = require("node:path"), cp = require("node:child_process");
const Ledger = require("./agents/net/ledger.js");
const PATTERNS = [
  [/\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,})\b/g, "[REDACTED]"],
  [/(Bearer\s+)[A-Za-z0-9._~+\/=-]+/gi, "$1[REDACTED]"],
  [/((?:password|passwd|token|secret|api[_-]?key|authorization)\s*[=:]\s*)(?:Bearer\s+)?[^\s'"]+/gi, "$1[REDACTED]"]
];
function redact(s) { let out = String(s); PATTERNS.forEach(p => { out = out.replace(p[0], p[1]); }); return out; }
function redactArgs(args) {
  let hide = false;
  return args.map(a => {
    if (hide) { hide = false; return "[REDACTED]"; }
    if (/^--?(token|password|passwd|secret|api-?key)$/i.test(a)) hide = true;
    return redact(a);
  });
}
function run(argv, opts) {
  opts = opts || {};
  if (!argv.length) throw new Error("usage: node tools/run-logged.js <command> [args...]");
  const dir = opts.dir || path.resolve(__dirname, "../.codex-observations");
  const L = Ledger.open(dir);
  const cwd = opts.cwd || process.cwd();
  let head = null;
  try { const g = cp.spawnSync("git", ["rev-parse", "--short", "HEAD"], { cwd: cwd, encoding: "utf8" }); if (g.status === 0) head = g.stdout.trim(); } catch (e) { /* not a git folder */ }
  const t0 = Date.now();
  const r = cp.spawnSync(argv[0], argv.slice(1), { cwd: cwd, stdio: opts.stdio || "inherit", shell: !!opts.shell });
  const exit = r.status === null ? 1 : r.status;
  L.append({ type: "command", cmd: redact(argv[0]), args: redactArgs(argv.slice(1)), cwd: cwd, git: head, exit: exit,
    signal: r.signal || null, error: r.error ? r.error.code || "ERROR" : null, ms: Date.now() - t0, shell: !!opts.shell });
  return exit;
}
if (require.main === module) {
  let args = process.argv.slice(2), shell = false;
  if (args[0] === "--shell") { shell = true; args = args.slice(1); }
  try { process.exitCode = run(args, { shell: shell }); } catch (e) { console.error(e.message); process.exitCode = 2; }
}
module.exports = { run, redact, redactArgs };
