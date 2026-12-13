/* tools/agents/graph/build-graph.js: generates docs/ecosystem-graph.json, the machine-readable ecosystem graph.
   Sources of truth: docs/graph-data.js (the city's nodes, districts, evidence levels, roles) and docs/ecosystem-repos.md
   (the repository snapshot: 18 repos, 9 public + 9 private, with business lines and evidence notes).
   If .codex-observations/repo-snapshot.json exists (the network gateway observer's output), it is embedded under
   "observations" and marked trust:"untrusted": live public data for display, never canon, never a simulation input.
   The generator is deterministic apart from generatedAt (inject a clock with build({now})). It writes a file for a
   human to review and commit; it never commits, pushes, or edits canon itself. Proposal-only, like every agent output.
   write() leaves an existing output file untouched (keeping its generatedAt) when the rebuilt graph is identical apart from
   generatedAt, so rebuilding without a real change produces no git diff.
   Matching: each repository is matched to the node with the same name; NODE_REPO_ALIASES maps special cases (the hub
   itself is the "Investor hub docs" node). A repository with no node keeps its reason in unmatchedReason instead of
   being silently dropped, so drift between the city map and the snapshot becomes visible in the diff and in tests.
   Usage: node tools/agents/graph/build-graph.js [--out path] [--observations dir|none]   (default: docs/ecosystem-graph.json, auto-detected observations)
   Tests: node --test tools/world_game/ecosystem-graph.test.js */
"use strict";
const fs = require("node:fs"), path = require("node:path");
const { isDeepStrictEqual } = require("node:util");
const schema = require("./schema.js");
const ROOT = path.resolve(__dirname, "..", "..", "..");
const NODE_REPO_ALIASES = { "wb-hub": "codeximmortal-investor-hub" };
const KNOWN_UNMATCHED = { "domionnexus": "Not part of the investor scope, per ecosystem-repos.md." };
function parseReposMd(md) {
  const out = [];
  let section = null;
  for (const line of md.split("\n")) {
    if (line.startsWith("## ")) section = line.slice(3).trim();
    if (!line.startsWith("|")) continue;
    if (section !== "Public repositories (inspectable)" && section !== "Private repositories (summary only)") continue;
    if (/^\|[\s:|-]+\|$/.test(line)) continue;
    const cells = line.split("|").slice(1, -1).map(c => c.trim());
    if (cells[0] === "Repo") continue;
    if (section === "Public repositories (inspectable)") {
      if (cells.length !== 4) throw new Error("REPOS_MD_PARSE: public table row has " + cells.length + " cells: " + line);
      out.push({ name: cells[0], business: cells[1], description: cells[2], visibility: "public", evidenceNote: cells[3] });
    } else {
      if (cells.length !== 3) throw new Error("REPOS_MD_PARSE: private table row has " + cells.length + " cells: " + line);
      out.push({ name: cells[0], business: cells[1], description: cells[2], visibility: "private", evidenceNote: null });
    }
  }
  return out;
}
function build(opts) {
  opts = opts || {};
  const root = opts.root || ROOT;
  const now = opts.now || (() => new Date().toISOString());
  const gd = require(path.join(root, "docs/graph-data.js"));
  const md = fs.readFileSync(path.join(root, "docs/ecosystem-repos.md"), "utf8");
  const repos = parseReposMd(md);
  const nodes = gd.NODES.map(n => {
    const o = { id: n.id, d: n.d, name: n.name, type: n.type, vis: n.vis, ev: n.ev, what: n.what, why: n.why, not: n.not };
    if (n.env) o.env = n.env;
    return o;
  });
  const byName = new Map(nodes.map(n => [n.name, n.id]));
  const aliasEntries = Object.entries(NODE_REPO_ALIASES);
  const repositories = repos.map(r => {
    let node = byName.get(r.name) || null;
    if (!node) { const hit = aliasEntries.find(([, repoName]) => repoName === r.name); if (hit) node = hit[0]; }
    const o = { name: r.name, visibility: r.visibility, businessLine: r.business, description: r.description, evidenceNote: r.evidenceNote, node: node };
    if (!node) o.unmatchedReason = KNOWN_UNMATCHED[r.name] || "No node with this name in graph-data.js; add a node or record why it is absent.";
    return o;
  });
  let observations = null;
  const obsDir = opts.observationsDir === undefined ? path.join(root, ".codex-observations") : opts.observationsDir;
  if (obsDir) {
    const p = path.join(obsDir, "repo-snapshot.json");
    if (fs.existsSync(p)) observations = { trust: "untrusted", repoSnapshot: JSON.parse(fs.readFileSync(p, "utf8")) };
  }
  const graph = {
    schema: schema.SCHEMA_NAME, version: 1, generatedAt: now(),
    sources: ["docs/graph-data.js", "docs/ecosystem-repos.md", ".codex-observations/repo-snapshot.json (optional, untrusted gateway observation)"],
    evidence: gd.EVIDENCE, districts: gd.DISTRICTS, nodes: nodes, roles: gd.ROLES, repositories: repositories, observations: observations
  };
  const v = schema.validate(graph);
  if (!v.ok) throw new Error("GRAPH_INVALID:\n" + v.errors.join("\n"));
  return graph;
}
function sameContent(a, b) {
  const strip = g => { const c = Object.assign({}, g); delete c.generatedAt; return c; };
  return isDeepStrictEqual(strip(a), strip(b));
}
function write(graph, outPath) {
  let existing = null;
  try { existing = JSON.parse(fs.readFileSync(outPath, "utf8")); } catch (e) { existing = null; }
  if (existing && sameContent(existing, graph)) return { written: false, generatedAt: existing.generatedAt };
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(graph, null, 2) + "\n");
  return { written: true, generatedAt: graph.generatedAt };
}
if (require.main === module) {
  const args = process.argv.slice(2);
  let out = path.join(ROOT, "docs/ecosystem-graph.json"), obs;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--out") out = path.resolve(args[++i]);
    else if (args[i] === "--observations") obs = args[++i] === "none" ? null : path.resolve(args[i + 1] || ".");
    else { console.error("usage: node tools/agents/graph/build-graph.js [--out path] [--observations dir|none]"); process.exit(2); }
  }
  const graph = build(obs === undefined ? {} : { observationsDir: obs });
  const res = write(graph, out);
  const matched = graph.repositories.filter(r => r.node).length;
  console.log((res.written ? "Ecosystem graph written to " : "Ecosystem graph unchanged (kept generatedAt " + res.generatedAt + ") at ") + out + ": " + graph.nodes.length + " nodes, " + graph.districts.length + " districts, " + graph.repositories.length + " repositories (" + matched + " matched to nodes), observations " + (graph.observations ? "included (untrusted)" : "none") + ".");
  console.log("Review the diff and commit it yourself; this tool never commits.");
}
module.exports = { build, write, parseReposMd, NODE_REPO_ALIASES, KNOWN_UNMATCHED };
