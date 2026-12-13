/* tools/agents/net/ledger.js: append-only, hash-chained JSONL ledger for local actions (network attempts, observations, commands). Node only.
   Each line is {seq, at, prev, rec, hash}; hash = sha256(prev + "\n" + canonical JSON of {seq, at, rec}). verify() recomputes the chain and reports the first bad line, so edits, deletions and reordering are detectable.
   It is tamper-evident, not tamper-proof: someone with write access can rewrite the whole file. Keep the head hash somewhere else if that matters.
   open(dir) creates the folder and a .gitignore containing * inside it, so ledgers are never committed by accident. One writer at a time: concurrent processes can interleave and break the chain.
   Tests: node --test tools/world_game/net-ledger.test.js */
"use strict";
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const GENESIS = "0".repeat(64);
function canon(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(canon).join(",") + "]";
  return "{" + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}";
}
function hashOf(prev, seq, at, rec) { return crypto.createHash("sha256").update(prev + "\n" + canon({ seq: seq, at: at, rec: rec })).digest("hex"); }
function open(dir, opts) {
  opts = opts || {};
  const now = opts.now || (() => new Date().toISOString());
  fs.mkdirSync(dir, { recursive: true });
  const ignore = path.join(dir, ".gitignore");
  if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, "*\n");
  const file = path.join(dir, "ledger.jsonl");
  function lines() { return fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n").filter(Boolean) : []; }
  function tail() {
    const L = lines();
    if (!L.length) return { seq: -1, hash: GENESIS };
    const e = JSON.parse(L[L.length - 1]);
    return { seq: e.seq, hash: e.hash };
  }
  function append(rec) {
    const t = tail(), seq = t.seq + 1, at = now(), hash = hashOf(t.hash, seq, at, rec);
    fs.appendFileSync(file, JSON.stringify({ seq: seq, at: at, prev: t.hash, rec: rec, hash: hash }) + "\n");
    return { seq: seq, hash: hash };
  }
  function read() { return lines().map(l => JSON.parse(l)); }
  function verify() {
    const L = lines();
    let prev = GENESIS;
    for (let i = 0; i < L.length; i++) {
      let e;
      try { e = JSON.parse(L[i]); } catch (x) { return { ok: false, count: i, badAt: i, reason: "unreadable line" }; }
      if (e.seq !== i) return { ok: false, count: i, badAt: i, reason: "sequence gap" };
      if (e.prev !== prev) return { ok: false, count: i, badAt: i, reason: "broken link" };
      if (e.hash !== hashOf(prev, e.seq, e.at, e.rec)) return { ok: false, count: i, badAt: i, reason: "hash mismatch" };
      prev = e.hash;
    }
    return { ok: true, count: L.length, head: prev };
  }
  return { file: file, append: append, read: read, verify: verify, head: () => tail().hash };
}
module.exports = { open: open, canon: canon, GENESIS: GENESIS };
