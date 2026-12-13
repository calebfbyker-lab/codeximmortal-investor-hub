/* Tests for tools/run-logged.js: commands are logged with secrets redacted, exit codes pass through, and the chain stays valid. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const R = require("../run-logged.js"), L = require("../agents/net/ledger.js");
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "rl-"));
test("redact hides GitHub tokens, bearer tokens, key=value secrets and sk- keys", () => {
  const t = "ghp_" + "a".repeat(30);
  assert.equal(R.redact("clone https://" + t + "@github.com/x"), "clone https://[REDACTED]@github.com/x");
  assert.equal(R.redact("curl -H 'Authorization: Bearer abc.def-123'"), "curl -H 'Authorization: [REDACTED]'");
  assert.match(R.redact("TOKEN=abc123"), /TOKEN=\[REDACTED\]/); assert.match(R.redact("password: hunter2"), /password: \[REDACTED\]/);
  assert.equal(R.redact("sk-" + "z".repeat(24)), "[REDACTED]"); assert.equal(R.redact("git status"), "git status");
  assert.equal(R.redact("github_pat_" + "A".repeat(30)), "[REDACTED]");
});
test("redactArgs hides the value after a secret flag and secrets inside other args", () => {
  assert.deepEqual(R.redactArgs(["--token", "abc", "--name", "x", "api_key=zzz"]), ["--token", "[REDACTED]", "--name", "x", "api_key=[REDACTED]"]);
  assert.deepEqual(R.redactArgs(["-password", "p", "-q"]), ["-password", "[REDACTED]", "-q"]);
});
test("run passes the exit code through and appends a verified, redacted ledger entry", () => {
  const dir = tmp(), code = R.run([process.execPath, "-e", "process.exit(3)//token=s3cr3t", "--", "--token", "abc"], { dir, cwd: dir, stdio: "ignore" });
  assert.equal(code, 3);
  const ok = R.run([process.execPath, "-e", "0"], { dir, cwd: dir, stdio: "ignore" }); assert.equal(ok, 0);
  const l = L.open(dir), v = l.verify(); assert.equal(v.ok, true); assert.equal(v.count, 2);
  const e = l.read()[0].rec; assert.equal(e.type, "command"); assert.equal(e.exit, 3); assert.equal(e.cwd, dir); assert.equal(e.shell, false);
  assert.ok(!JSON.stringify(e).includes("s3cr3t")); assert.ok(!JSON.stringify(e).includes('"abc"')); assert.ok(e.args.includes("[REDACTED]"));
  assert.ok(typeof e.ms === "number" && e.ms >= 0);
});
test("a command that cannot start is logged with exit 1 and the error code", () => {
  const dir = tmp(), code = R.run(["definitely-not-a-command-xyz"], { dir, cwd: dir, stdio: "ignore" });
  assert.equal(code, 1); const e = L.open(dir).read()[0].rec; assert.equal(e.exit, 1); assert.equal(e.error, "ENOENT");
});
test("no command means a usage error, and nothing is logged", () => {
  const dir = tmp(); assert.throws(() => R.run([], { dir }), /usage/); assert.ok(!fs.existsSync(path.join(dir, "ledger.jsonl")));
});
