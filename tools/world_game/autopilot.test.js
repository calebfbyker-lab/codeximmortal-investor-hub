"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const G=require("../../docs/world/game/kernel.js"),L=require("../../docs/world/game/learn.js"),A=require("../../docs/world/game/autopilot.js"),REG=require("../../docs/crx-agents.json"),loop=require("./loop.js");
const SRC=path.join(__dirname,"../../docs/world/game/autopilot.js");
function play(seed,theta,model,seasons){const s=G.create({seed:seed,registry:REG}),pol=A.make(theta,model,G,L),n=seasons*s.tune.seasonTicks;for(let t=0;t<n;t++){G.step(s);pol(s);}return s;}
test("policy numbers are clamped to their ranges, rounded where needed, and unknown keys are ignored",function(){
  const r=A.resolve({certFit:5,wars:9.7,profile:-3,warOdds:"x",bogus:1});
  assert.equal(r.certFit,A.SPEC.certFit[2]);assert.equal(r.wars,A.SPEC.wars[2]);assert.equal(r.profile,A.SPEC.profile[1]);assert.equal(r.warOdds,A.SPEC.warOdds[0]);assert.equal(r.bogus,undefined);
  assert.deepEqual(A.resolve({}),A.defaults());});
test("predicted odds always sum to one, and are uniform without a model",function(){
  const s=G.create({seed:1,registry:REG}),u=A.oddsOf(null,s,L),v=Object.keys(u).map(k=>u[k]);
  assert.equal(v.length,7);v.forEach(x=>assert.ok(Math.abs(x-1/7)<1e-9));
  const rows=loop.build({G:G,L:L,A:A,REG:REG}).evaluate(A.defaults(),null,[1,2],4,true).rows,m=L.fit(rows.X,rows.y),o=A.oddsOf(m,s,L);
  assert.ok(Math.abs(Object.keys(o).reduce((x,k)=>x+o[k],0)-1)<1e-9);});
test("features are finite numbers, one per name",function(){
  const s=play(1,{},null,3);s.houses.forEach(h=>{const f=A.features(s,h);assert.equal(f.length,A.FEATURES.length);f.forEach(x=>assert.ok(isFinite(x)));});});
test("the automatic steward keeps the kernel rule checks clean, even with extreme policies",function(){
  const T=[{},{certFit:0.9,wars:4,profile:1,warOdds:0.1,capOdds:0.1,capValue:1},{certFit:0.2,wars:0,capOdds:0.95,capValue:12},{wars:4,profile:1,warOdds:0.95}];
  T.forEach(th=>{for(let seed=1;seed<=4;seed++){const s=play(seed,th,null,8);assert.deepEqual(G.problems(s),[],JSON.stringify(th)+" seed "+seed);}});});
test("with a fitted predictor the steward is still rule-clean, and a war needs a delegation it was given through the kernel",function(){
  const ev=loop.build({G:G,L:L,A:A,REG:REG}).evaluate(A.defaults(),null,[1,2,3],6,true),m=L.fit(ev.rows.X,ev.rows.y);
  const s=play(7,{wars:3,warOdds:0.1},m,10);assert.deepEqual(G.problems(s),[]);s.log.filter(e=>e.type==="war"&&/declared/.test(e.cause)).forEach(e=>assert.ok(/under DEL-/.test(e.cause)));});
test("it acts only through the kernel: it never writes to the game state directly",function(){
  const src=fs.readFileSync(SRC,"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  assert.ok(!/(^|[;{}\)\s])s\.(houses|items|cards|caps|delegation|king|freeze|tune|feeds)[\w.\[\]]*\s*(\+\+|--|[-+*\/]?=)(?!=)/.test(src.replace(/[=!]==?/g,"#").replace(/[<>]=/g,"#")),"direct state write found");
  ["fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","innerHTML","Math.random"].forEach(w=>assert.ok(!src.includes(w),w));});
