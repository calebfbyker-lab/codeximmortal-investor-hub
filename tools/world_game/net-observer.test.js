/* Tests for tools/agents/net/observer.js: proposal-only, ledger-backed, capped. A fake transport is injected; nothing touches the network. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const O = require("../agents/net/observer.js"), L = require("../agents/net/ledger.js");
const REPO = "calebfbyker-lab/codeximmortal-investor-hub";
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "obs-"));
const J = d => new Response(JSON.stringify(d), { headers: { "content-type": "application/json" } });
const sha = n => n.toString(16).padEnd(40, "b");
function transport(offset) {
  return async url => {
    if (url.endsWith("/commits?per_page=60")) return J(Array.from({ length: 12 }, (_, i) => ({ sha: sha(offset + i), commit: { message: "m", committer: { date: new Date(Date.UTC(2026, 11, 1) + (offset + i) * 5 * 3600000).toISOString() } } })));
    return J({ full_name: REPO, stargazers_count: 4, open_issues_count: 1, pushed_at: "2026-12-12T12:00:00Z" });
  };
}
const NOW = Date.UTC(2026, 11, 12, 12, 0, 0);
test("it refuses to run unless the network is explicitly enabled", async () => {
  await assert.rejects(O.run({ dir: tmp(), fetch: transport(0), now: () => NOW }), /NETWORK_NOT_ENABLED/);
});
test("one run writes a proposal that needs human review, a snapshot and a verified ledger, and never claims canon was written", async () => {
  const dir = tmp(), p = await O.run({ enabled: true, dir, fetch: transport(0), now: () => NOW });
  assert.equal(p.kind, "proposal"); assert.equal(p.status, "needs-human-review"); assert.equal(p.canonWritten, false);
  assert.equal(p.forecaster.verdict, "UNKNOWN"); assert.match(p.summary, /4 stars, 1 open issues/);
  const files = fs.readdirSync(dir).sort(); assert.deepEqual(files, [".gitignore", "ledger.jsonl", "proposal-net.json", "repo-snapshot.json"]);
  const v = L.open(dir).verify(); assert.equal(v.ok, true); assert.equal(p.ledgerHead, v.head);
  const types = L.open(dir).read().map(e => e.rec.type); assert.equal(types.filter(t => t === "network").length, 4); assert.equal(types.filter(t => t === "observation").length, 2);
});
test("history accumulates across runs, so the forecaster can eventually leave UNKNOWN", async () => {
  const dir = tmp();
  const a = await O.run({ enabled: true, dir, fetch: transport(0), now: () => NOW });
  const b = await O.run({ enabled: true, dir, fetch: transport(8), now: () => NOW + 3600001 });
  assert.equal(a.forecaster.events, 12); assert.equal(b.forecaster.events, 20);
  assert.ok(b.forecaster.nextGapHours > 0);
});
test("a broken ledger stops the run", async () => {
  const dir = tmp(); await O.run({ enabled: true, dir, fetch: transport(0), now: () => NOW });
  const file = path.join(dir, "ledger.jsonl"); fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace('"stars":4', '"stars":9'));
  await assert.rejects(O.run({ enabled: true, dir, fetch: transport(0), now: () => NOW + 1 }), /LEDGER_BROKEN/);
});
test("the shared hourly cap across runs is enforced from the ledger", async () => {
  const dir = tmp(), l = L.open(dir, { now: () => new Date(NOW).toISOString() });
  for (let i = 0; i < O.HOURLY_CAP - 1; i++) l.append({ type: "network", phase: "start", at: NOW - 1000 });
  await assert.rejects(O.run({ enabled: true, dir, fetch: transport(0), now: () => NOW }), /HOURLY_NETWORK_CAP/);
  const old = tmp(), l2 = L.open(old, { now: () => new Date(NOW).toISOString() });
  for (let i = 0; i < O.HOURLY_CAP; i++) l2.append({ type: "network", phase: "start", at: NOW - 3700000 });
  await O.run({ enabled: true, dir: old, fetch: transport(0), now: () => NOW });
});
test("a network failure leaves the ledger valid and writes no proposal", async () => {
  const dir = tmp();
  await assert.rejects(O.run({ enabled: true, dir, fetch: async () => new Response("", { status: 500 }), now: () => NOW }), /HTTP_500/);
  assert.equal(L.open(dir).verify().ok, true); assert.ok(!fs.existsSync(path.join(dir, "proposal-net.json")));
  assert.equal(L.open(dir).read().at(-1).rec.outcome, "error");
});
