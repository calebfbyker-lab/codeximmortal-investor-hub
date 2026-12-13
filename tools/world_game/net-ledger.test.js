/* Tests for tools/agents/net/ledger.js: hash-chained append-only ledger. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const L = require("../agents/net/ledger.js");
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "ledger-"));
let tick = 0; const clock = () => "2026-12-12T00:00:" + String(tick++).padStart(2, "0") + "Z";
test("entries chain, verify, and the folder ignores itself in git", () => {
  const dir = tmp(), l = L.open(dir, { now: clock });
  assert.equal(fs.readFileSync(path.join(dir, ".gitignore"), "utf8"), "*\n");
  const a = l.append({ type: "x", n: 1 }), b = l.append({ type: "y", n: 2 });
  assert.equal(a.seq, 0); assert.equal(b.seq, 1);
  const v = l.verify(); assert.equal(v.ok, true); assert.equal(v.count, 2); assert.equal(v.head, b.hash); assert.equal(l.head(), b.hash);
  assert.equal(l.read()[1].prev, a.hash); assert.equal(l.read()[0].prev, L.GENESIS);
});
test("reopening continues the same chain", () => {
  const dir = tmp(); L.open(dir, { now: clock }).append({ a: 1 });
  const l2 = L.open(dir, { now: clock }); const e = l2.append({ a: 2 });
  assert.equal(e.seq, 1); assert.equal(l2.verify().ok, true);
});
test("edits, deletions, reordering and garbage are detected at the right line", () => {
  const mk = () => { const dir = tmp(), l = L.open(dir, { now: clock }); [1, 2, 3, 4].forEach(n => l.append({ n: n })); return l; };
  let l = mk(); let lines = fs.readFileSync(l.file, "utf8").split("\n").filter(Boolean);
  lines[1] = lines[1].replace('"n":2', '"n":9'); fs.writeFileSync(l.file, lines.join("\n") + "\n");
  assert.deepEqual([l.verify().ok, l.verify().badAt, l.verify().reason], [false, 1, "hash mismatch"]);
  l = mk(); lines = fs.readFileSync(l.file, "utf8").split("\n").filter(Boolean); lines.splice(1, 1); fs.writeFileSync(l.file, lines.join("\n") + "\n");
  assert.equal(l.verify().ok, false); assert.equal(l.verify().badAt, 1);
  l = mk(); lines = fs.readFileSync(l.file, "utf8").split("\n").filter(Boolean); [lines[1], lines[2]] = [lines[2], lines[1]]; fs.writeFileSync(l.file, lines.join("\n") + "\n");
  assert.equal(l.verify().ok, false);
  l = mk(); fs.appendFileSync(l.file, "not json\n"); assert.deepEqual([l.verify().ok, l.verify().badAt, l.verify().reason], [false, 4, "unreadable line"]);
});
test("canonical JSON ignores key order and undefined values", () => {
  assert.equal(L.canon({ b: 1, a: [2, { d: 1, c: undefined }] }), '{"a":[2,{"d":1}],"b":1}');
  const d1 = tmp(), d2 = tmp(); const a = L.open(d1, { now: () => "t" }), b = L.open(d2, { now: () => "t" });
  assert.equal(a.append({ x: 1, y: 2 }).hash, b.append({ y: 2, x: 1 }).hash);
});
test("an empty ledger verifies", () => { const l = L.open(tmp()); assert.deepEqual(l.verify(), { ok: true, count: 0, head: L.GENESIS }); });
