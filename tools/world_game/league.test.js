const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path"),os=require("os");
const L=require("./lib_rollout.js"),G=require("./league.js");
function fakeSim(){let S=null,brain=null,seed=0;
 return {NK:["hunger","energy"],newGame(s){seed=s;S={sims:[0,1,2].map(i=>({id:"S"+i,mood:50,needs:{hunger:50,energy:50},pts:0,act:{id:"x"},chat:null,tr:null})),rel:{"S0|S1":{f:25},"S1|S2":{f:5}}};},
  setBrain(f){brain=f;},candidates(){},score(){},state(){return S;},
  advance(m){for(const s of S.sims){s.mood=Math.min(100,s.mood+(brain?1:.5)+(seed%3)*.1);s.needs.hunger=Math.max(0,s.needs.hunger-(brain?1:2));s.needs.energy=Math.max(0,s.needs.energy-1);s.pts+=brain?1:0;}}};}
const Brain={CFG:{d:1},pick:()=>null};
test("a rollout is deterministic for the same seed and fills every measure",()=>{
 const a=L.rollout(fakeSim(),Brain,null,7,2),b=L.rollout(fakeSim(),Brain,null,7,2);assert.deepEqual(a,b);
 for(const k of ["f","mood","crit","pairs","wishes","away","stuck","ms"])assert.ok(Number.isFinite(a[k]),k);assert.equal(a.pairs,1);});
test("a rollout reports a rule violation instead of a score",()=>{const S=fakeSim(),adv=S.advance;S.advance=function(m){adv(m);S.state().sims[0].needs.hunger=150;};
 const r=L.rollout(S,Brain,null,1,1);assert.equal(r.bad,1);assert.match(r.why,/hunger/);});
test("stuck sims are counted after 3 sim-hours with nothing to do",()=>{const S=fakeSim(),adv=S.advance;S.advance=function(m){adv(m);S.state().sims[0].act=null;};
 assert.equal(L.rollout(S,Brain,null,1,1).stuck,1);});
test("the league scores both policies on the same seeds and counts head-to-head wins",()=>{
 const rep=G.league({Sim:fakeSim(),Brain,theta:new Float64Array(3)},{seeds:4,days:1,start:10});
 assert.equal(rep.policies.utility.n,4);assert.equal(rep.policies.brain.n,4);assert.equal(rep.headToHead.of,4);assert.equal(rep.headToHead.brainWins,4);assert.ok(rep.headToHead.margin>0);
 assert.match(G.table(rep),/brain wins 4\/4/);});
test("without a brain the league reports the utility AI only",()=>{const rep=G.league({Sim:fakeSim(),Brain,theta:null},{seeds:2,days:1,start:1});assert.deepEqual(Object.keys(rep.policies),["utility"]);assert.equal(rep.headToHead,undefined);});
test("the league refuses a sim without the brain hooks and says how to fix it",()=>{assert.throws(()=>G.league({Sim:{},Brain,theta:null},{seeds:1,days:1,start:1}),/patch_sim_brain/);});
test("loadTheta applies the same checks as the page loader",()=>{const B={CFG:{d:1},off:()=>({total:2})};
 assert.ok(L.loadTheta(B,{version:1,cfg:{d:1},theta:[1,2],adopt:false}).theta);assert.match(L.loadTheta(B,{version:2}).why,/version/);
 assert.match(L.loadTheta(B,{version:1,cfg:{d:2},theta:[1,2]}).why,/config/);assert.match(L.loadTheta(B,{version:1,cfg:{d:1},theta:[1]}).why,/count/);assert.match(L.loadTheta(B,{version:1,cfg:{d:1},theta:[1,"x"]}).why,/bad weight/);});
test("the tools use no network, eval or storage",()=>{for(const f of ["lib_rollout.js","league.js"]){const t=fs.readFileSync(path.join(__dirname,f),"utf8").replace(/\/\*[\s\S]*?\*\//,"");assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|localStorage|sessionStorage|Math\.random/.test(t),f);}});
