/* Tests for docs/ecosystem-graph.json and tools/agents/graph: the committed graph validates, is the deterministic
   rebuild of its sources, cross-checks the repository snapshot against the city nodes, and only ever treats gateway
   observations as untrusted display data. No network access. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const G = require("../agents/graph/build-graph.js"), schema = require("../agents/graph/schema.js");
const ROOT = path.resolve(__dirname, "../..");
const graphPath = path.join(ROOT, "docs/ecosystem-graph.json");
const committed = JSON.parse(fs.readFileSync(graphPath, "utf8"));
const gd = require(path.join(ROOT, "docs/graph-data.js"));
test("the committed graph validates against the schema", () => {
  const v = schema.validate(committed);
  assert.deepEqual(v.errors, []);
  assert.equal(v.ok, true);
});
test("the committed graph is the deterministic rebuild of its sources (drift is a test failure)", () => {
  const rebuilt = G.build({ observationsDir: null });
  delete rebuilt.generatedAt;
  const copy = JSON.parse(fs.readFileSync(graphPath, "utf8")); delete copy.generatedAt;
  assert.deepEqual(rebuilt, copy);
  assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(committed.generatedAt));
});
test("the graph mirrors graph-data.js exactly: nodes, districts, evidence and roles", () => {
  assert.equal(committed.nodes.length, gd.NODES.length);
  assert.equal(committed.districts.length, gd.DISTRICTS.length);
  assert.equal(committed.roles.length, gd.ROLES.length);
  assert.deepEqual(Object.keys(committed.evidence).sort(), Object.keys(gd.EVIDENCE).sort());
  gd.NODES.forEach((n, i) => {
    const g = committed.nodes[i];
    assert.equal(g.id, n.id); assert.equal(g.ev, n.ev); assert.equal(g.d, n.d);
    assert.equal(g.what, n.what); assert.equal(g.not, n.not);
    if (n.env) assert.equal(g.env, n.env); else assert.equal(g.env, undefined);
  });
});
test("ecosystem-repos.md parses to 18 unique repositories, 9 public and 9 private", () => {
  const md = fs.readFileSync(path.join(ROOT, "docs/ecosystem-repos.md"), "utf8");
  const repos = G.parseReposMd(md);
  assert.equal(repos.length, 18);
  assert.equal(repos.filter(r => r.visibility === "public").length, 9);
  assert.equal(repos.filter(r => r.visibility === "private").length, 9);
  assert.equal(new Set(repos.map(r => r.name)).size, 18);
  assert.ok(repos.every(r => r.business && r.description));
  assert.ok(repos.filter(r => r.visibility === "public").every(r => r.evidenceNote));
});
test("every repository matches a node or carries a reason; the hub maps to wb-hub; domionnexus is the only unmatched", () => {
  const byName = Object.fromEntries(committed.repositories.map(r => [r.name, r]));
  assert.equal(byName["codeximmortal-investor-hub"].node, "wb-hub");
  const unmatched = committed.repositories.filter(r => !r.node);
  assert.deepEqual(unmatched.map(r => r.name), ["domionnexus"]);
  assert.match(unmatched[0].unmatchedReason, /Not part of the investor scope/);
  assert.ok(committed.repositories.every(r => r.node || r.unmatchedReason));
});
test("every repo-type node is listed in repositories, so the city and the snapshot cannot drift", () => {
  const names = new Set(committed.repositories.map(r => r.name));
  committed.nodes.filter(n => n.type === "repo").forEach(n => assert.ok(names.has(n.name), n.name));
  committed.nodes.filter(n => n.type === "repo").forEach(n => {
    const r = committed.repositories.find(x => x.name === n.name);
    assert.equal(r.visibility, n.vis === "design" ? "public" : n.vis, n.name);
  });
});
test("a gateway observation merges in as untrusted; anything else is refused", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "graph-obs-"));
  const snap = { kind: "external-observation", op: "repoSnapshot", trust: "untrusted", source: "https://api.github.com/repos/calebfbyker-lab/codeximmortal-investor-hub", fetchedAt: "2026-12-13T15:00:00Z", repo: "calebfbyker-lab/codeximmortal-investor-hub", stars: 5, openIssues: 3, pushedAt: "2026-12-13T14:00:00Z" };
  fs.writeFileSync(path.join(dir, "repo-snapshot.json"), JSON.stringify(snap));
  const withObs = G.build({ observationsDir: dir });
  assert.equal(withObs.observations.trust, "untrusted");
  assert.equal(withObs.observations.repoSnapshot.stars, 5);
  const tampered = JSON.parse(JSON.stringify(snap)); tampered.trust = "trusted";
  fs.writeFileSync(path.join(dir, "repo-snapshot.json"), JSON.stringify(tampered));
  assert.throws(() => G.build({ observationsDir: dir }), /GRAPH_INVALID/);
  const wrongRepo = JSON.parse(JSON.stringify(snap)); wrongRepo.repo = "someone/else";
  fs.writeFileSync(path.join(dir, "repo-snapshot.json"), JSON.stringify(wrongRepo));
  assert.throws(() => G.build({ observationsDir: dir }), /GRAPH_INVALID/);
});
test("the validator rejects tampered graphs with named errors", () => {
  const clone = () => JSON.parse(fs.readFileSync(graphPath, "utf8"));
  const bad = (mutate) => { const g = clone(); mutate(g); const v = schema.validate(g); assert.equal(v.ok, false); return v.errors; };
  assert.ok(bad(g => { g.nodes[0].ev = "proven"; }).some(x => x.includes("ev")));
  assert.ok(bad(g => { g.nodes[1].id = g.nodes[0].id; }).some(x => x.includes("duplicate")));
  assert.ok(bad(g => { g.nodes[2].d = "nowhere"; }).some(x => x.includes("unknown district")));
  assert.ok(bad(g => { delete g.nodes[3].not; }).some(x => x.includes(".not")));
  assert.ok(bad(g => { g.repositories[0].node = "ghost"; }).some(x => x.includes("unknown node")));
  assert.ok(bad(g => { g.observations = { trust: "trusted", repoSnapshot: { repo: schema.REPO, fetchedAt: "2026-12-13T00:00:00Z", stars: 0, openIssues: 0, pushedAt: "2026-12-13T00:00:00Z" } }; }).some(x => x.includes("untrusted")));
  assert.ok(bad(g => { g.version = 2; }).some(x => x.includes("version")));
});
test("write() only writes where it is told, and the result validates", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "graph-out-"));
  const out = path.join(dir, "sub", "graph.json");
  const graph = G.build({ observationsDir: null, now: () => "2026-12-13T00:00:00Z" });
  G.write(graph, out);
  const round = JSON.parse(fs.readFileSync(out, "utf8"));
  assert.deepEqual(schema.validate(round).errors, []);
  assert.equal(round.generatedAt, "2026-12-13T00:00:00Z");
  const before = fs.readdirSync(path.join(ROOT, "docs")).length;
  assert.equal(fs.readdirSync(dir).length, 1);
  assert.ok(before > 0);
});
test("rebuilding without a real change leaves the file untouched; a real change rewrites it", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "graph-stable-"));
  const out = path.join(dir, "graph.json");
  const first = G.write(G.build({ observationsDir: null, now: () => "2026-12-13T00:00:00Z" }), out);
  assert.equal(first.written, true);
  const bytes = fs.readFileSync(out, "utf8");
  const second = G.write(G.build({ observationsDir: null, now: () => "2026-12-14T09:30:00Z" }), out);
  assert.equal(second.written, false);
  assert.equal(second.generatedAt, "2026-12-13T00:00:00Z");
  assert.equal(fs.readFileSync(out, "utf8"), bytes);
  const changed = G.build({ observationsDir: null, now: () => "2026-12-15T00:00:00Z" });
  changed.nodes[0].what = changed.nodes[0].what + " (edited)";
  const third = G.write(changed, out);
  assert.equal(third.written, true);
  assert.equal(JSON.parse(fs.readFileSync(out, "utf8")).generatedAt, "2026-12-15T00:00:00Z");
  fs.writeFileSync(out, "not json");
  assert.equal(G.write(G.build({ observationsDir: null, now: () => "2026-12-16T00:00:00Z" }), out).written, true);
});
