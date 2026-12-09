"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const G=require("../../docs/world/game/kernel.js"),L=require("../../docs/world/game/learn.js"),A=require("../../docs/world/game/autopilot.js"),REG=require("../../docs/crx-agents.json"),loop=require("./loop.js");
const SMALL={gens:2,pop:3,train:3,val:3,seasons:6,seed:5};
test("the objective refuses any run that fails a hard gate",function(){
  const ok={finite:true,problems:0,maxShare:0.2,gini:0.3,supplyRatio:2,changes:1};
  assert.ok(isFinite(loop.objective(ok)));assert.equal(loop.objective(Object.assign({},ok,{problems:1})),-Infinity);assert.equal(loop.objective(Object.assign({},ok,{finite:false})),-Infinity);
  assert.ok(loop.objective(Object.assign({},ok,{maxShare:0.6}))<loop.objective(ok),"a dominant house must score worse");});
test("mutations always stay inside the policy ranges",function(){
  const lp=loop.build({G:G,L:L,A:A,REG:REG}),r=loop.mulberry(3);let th=A.defaults();
  for(let i=0;i<200;i++){th=lp.mutate(th,r);Object.keys(A.SPEC).forEach(k=>{const s=A.SPEC[k];assert.ok(th[k]>=s[1]&&th[k]<=s[2],k);if(s[3])assert.equal(th[k],Math.round(th[k]),k);});}});
test("a short run is deterministic, stays in range, adopts only what beat the current policy by the margin, and is no worse than the start on fresh seeds",function(){
  const a=loop.run(SMALL),b=loop.run(SMALL);assert.deepEqual(a,b);
  Object.keys(A.SPEC).forEach(k=>{const s=A.SPEC[k];assert.ok(a.theta[k]>=s[1]&&a.theta[k]<=s[2],k);});
  a.ledger.filter(e=>e.adopted).forEach(e=>assert.ok(e.valJ>e.prevValJ+a.args.margin-1e-9,"adoption without enough validation gain"));
  assert.equal(a.metrics.fresh.problems,0);assert.ok(a.metrics.fresh.J>=a.metrics.baselineFresh.J-1e-9);
  assert.ok(a.metrics.prediction===null||(a.metrics.prediction.auc>=0&&a.metrics.prediction.auc<=1));});
test("with an impossible margin nothing is adopted and the policy stays at the start",function(){
  const r=loop.run(Object.assign({},SMALL,{margin:1e9}));assert.equal(r.ledger.filter(e=>e.adopted).length,0);assert.deepEqual(r.theta,A.defaults());});
test("a run can start from an earlier policy, and then the rollback target is that policy",function(){
  const start=A.resolve({certFit:0.5,wars:1,warOdds:0.2});const r=loop.run(Object.assign({},SMALL,{start:start,margin:1e9}));assert.deepEqual(r.theta,start);assert.deepEqual(r.baselineTheta,start);});
test("a different seed uses different games, so results differ between runs",function(){
  const a=loop.run(SMALL),b=loop.run(Object.assign({},SMALL,{seed:6}));assert.notDeepEqual(a.metrics.fresh,b.metrics.fresh);});
test("learned.json, when it exists, is a valid result: right version, policy inside the ranges, rule-clean, with a ledger",function(t){
  const f=path.join(__dirname,"../../docs/world/game/learned.json");if(!fs.existsSync(f)){t.skip("no learned.json yet");return;}
  const j=JSON.parse(fs.readFileSync(f,"utf8"));assert.equal(j.version,1);assert.ok(Array.isArray(j.ledger));assert.equal(j.metrics.fresh.problems,0);
  Object.keys(A.SPEC).forEach(k=>{const s=A.SPEC[k];assert.ok(j.theta[k]>=s[1]&&j.theta[k]<=s[2],k);});
  assert.equal(j.model.features.length,A.FEATURES.length);assert.equal(j.model.w.length,A.FEATURES.length);});
