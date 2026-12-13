/* tools/agents/graph/schema.js: validates docs/ecosystem-graph.json (schema "codeximmortal-ecosystem-graph", version 1).
   Pure logic: no I/O. validate(graph) returns {ok, errors[]} with one error string per problem, each naming its path.
   Rules: fixed schema name and version; generatedAt is ISO 8601; evidence has exactly the five levels with non-empty text;
   districts have unique ids and hex colors; nodes have unique ids, a known district, type in repo/module/product/site/demo,
   visibility in public/private/design, a known evidence level, and non-empty what/why/not text (the honest-label rule:
   every building must say what it is, why a reviewer cares, and what is NOT yet true); roles have unique ids and colors;
   repositories have unique names, a visibility, and a node that exists (or null with a reason); every repo-type node must
   be listed in repositories (so the city and the snapshot cannot drift apart); observations, when present, are the
   untrusted gateway repo snapshot of this repository only (trust must stay "untrusted"; it is display data, never canon).
   Tests: node --test tools/world_game/ecosystem-graph.test.js */
"use strict";
const SCHEMA_NAME = "codeximmortal-ecosystem-graph";
const REPO = "calebfbyker-lab/codeximmortal-investor-hub";
const EVIDENCE_KEYS = ["packaged", "simulation", "specified", "tested", "unverified"];
const TYPES = ["repo", "module", "product", "site", "demo"];
const VIS = ["public", "private", "design"];
const isStr = v => typeof v === "string" && v.length > 0;
const isIso = v => typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v) && isFinite(Date.parse(v));
const isCount = v => Number.isSafeInteger(v) && v >= 0;
function validate(g) {
  const e = [];
  const err = (p, m) => e.push(p + ": " + m);
  if (!g || typeof g !== "object") return { ok: false, errors: ["graph: not an object"] };
  if (g.schema !== SCHEMA_NAME) err("schema", "expected " + SCHEMA_NAME);
  if (g.version !== 1) err("version", "expected 1");
  if (!isIso(g.generatedAt)) err("generatedAt", "not an ISO 8601 UTC string");
  if (!Array.isArray(g.sources) || !g.sources.every(isStr) || !g.sources.length) err("sources", "must be a non-empty list of strings");
  if (!g.evidence || typeof g.evidence !== "object") err("evidence", "missing");
  else {
    const keys = Object.keys(g.evidence).sort();
    if (JSON.stringify(keys) !== JSON.stringify(EVIDENCE_KEYS)) err("evidence", "keys must be exactly " + EVIDENCE_KEYS.join(", "));
    else EVIDENCE_KEYS.forEach(k => { if (!isStr(g.evidence[k])) err("evidence." + k, "must be non-empty text"); });
  }
  if (!Array.isArray(g.districts) || !g.districts.length) err("districts", "must be a non-empty list");
  const dIds = new Set();
  if (Array.isArray(g.districts)) g.districts.forEach((d, i) => {
    if (!d || !isStr(d.id) || !isStr(d.name) || !/^#[0-9a-f]{6}$/i.test(d.color || "")) err("districts[" + i + "]", "needs id, name and a #rrggbb color");
    else if (dIds.has(d.id)) err("districts[" + i + "].id", "duplicate " + d.id);
    else dIds.add(d.id);
  });
  const nIds = new Set();
  if (!Array.isArray(g.nodes) || !g.nodes.length) err("nodes", "must be a non-empty list");
  if (Array.isArray(g.nodes)) g.nodes.forEach((n, i) => {
    const p = "nodes[" + i + "]";
    if (!n || typeof n !== "object") return err(p, "not an object");
    if (!isStr(n.id)) return err(p + ".id", "missing");
    if (nIds.has(n.id)) err(p + ".id", "duplicate " + n.id); else nIds.add(n.id);
    if (!dIds.has(n.d)) err(p + ".d", "unknown district " + JSON.stringify(n.d));
    if (!TYPES.includes(n.type)) err(p + ".type", "must be one of " + TYPES.join("/"));
    if (!VIS.includes(n.vis)) err(p + ".vis", "must be one of " + VIS.join("/"));
    if (!EVIDENCE_KEYS.includes(n.ev)) err(p + ".ev", "unknown evidence level " + JSON.stringify(n.ev));
    if (!isStr(n.name)) err(p + ".name", "missing");
    if (!isStr(n.what)) err(p + ".what", "missing");
    if (!isStr(n.why)) err(p + ".why", "missing");
    if (!isStr(n.not)) err(p + ".not", "missing (every building must say what is NOT yet true)");
    if (n.env !== undefined && !isStr(n.env)) err(p + ".env", "must be text");
  });
  if (!Array.isArray(g.roles) || !g.roles.length) err("roles", "must be a non-empty list");
  const rIds = new Set();
  if (Array.isArray(g.roles)) g.roles.forEach((r, i) => {
    const p = "roles[" + i + "]";
    if (!r || !isStr(r.id) || !isStr(r.name) || !/^#[0-9a-f]{6}$/i.test(r.color || "") || !isStr(r.what) || !isStr(r.real)) err(p, "needs id, name, color, what and real");
    else if (rIds.has(r.id)) err(p + ".id", "duplicate " + r.id);
    else rIds.add(r.id);
  });
  const repoNames = new Set();
  if (!Array.isArray(g.repositories) || !g.repositories.length) err("repositories", "must be a non-empty list");
  if (Array.isArray(g.repositories)) g.repositories.forEach((r, i) => {
    const p = "repositories[" + i + "]";
    if (!r || !isStr(r.name)) return err(p + ".name", "missing");
    if (repoNames.has(r.name)) err(p + ".name", "duplicate " + r.name); else repoNames.add(r.name);
    if (!["public", "private"].includes(r.visibility)) err(p + ".visibility", "must be public or private");
    if (!isStr(r.businessLine) || !isStr(r.description)) err(p, "needs businessLine and description");
    if (r.node !== null && r.node !== undefined && !nIds.has(r.node)) err(p + ".node", "unknown node " + JSON.stringify(r.node));
    if ((r.node === null || r.node === undefined) && !isStr(r.unmatchedReason)) err(p + ".unmatchedReason", "an unmatched repo must say why");
  });
  if (Array.isArray(g.nodes)) g.nodes.forEach((n, i) => {
    if (n && n.type === "repo" && !repoNames.has(n.name)) err("nodes[" + i + "]", "repo-type node " + JSON.stringify(n.name) + " is not listed in repositories");
  });
  if (g.observations !== null && g.observations !== undefined) {
    const o = g.observations, p = "observations";
    if (!o || typeof o !== "object") err(p, "must be null or an object");
    else {
      if (o.trust !== "untrusted") err(p + ".trust", "gateway observations are always untrusted");
      const s = o.repoSnapshot;
      if (!s || typeof s !== "object") err(p + ".repoSnapshot", "missing");
      else {
        if (s.trust !== undefined && s.trust !== "untrusted") err(p + ".repoSnapshot.trust", "a gateway observation is always untrusted");
        if (s.repo !== REPO) err(p + ".repoSnapshot.repo", "must be " + REPO);
        if (!isIso(s.fetchedAt)) err(p + ".repoSnapshot.fetchedAt", "not ISO 8601 UTC");
        if (!isCount(s.stars) || !isCount(s.openIssues)) err(p + ".repoSnapshot", "stars and openIssues must be non-negative integers");
        if (!isIso(s.pushedAt)) err(p + ".repoSnapshot.pushedAt", "not ISO 8601 UTC");
      }
    }
  }
  return { ok: e.length === 0, errors: e };
}
module.exports = { validate, SCHEMA_NAME, REPO, EVIDENCE_KEYS, TYPES, VIS };
