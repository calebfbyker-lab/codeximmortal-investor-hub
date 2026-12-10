"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const Sim=require("../../docs/world/lots/sim.js"),B=require("../../docs/world/lots/brain.js"),T=require("./train_brain.js"),P=require("./patch_sim_brain.js");
const root=path.join(__dirname,"..","..");
function randnOf(seed){const r=T.mulberry(seed);return()=>{let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r());};}
const NEED_HOOK=typeof Sim.setBrain==="function"?false:"run node tools/world_game/patch_sim_brain.js first";
const BJ=path.join(root,"docs","world","lots","brain.json");
const FAKE="var S=null;function chooseAuto(s){var best=null;\r\n if(1){return 1;} for(i=0;i<S.objs.length;i++){var o=S.objs[i];if(o.h!==null&&o.h!==s.h)continue;}return best;}\r\nreturn {simBy:simBy,objBy:objBy};";
test("the net has 3009 parameters, and a forward pass is finite and repeatable",()=>{
 const th=B.init(B.CFG,randnOf(1));assert.equal(th.length,B.off(B.CFG).total);assert.equal(th.length,3009);
 const sv=new Float64Array(B.DS).fill(.5),cm=[0,1,2,3].map(i=>new Float64Array(B.DF).fill(i/10)),a=B.forward(B.CFG,th,sv,cm),b=B.forward(B.CFG,th,sv,cm);
 assert.equal(a.length,4);assert.ok(a.every(Number.isFinite));assert.deepEqual(a,b);});
test("candidate order does not change any candidate's score",()=>{
 const th=B.init(B.CFG,randnOf(2)),sv=new Float64Array(B.DS).fill(.3),cm=[0,1,2,3,4].map(i=>Float64Array.from({length:B.DF},(_,j)=>((i*7+j*3)%10)/10));
 const a=B.forward(B.CFG,th,sv,cm),b=B.forward(B.CFG,th,sv,cm.slice().reverse()).reverse();a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-9));});
test("evolution strategies reach the best point of a simple objective",()=>{
 const target=[3,-2,1,.5,-1],fit=x=>-x.reduce((s,v,i)=>s+(v-target[i])**2,0),r=T.es(new Float64Array(5),fit,60,16,.3,.1,"toy",null);assert.ok(r.fitness>-.05,"fitness "+r.fitness);});
test("the patcher adds the three hooks once, keeps line endings, and refuses a missing or duplicated anchor",()=>{
 const r=P.patch(FAKE);assert.ok(r.ok&&r.changed,r.why);assert.ok(r.text.includes("var brainFn=null;")&&r.text.includes("if(brainFn){")&&r.text.includes("setBrain:function"));assert.ok(!/[^\r]\n/.test(r.text),"a bare LF was introduced");
 const r2=P.patch(r.text);assert.ok(r2.ok&&!r2.changed&&r2.text===r.text);
 assert.ok(!P.patch(FAKE.replace("simBy:simBy,","")).ok);assert.ok(!P.patch(FAKE+FAKE).ok);});
test("the patcher accepts the real sim.js (already patched, or patchable)",()=>{
 const r=P.patch(fs.readFileSync(path.join(root,"docs","world","lots","sim.js"),"utf8"));assert.ok(r.ok,r.why);});
test("with the hooks, candidates are legal, the brain is asked, and with no brain the game is unchanged",{skip:NEED_HOOK},()=>{
 Sim.newGame(7);Sim.setBrain(null);Sim.advance(300);const d1=Sim.digest();
 Sim.newGame(7);Sim.advance(300);assert.equal(Sim.digest(),d1);
 Sim.newGame(7);const s=Sim.state().sims[0],cs=Sim.candidates(s);assert.ok(cs.length>0);
 cs.forEach(c=>{assert.equal(Sim.reason(s,c.id,c.o),null);assert.equal(c.o.id,c.obj);assert.notEqual(c.id,"work");});
 assert.equal(typeof Sim.score(s,cs[0].id,cs[0].o),"number");
 let calls=0;Sim.newGame(7);Sim.setBrain(()=>{calls++;return null;});Sim.advance(240);Sim.setBrain(null);assert.ok(calls>0,"the brain was never asked");});
test("brain.json, when it exists, is valid",{skip:!fs.existsSync(BJ)&&"no brain.json yet"},()=>{
 const j=JSON.parse(fs.readFileSync(BJ,"utf8"));assert.equal(j.version,1);assert.deepEqual(j.cfg,B.CFG);assert.equal(j.theta.length,B.off(B.CFG).total);assert.ok(j.theta.every(Number.isFinite));assert.equal(typeof j.adopt,"boolean");});
test("the brain files use no network, eval, storage, DOM or child processes",()=>{
 ["docs/world/lots/brain.js","tools/world_game/train_brain.js","tools/world_game/patch_sim_brain.js"].forEach(f=>{const src=fs.readFileSync(path.join(root,f),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  ["fetch(","XMLHttpRequest","eval(","localStorage","sessionStorage","document.","innerHTML","child_process","WebSocket"].forEach(w=>assert.ok(!src.includes(w),f+" uses "+w));});});
