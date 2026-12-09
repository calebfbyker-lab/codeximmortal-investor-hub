"use strict";
const test=require("node:test"),assert=require("node:assert");
const G=require("../../docs/world/game/kernel.js"),L=require("../../docs/world/game/learn.js"),A=require("../../docs/world/game/autopilot.js"),T=require("../../docs/world/game/tuning.js"),REG=require("../../docs/crx-agents.json"),loop=require("./loop.js");
const SMALL={gens:2,pop:4,train:3,val:3,seasons:6,seed:3};
function inRange(tune){loop.TUNE_KEYS.forEach(k=>{const s=T.SPEC[k];assert.ok(tune[k]>=s[1]&&tune[k]<=s[2],k);if(s[3])assert.equal(tune[k],Math.round(tune[k]),k);});}
test("the quiet-game gate needs at least 70 percent of the reference wars, trades and certified items",function(){
  const ref={wars:10,trades:10,certified:10};
  assert.equal(loop.live({wars:7,trades:7,certified:7},ref),true);assert.equal(loop.live({wars:6.9,trades:10,certified:10},ref),false);
  assert.equal(loop.live({wars:10,trades:0,certified:10},ref),false);assert.equal(loop.live({wars:10,trades:10,certified:2},ref),false);assert.equal(loop.live({wars:0,trades:0,certified:0},null),true);});
test("every tuning key the loop searches exists in tuning.js, and mutated candidates stay inside its ranges",function(){
  loop.TUNE_KEYS.forEach(k=>assert.ok(Object.prototype.hasOwnProperty.call(T.SPEC,k),k));
  const lp=loop.build({T:T,G:G,L:L,A:A,REG:REG}),r=loop.mulberry(9);let th=A.defaults();
  for(let i=0;i<200;i++){th=lp.mutate(th,r);inRange(th.tune);}});
test("a result keeps the policy numbers and the tuning apart, and scores the prediction against the king-keeps-the-crown baseline",function(){
  const r=loop.run(SMALL);assert.deepEqual(Object.keys(r.theta).sort(),Object.keys(A.SPEC).sort());assert.deepEqual(Object.keys(r.tune).sort(),loop.TUNE_KEYS.slice().sort());inRange(r.tune);
  assert.ok(r.metrics.prediction===null||isFinite(r.metrics.prediction.persistenceBrier));
  assert.ok(r.metrics.fresh.wars>=0&&r.metrics.fresh.trades>=0&&r.metrics.fresh.certified>=0);});
test("a game played with the learned tuning and policy still passes the kernel rule checks",function(){
  const r=loop.run(SMALL),s=G.create({seed:11,registry:REG,tune:r.tune}),pol=A.make(r.theta,null,G,L);
  for(let t=0;t<8*s.tune.seasonTicks;t++){G.step(s);pol(s);}assert.deepEqual(G.problems(s),[]);});
test("the king flag in the features is on for exactly one house once a crown exists",function(){
  const s=G.create({seed:4,registry:REG}),pol=A.make({},null,G,L),i=A.FEATURES.indexOf("is_king");
  for(let t=0;t<3*s.tune.seasonTicks;t++){G.step(s);pol(s);}
  assert.equal(s.houses.filter(h=>A.features(s,h)[i]===1).length,1);assert.equal(A.FEATURES.length,12);});
