const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const V=require("./train_brain_v2.js"),G=require("./brain_gate.js");
function fakeSim(){let S=null,brain=null,seed=0;
 return {NK:["hunger","energy"],newGame(s){seed=s;S={sims:[0,1].map(i=>({id:"S"+i,mood:50,needs:{hunger:50,energy:50},pts:0,act:{id:"x"},chat:null,tr:null})),rel:{}};},
  setBrain(f){brain=f;},candidates(){},score(){},state(){return S;},
  advance(m){for(const s of S.sims){s.mood=Math.min(100,s.mood+(brain?1:.5));s.needs.hunger=Math.max(0,s.needs.hunger-1);s.pts+=brain?1:0;}}};}
const Brain={CFG:{d:1},pick:()=>null};
test("defaults match the plan: 32 held-out seeds from 5000, a candidate file and not brain.json",()=>{const a=V.args([]);assert.equal(a.evalSeeds,32);assert.equal(a.evalStart,5000);assert.equal(a.out,"docs/world/lots/brain.candidate.json");assert.notEqual(a.out,"docs/world/lots/brain.json");assert.equal(a.quick,false);});
test("--quick shrinks every size, keeps the pipeline, and an odd population is made even",()=>{const q=V.args(["--quick"]);assert.equal(q.quick,true);assert.ok(q.gens<=1&&q.seeds===1&&q.evalSeeds===4&&q.pop%2===0);assert.equal(V.args(["--pop","15"]).pop,16);
 const o=V.args(["--gens","3","--from","a.json","--out","b.json","--evalSeeds","12"]);assert.equal(o.gens,3);assert.equal(o.from,"a.json");assert.equal(o.out,"b.json");assert.equal(o.evalSeeds,12);});
test("meanFit2 averages fitness v2 over the seeds and returns a huge loss for a rule violation",()=>{
 const S=fakeSim(),f=V.meanFit2(S,Brain,null,[1,2,3],2);assert.ok(Number.isFinite(f));const one=G.fit2(require("./lib_rollout.js").rollout(fakeSim(),Brain,null,1,2));assert.ok(Math.abs(V.meanFit2(fakeSim(),Brain,null,[1],2)-one)<1e-12);
 const bad=fakeSim(),adv=bad.advance;bad.advance=function(m){adv(m);bad.state().sims[0].needs.hunger=500;};assert.equal(V.meanFit2(bad,Brain,null,[1],1),-1e9);});
test("requiring the module does not start training, and it never writes brain.json by default",()=>{const t=fs.readFileSync(path.join(__dirname,"train_brain_v2.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");assert.ok(/require\.main===module/.test(t));assert.ok(!/writeFileSync\(["']docs\/world\/lots\/brain\.json/.test(t));assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|localStorage|sessionStorage|Math\.random/.test(t));});
