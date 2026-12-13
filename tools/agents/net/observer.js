/* tools/agents/net/observer.js: a local, proposal-only agent. Run it by hand or from Windows Task Scheduler.
   It asks the gateway for two read-only public observations (repository snapshot, recent commits), appends everything to the hash-chained ledger, merges commit history across runs (so the forecaster gets more data over time),
   scores the forecaster against baselines, and writes ONE proposal file for a human to read. It never edits the repository, never writes canon, and never executes anything it downloaded.
   Needs CODEX_NET=1 (or run({enabled:true})). Refuses to run if the ledger chain is broken, or if the shared hourly network cap is used up.
   Output (all inside .codex-observations/, which is git-ignored): ledger.jsonl, repo-snapshot.json, proposal-net.json.
   Usage (cmd):  set CODEX_NET=1 && node tools/agents/net/observer.js      (PowerShell):  $env:CODEX_NET="1"; node tools/agents/net/observer.js
   Tests: node --test tools/world_game/net-observer.test.js */
"use strict";
const fs = require("node:fs"), path = require("node:path");
const Gateway = require("../../../docs/world/net/gateway.js");
const Ledger = require("./ledger.js");
const Predict = require("./predict.js");
const HOURLY_CAP = 30;
async function run(opts) {
  opts = opts || {};
  if (opts.enabled !== true) throw new Error("NETWORK_NOT_ENABLED: set CODEX_NET=1");
  const dir = opts.dir || path.resolve(__dirname, "../../../.codex-observations");
  const now = opts.now || Date.now;
  const L = Ledger.open(dir, { now: () => new Date(now()).toISOString() });
  const v = L.verify();
  if (!v.ok) throw new Error("LEDGER_BROKEN at line " + v.badAt + ": " + v.reason);
  const hourAgo = now() - 3600000;
  const used = L.read().filter(e => e.rec.type === "network" && e.rec.phase === "start" && e.rec.at >= hourAgo).length;
  if (used + 2 > HOURLY_CAP) throw new Error("HOURLY_NETWORK_CAP: " + used + " of " + HOURLY_CAP + " used in the last hour");
  const gw = Gateway.create({ enabled: true, fetch: opts.fetch, now: now, perMinute: 10, perHour: HOURLY_CAP,
    audit: e => { L.append(Object.assign({ type: "network" }, e)); } });
  const snap = await gw.repoSnapshot();
  L.append({ type: "observation", op: "repoSnapshot", data: snap });
  const recent = await gw.recentCommits();
  L.append({ type: "observation", op: "recentCommits", data: { fetchedAt: recent.fetchedAt, count: recent.commits.length, commits: recent.commits } });
  const seen = new Map();
  L.read().filter(e => e.rec.type === "observation" && e.rec.op === "recentCommits").forEach(e => e.rec.data.commits.forEach(c => seen.set(c.sha, c.at)));
  const history = Array.from(seen.values()).sort();
  const forecast = Predict.forecast(history);
  fs.writeFileSync(path.join(dir, "repo-snapshot.json"), JSON.stringify(snap, null, 2) + "\n");
  const proposal = { kind: "proposal", status: "needs-human-review", canonWritten: false, createdAt: new Date(now()).toISOString(),
    summary: snap.repo + ": " + snap.stars + " stars, " + snap.openIssues + " open issues, last push " + snap.pushedAt + ". Commit-gap forecaster verdict: " + forecast.verdict + " (" + forecast.reason + ").",
    observation: { source: snap.source, trust: snap.trust, fetchedAt: snap.fetchedAt },
    forecaster: forecast, ledgerHead: L.head(), ledgerEntries: L.verify().count };
  fs.writeFileSync(path.join(dir, "proposal-net.json"), JSON.stringify(proposal, null, 2) + "\n");
  return proposal;
}
if (require.main === module) {
  run({ enabled: process.env.CODEX_NET === "1" }).then(p => {
    console.log(p.summary);
    console.log("Wrote .codex-observations/proposal-net.json (needs human review; canon unchanged).");
  }).catch(e => { console.error(e.message); process.exitCode = 1; });
}
module.exports = { run, HOURLY_CAP };
