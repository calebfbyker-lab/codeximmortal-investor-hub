/* Tests for tools/agents/net/predict.js: the rolling evaluation, the verdict rules, and the absence of leakage. Deterministic synthetic series. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const P = require("../agents/net/predict.js");
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function levels(seed) { const r = rng(seed), out = []; [20, 60, 20, 60, 20].forEach(l => { for (let i = 0; i < 50; i++) out.push(l + (r() - .5) * 40); }); return out; }
function walk(seed) { const r = rng(seed), out = [50]; for (let i = 1; i < 150; i++) out.push(Math.max(1, out[i - 1] + (r() - .5) * 30)); return out; }
test("gapsHours sorts, drops bad dates and converts to hours", () => {
  const g = P.gapsHours(["2026-12-02T00:00:00Z", "bad", "2026-12-01T00:00:00Z", "2026-12-02T06:00:00Z"]);
  assert.deepEqual(g.gaps, [24, 6]); assert.equal(g.last, Date.parse("2026-12-02T06:00:00Z"));
  assert.deepEqual(P.gapsHours([]).gaps, []);
});
test("with fewer than 30 evaluated points the verdict is UNKNOWN, whatever the error", () => {
  const e = P.evaluate(levels(1).slice(0, 30));
  assert.equal(e.verdict, "UNKNOWN"); assert.equal(e.n, 22); assert.match(e.reason, /22 evaluated points; 30 needed/);
  assert.equal(P.evaluate([1, 2, 3]).verdict, "UNKNOWN"); assert.equal(P.evaluate([]).n, 0);
});
test("on a series with level shifts and noise the model is USEFUL against both baselines", () => {
  const e = P.evaluate(levels(7));
  assert.ok(e.n >= 30); assert.ok(e.maeModel < e.maeNaive && e.maeModel < e.maeMean, JSON.stringify([e.maeModel, e.maeNaive, e.maeMean]));
  assert.ok(e.skill >= 0.05 && e.winRate >= 0.55, JSON.stringify([e.skill, e.winRate])); assert.equal(e.verdict, "USEFUL");
});
test("on a random walk the honest verdict is NOT_BETTER_THAN_BASELINE", () => {
  const e = P.evaluate(walk(3));
  assert.ok(e.n >= 30); assert.equal(e.verdict, "NOT_BETTER_THAN_BASELINE", JSON.stringify([e.skill, e.winRate]));
});
test("predictions at time t use only the past: a prefix gives the same errors as the full series", () => {
  const s = levels(11), full = P.evaluate(s), pre = P.evaluate(s.slice(0, 90));
  assert.deepEqual(full.errors.slice(0, pre.errors.length), pre.errors);
  const changed = s.slice(); changed[100] += 1000; const e2 = P.evaluate(changed);
  assert.deepEqual(e2.errors.slice(0, 100 - 8), full.errors.slice(0, 100 - 8));
});
test("forecast gives a next time and an ordered 80% interval only when there is enough history, and warns when unproven", () => {
  const start = Date.parse("2026-01-01T00:00:00Z"), r = rng(5); let t = start; const times = [new Date(t).toISOString()];
  for (let i = 0; i < 20; i++) { t += (6 + r() * 6) * 3600000; times.push(new Date(t).toISOString()); }
  const f = P.forecast(times);
  assert.equal(f.verdict, "UNKNOWN"); assert.match(f.note, /Do not rely/); assert.ok(f.nextGapHours > 0);
  assert.ok(f.interval80Hours[0] <= f.nextGapHours + 1e-9 && f.interval80Hours[0] <= f.interval80Hours[1]);
  assert.equal(f.nextAt, new Date(Date.parse(times[times.length - 1]) + f.nextGapHours * 3600000).toISOString());
  const small = P.forecast(times.slice(0, 5)); assert.equal(small.nextGapHours, null); assert.equal(small.nextAt, null); assert.equal(small.verdict, "UNKNOWN");
  assert.equal(P.forecast([]).events, 0);
});
test("the module has no I/O or randomness", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "../agents/net/predict.js"), "utf8").replace(/\/\*[\s\S]*?\*\//, "");
  ["require(", "fetch(", "Math.random", "Date.now", "eval("].forEach(w => assert.ok(!src.includes(w), w));
});
