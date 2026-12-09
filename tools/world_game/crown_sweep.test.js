"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const S=require("./crown_sweep.js"),D=S.defaults(),T=D.T;
const TINY={seeds:3,seasons:4,levers:{margin:[0.05,0.01],kingSeasons:[3,1]}};
test("kingStats counts changes, distinct kings and the longest reign from a list of kings",function(){
  let k=S.kingStats(["A","A","B","B","B","C"]);assert.equal(k.changes,2);assert.equal(k.distinct,3);assert.equal(k.longest,0.5);assert.equal(k.first,3);
  k=S.kingStats(["A","A","A","A"]);assert.equal(k.changes,0);assert.equal(k.distinct,1);assert.equal(k.longest,1);assert.equal(k.first,null);
  k=S.kingStats(["A","B","A","B"]);assert.equal(k.changes,3);assert.equal(k.distinct,2);assert.equal(k.longest,0.25);
  assert.equal(S.kingStats([]).changes,0);});
test("the first value of every lever is the current default, every value is inside its range, and the grid is the full product",function(){
  Object.keys(S.LEVERS).forEach(k=>{const s=T.SPEC[k];assert.ok(s,k+" is not a tuning key");assert.equal(S.LEVERS[k][0],s[0],k+" first value must be the default");
   S.LEVERS[k].forEach(v=>assert.ok(v>=s[1]&&v<=s[2],k+" "+v));});
  const n=Object.keys(S.LEVERS).reduce((x,k)=>x*S.LEVERS[k].length,1);assert.equal(S.cartesian(S.LEVERS).length,n);
  assert.deepEqual(S.cartesian(S.LEVERS)[0],Object.keys(S.LEVERS).reduce((o,k)=>{o[k]=S.LEVERS[k][0];return o;},{}));});
test("a sweep is deterministic, its first row is the defaults, and every row is paired against it",function(){
  const a=S.sweep(TINY,D),b=S.sweep(TINY,D);assert.deepEqual(a,b);assert.equal(a.rows.length,4);
  assert.equal(a.baseline.leversChanged,0);assert.deepEqual(a.baseline.paired||a.rows[0].paired,{meanDiff:0,se:0});
  a.rows.forEach(r=>{assert.equal(r.perSeedChanges.length,3);assert.ok(r.longestReign>0&&r.longestReign<=1);assert.ok(r.distinctKings>=1&&r.distinctKings<=7);assert.ok(r.maxCrownShare>0&&r.maxCrownShare<=1);assert.ok(r.changes>=0);});});
test("a baseline run equals a plain game with default tuning, so the sweep measures the real kernel and not a copy",function(){
  const a=S.sweep({seeds:2,seasons:3,levers:{margin:[0.05]}},D),s=D.G.create({seed:1,registry:D.REG}),kings=[],st=s.tune.seasonTicks;
  for(let t=0;t<3*st;t++){D.G.step(s);D.G.bot(s);if(s.tick%st===0)kings.push(s.king.house);}
  assert.equal(a.rows[0].perSeedChanges[0],S.kingStats(kings).changes);});
test("judge rejects rule problems, a quieter game, too few changes and chaos, and marks robust ones",function(){
  const base={wars:10,trades:10,certified:10},ok={changes:2,changesSe:0.2,problems:0,wars:9,trades:9,certified:9};
  assert.equal(S.judge(ok,base).ok,true);assert.equal(S.judge(ok,base).robust,true);
  assert.equal(S.judge(Object.assign({},ok,{problems:1}),base).ok,false);
  assert.equal(S.judge(Object.assign({},ok,{wars:6.9}),base).ok,false);assert.equal(S.judge(Object.assign({},ok,{certified:2}),base).ok,false);
  assert.equal(S.judge(Object.assign({},ok,{changes:1}),base).ok,false);assert.equal(S.judge(Object.assign({},ok,{changes:4.1}),base).ok,false);assert.equal(S.judge(Object.assign({},ok,{changes:4}),base).ok,true);
  const noisy=S.judge(Object.assign({},ok,{changes:1.3,changesSe:0.4}),base);assert.equal(noisy.ok,true);assert.equal(noisy.robust,false);});
test("the recommendation is the good row that changes the fewest levers and prefers a robust one",function(){
  const mk=(n,steps,ch,se,robust,ok)=>({leversChanged:n,steps:steps,changesSe:se,changes:ch,flags:{ok:ok,robust:robust}});
  const rows=[mk(0,0,0.2,0.1,false,false),mk(1,1,1.2,0.5,false,true),mk(2,2,2,0.1,true,true),mk(3,4,3,0.1,true,true),mk(1,2,3,0.1,true,false)];
  let r=S.recommend(rows);assert.equal(r.pick,rows[2]);assert.equal(r.robust,true);assert.equal(r.candidates.length,3);
  r=S.recommend([rows[0],rows[1]]);assert.equal(r.pick,rows[1]);assert.equal(r.robust,false);r=S.recommend([rows[0]]);assert.equal(r.pick,null);});
test("paired differences are zero against itself and sign-correct",function(){
  assert.deepEqual(S.paired([1,2,3],[1,2,3]),{meanDiff:0,se:0});assert.ok(S.paired([2,3,4],[1,2,3]).meanDiff===1);});
test("the tool uses no network, eval or child process",function(){
  const src=fs.readFileSync(path.join(__dirname,"crown_sweep.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  ["fetch(","XMLHttpRequest","eval(","new Function","child_process","http.request","https.request","Math.random"].forEach(w=>assert.ok(!src.includes(w),w));});
