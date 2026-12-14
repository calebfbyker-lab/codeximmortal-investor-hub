/* Tests for world/game/bridge.js and tools/world_game/patch_kernel_ext.js.
   Unit tests use small fakes that copy only the fields the bridge reads (Lots: state(), CAST; kernel: houses, agents, tune, tick, season, king). The last test runs the real
   sim.js and kernel.js for two Lots weeks; it is skipped when the kernel has not been patched with patch_kernel_ext.js yet. No network. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const B = require("../../docs/world/game/bridge.js"), P = require("./patch_kernel_ext.js");
const ROOT = path.resolve(__dirname, "../..");
const NAMES = ["Demand and deals", "Service delivery", "Digital products", "Affiliate and sponsors", "Marketplace and community", "Finance and proof", "Opportunity pipeline"];
function fakeSim() {
  const S = { min: 390, day: 0, season: 0, crown: { house: null, since: 0, changes: 0, lead: { h: null, n: 0 } }, houses: [], sims: [], rel: {}, log: [] };
  NAMES.forEach((n, i) => { S.houses.push({ id: i, n, funds: 1200, earn: 0, K: 0 }); for (let p = 0; p < 2; p++) S.sims.push({ id: "S" + (i * 2 + p), h: i, mood: 60, skill: { logic: 1, creativity: 1, fitness: 1, charisma: 1 } }); });
  return { CAST: NAMES.map(n => ({ n })), state: () => S,
    update(dm) { S.min += dm; const d = Math.floor(S.min / 1440); if (d !== S.day) { S.day = d; if (d % 7 === 0 && d > 0) { S.season++; S.houses.forEach(h => { h.earn = 0; }); S.crown.house = 0; S.log.unshift({ m: S.min, t: "House " + NAMES[0] + " took the crown (K 0)", toast: true }); } } } };
}
function fakeKernel(seed) {
  const ks = { tick: 0, season: 0, tune: { seasonTicks: 100 }, houses: [], agents: [], king: { house: null, since: 0 }, log: [] };
  NAMES.forEach((n, g) => ks.houses.push({ id: "H" + g, name: n, K: 0, trust: 50, wins: 0, losses: 0, links: 0, earn: 0 }));
  const spy = { boundaryExt: [], otherExt: 0 };
  const K = { spy, step(s) {
    s.tick++;
    if (s.tick % s.tune.seasonTicks === 0) {
      s.season++;
      const cap = [], lnk = [], res = [], ern = [], mx = { c: 0, l: 0, r: 0, e: 0 };
      s.houses.forEach((h, i) => { cap[i] = 0; lnk[i] = 0; res[i] = Math.max(0, h.trust / 100 + 0.1 * h.wins - 0.05 * h.losses); ern[i] = 0;
        if (h.ext) { cap[i] = h.ext.cap; lnk[i] += h.ext.links; ern[i] = h.ext.earn; res[i] = (1 - h.ext.moodShare) * res[i] + h.ext.moodShare * h.ext.mood; }
        mx.c = Math.max(mx.c, cap[i]); mx.l = Math.max(mx.l, lnk[i]); mx.r = Math.max(mx.r, res[i]); mx.e = Math.max(mx.e, ern[i]); });
      s.houses.forEach((h, i) => { h.K = Math.round((0.35 * (mx.c ? cap[i] / mx.c : 0) + 0.2 * (mx.l ? lnk[i] / mx.l : 0) + 0.2 * (mx.r ? res[i] / mx.r : 0) + 0.25 * (mx.e ? ern[i] / mx.e : 0)) * 100) / 100; });
      const top = s.houses.slice().sort((a, b) => b.K - a.K || (a.id < b.id ? -1 : 1))[0];
      if (!s.king.house || (top.id !== s.king.house && top.K > s.houses[Number(s.king.house.slice(1))].K + 0.01)) s.king = { house: top.id, since: s.season };
    } else { const e = s.houses.filter(h => h.ext).length; if (e) spy.otherExt += e; }
    if (s.tick % s.tune.seasonTicks === s.tune.seasonTicks - 1) {}
  } };
  const orig = K.step; K.step = function (s) { if ((s.tick + 1) % s.tune.seasonTicks === 0) spy.boundaryExt.push(s.houses.filter(h => h.ext).length); orig(s); };
  return { ks, K };
}
function run(sim, b, minutes, chunk) { const n = Math.round(minutes * 4); for (let i = 1; i <= n; i++) { sim.update(0.25); if (i % (chunk || 40) === 0) b.after(); } b.after(); }
function setup(opts) { const sim = fakeSim(), { ks, K } = fakeKernel(); const b = B.create(Object.assign({ Sim: sim, Kernel: K, ks }, opts || {})); return { sim, ks, K, b }; }

test("check passes for a new game and names every problem otherwise", () => {
  const { b, ks, sim } = setup();
  assert.deepEqual(b.check(), { ok: true, problems: [] });
  ks.houses[3].name = "Something else"; ks.tick = 5; sim.state().season = 2;
  const c = b.check(); assert.equal(c.ok, false);
  assert.ok(c.problems.some(p => /house 3/.test(p)) && c.problems.some(p => /tick 5/.test(p)) && c.problems.some(p => /week 2/.test(p)));
});
test("create refuses missing or malformed parts", () => {
  assert.equal(B.create(), null); assert.equal(B.create({ Sim: {}, Kernel: {}, ks: {} }), null);
});
test("the kernel clock follows the Lots clock: one kernel tick per 100.8 sim minutes", () => {
  const { sim, ks, b } = setup();
  for (const m of [100, 500, 3000, 10079]) { while (sim.state().min < m) sim.update(0.25); b.after(); assert.equal(ks.tick, Math.floor(sim.state().min / 100.8 + 1e-9), "at " + m); }
  assert.equal(b.report().tickMinutes, 100.8);
});
test("the kernel season lands on the Lots week boundary and the kernel decides the crown", () => {
  const { sim, ks, b } = setup();
  run(sim, b, 10080 - 390 + 5);
  assert.equal(ks.season, 1); assert.equal(sim.state().season, 1);
  assert.equal(ks.tick, 100);
  const S = sim.state(), idx = Number(ks.king.house.slice(1));
  assert.equal(S.crown.house, idx);
  assert.equal(S.houses[idx].K, ks.houses[idx].K);
});
test("Lots' own crown message for that week is dropped and one standings line is added", () => {
  const { sim, ks, b } = setup();
  run(sim, b, 10080 - 390 + 5);
  const S = sim.state();
  assert.equal(S.log.filter(e => /took the crown/.test(e.t)).length, 0);
  assert.equal(S.log.filter(e => /holds the crown/.test(e.t)).length, 1);
  assert.match(S.log[0].t, /Week 1: .* holds the crown\. Standings: /);
});
test("ext is on every house only at the season tick and gone straight after", () => {
  const { sim, ks, K, b } = setup();
  run(sim, b, 10080 * 2 - 390 + 5);
  assert.deepEqual(K.spy.boundaryExt, [7, 7]); assert.equal(K.spy.otherExt, 0);
  assert.ok(ks.houses.every(h => h.ext === undefined));
});
test("the better household wins the crown, and the weights follow skills, friends, wages and mood", () => {
  const { sim, ks, b } = setup();
  const S = sim.state();
  S.sims.filter(s => s.h === 4).forEach(s => { s.mood = 90; Object.keys(s.skill).forEach(k => { s.skill[k] = 8; }); });
  S.rel[["S8", "S2"].sort().join("|")] = { f: 40, r: 0 };
  S.houses[4].earn = 300;
  run(sim, b, 10080 - 390 + 5);
  assert.equal(S.crown.house, 4); assert.equal(ks.king.house, "H4");
  assert.ok(ks.houses[4].K > ks.houses[0].K);
});
test("wages are accumulated across Lots' weekly reset and are zero again for the next week", () => {
  const { sim, b } = setup();
  const S = sim.state();
  while (S.min < 2000) sim.update(0.25); S.houses[2].earn = 100; b.after();
  while (S.min < 4000) sim.update(0.25); S.houses[2].earn = 250; b.after();
  assert.equal(b.state().earn[2], 250);
  assert.equal(b.inputs(2).earn, 125);
  while (S.min < 10080 + 50) sim.update(0.25); b.after();
  assert.equal(b.state().earn[2], 0);
});
test("friendships count only at 20 or more, and reading them does not change Lots' state", () => {
  const { sim, b } = setup();
  const S = sim.state();
  S.rel["S0|S1"] = { f: 20, r: 0 }; S.rel["S0|S2"] = { f: 19, r: 0 };
  const before = JSON.stringify(S);
  const x = b.inputs(0);
  assert.equal(x.links, 1);
  assert.equal(JSON.stringify(S), before);
});
test("inputs stay in range and moodShare is clamped", () => {
  const a = setup({ moodShare: 5 }); assert.equal(a.b.moodShare, 1);
  const z = setup({ moodShare: -2 }); assert.equal(z.b.moodShare, 0);
  const n = setup({ moodShare: "x" }); assert.equal(n.b.moodShare, 0.5);
  const S = a.sim.state(); S.sims[0].mood = 500; S.sims[0].skill.logic = 99;
  const x = a.b.inputs(0); assert.ok(x.mood <= 1 && x.cap <= 10);
});
test("the bridge stops, and stays stopped, if something else steps the kernel", () => {
  const { sim, ks, K, b } = setup();
  run(sim, b, 400);
  K.step(ks);
  const r = b.after(); assert.equal(r.ok, false); assert.match(r.stopped, /stepped by something else/);
  const tick = ks.tick; run(sim, b, 2000); assert.equal(ks.tick, tick);
});
test("the bridge stops if the Lots clock goes backwards (for example a restored game)", () => {
  const { sim, ks, b } = setup();
  run(sim, b, 3000);
  assert.equal(b.report().ok, true);
  sim.state().min = 500;
  const r = b.after(); assert.equal(r.ok, false); assert.match(r.stopped, /ahead of the Lots clock/);
});
test("an error inside the kernel is caught and reported, not thrown", () => {
  const { sim, ks, K, b } = setup();
  K.step = function () { throw new Error("boom"); };
  run(sim, b, 300);
  assert.match(b.report().stopped, /error: boom/);
});
test("the same game gives the same result twice", () => {
  const a = setup(), c = setup();
  [a, c].forEach(x => { x.sim.state().sims.forEach((s, i) => { s.skill.logic = 1 + (i % 5); s.mood = 40 + i * 3; }); run(x.sim, x.b, 10080 * 2 - 390 + 5); });
  assert.equal(JSON.stringify(a.ks), JSON.stringify(c.ks));
  assert.equal(JSON.stringify(a.sim.state().crown), JSON.stringify(c.sim.state().crown));
});
test("the crown change is counted and named when the kernel king changes", () => {
  const { sim, ks, b } = setup();
  const S = sim.state();
  run(sim, b, 10080 - 390 + 5);
  const first = S.crown.house;
  S.sims.filter(s => s.h === (first + 3) % 7).forEach(s => { s.mood = 100; Object.keys(s.skill).forEach(k => { s.skill[k] = 10; }); });
  S.houses[(first + 3) % 7].earn = 1000;
  run(sim, b, 10080 * 2);
  assert.notEqual(S.crown.house, first); assert.ok(S.crown.changes >= 1);
});
test("install does nothing without both address flags, and never throws on a bare root", () => {
  assert.equal(B.install({ location: { search: "" } }), null);
  assert.equal(B.install({ location: { search: "?game=on" } }), null);
  const warns = []; const root = { location: { search: "?game=on&bridge=on" }, CityAPI: { onTick() {} }, console: { warn: m => warns.push(m), info() {} } };
  assert.equal(B.install(root, {}), null); assert.ok(warns.length >= 1);
});

const EXCERPT = "for(i=0;i<s.houses.length;i++){h=s.houses[i];vs=voters(s,h).filter(function(x){return x.role===\"citizen\";});\n  cap[i]=(vs.length?vs.reduce(function(x,y){return x+y.cap;},0)/vs.length:0)+0.1*certified(s,h.id).length;lnk[i]=h.links/Math.max(1,voters(s,h).length);res[i]=Math.max(0,h.trust/100+0.1*h.wins-0.05*h.losses);ern[i]=h.earn/Math.max(1,voters(s,h).length);\n  mx.c=Math.max(mx.c,cap[i]);mx.l=Math.max(mx.l,lnk[i]);mx.r=Math.max(mx.r,res[i]);mx.e=Math.max(mx.e,ern[i]);}\n";
const WRAP = "function season(s){var cap=[],lnk=[],res=[],ern=[],mx={c:0,l:0,r:0,e:0},h,vs,i;\n" + EXCERPT + "}\n";
test("the kernel patch inserts one line before the anchor, is idempotent, and keeps the text parseable", () => {
  const r = P.apply(WRAP); assert.equal(r.ok, true); assert.equal(r.changed, true);
  assert.equal(r.text.split(P.LINE).length - 1, 1);
  assert.ok(r.text.indexOf(P.LINE) < r.text.indexOf(P.ANCHOR));
  assert.equal(r.text.replace(P.LINE, ""), WRAP);
  const again = P.apply(r.text); assert.equal(again.ok, true); assert.equal(again.changed, false); assert.equal(again.text, r.text);
});
test("the kernel patch refuses a missing or repeated anchor and unparseable output", () => {
  assert.equal(P.apply("nothing here").ok, false);
  assert.match(P.apply(WRAP + WRAP).reason, /more than once/);
  assert.equal(P.apply("function f(){ mx.c=Math.max(mx.c,cap[i]); ").ok, false);
});
test("the kernel patch works the same on CRLF text", () => {
  const crlf = WRAP.replace(/\n/g, "\r\n"), r = P.apply(crlf);
  assert.equal(r.ok, true); assert.equal(r.text.split("\r\n").length, crlf.split("\r\n").length);
});

const kernelPath = path.join(ROOT, "docs/world/game/kernel.js"), simPath = path.join(ROOT, "docs/world/lots/sim.js"), regPath = path.join(ROOT, "docs/crx-agents.json");
const real = fs.existsSync(kernelPath) && fs.existsSync(simPath) && fs.existsSync(regPath) && fs.readFileSync(kernelPath, "utf8").indexOf(P.LINE) >= 0;
test("INTEGRATION: real sim.js and kernel.js, two Lots weeks, one crown", { skip: real ? false : "kernel.js is not patched yet (node tools/world_game/patch_kernel_ext.js)" }, () => {
  const Kernel = require(kernelPath), Sim = require(simPath), reg = JSON.parse(fs.readFileSync(regPath, "utf8"));
  const ks = Kernel.create({ seed: 1, registry: reg }); Sim.newGame(1);
  const b = B.create({ Sim, Kernel, ks });
  const c = b.check(); assert.deepEqual(c.problems, []);
  const n = 10080 * 2 * 4;
  for (let i = 1; i <= n; i++) { Sim.update(0.25); if (i % 40 === 0) b.after(); }
  const r = b.after(), S = Sim.state();
  assert.equal(r.ok, true, r.stopped);
  assert.equal(ks.season, 2); assert.equal(S.season, 2);
  assert.equal(ks.tick, Math.floor(S.min / (10080 / ks.tune.seasonTicks) + 1e-9));
  assert.equal(S.crown.house, Number(ks.king.house.slice(1)));
  if (typeof Kernel.problems === "function") assert.deepEqual(Kernel.problems(ks), []);
});
