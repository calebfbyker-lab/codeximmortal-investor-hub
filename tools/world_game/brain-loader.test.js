"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const Sim=require("../../docs/world/lots/sim.js"),Brain=require("../../docs/world/lots/brain.js"),Loader=require("../../docs/world/lots/brain-loader.js"),P=require("./patch_brain_page.js");
const root=path.join(__dirname,"..",".."),BJ=path.join(root,"docs","world","lots","brain.json"),N=Brain.off(Brain.CFG).total;
function good(){return {version:1,adopt:true,cfg:JSON.parse(JSON.stringify(Brain.CFG)),theta:new Array(N).fill(0),eval:{net:1,utility:.5}};}
test("a well-formed adopted file passes the check",()=>{assert.equal(Loader.check(Brain,good()),null);});
test("each kind of bad file is refused with a reason",()=>{
 assert.equal(Loader.check(Brain,null),"not an object");
 const a=good();a.adopt=false;assert.equal(Loader.check(Brain,a),"not adopted");
 const v=good();v.version=2;assert.equal(Loader.check(Brain,v),"unsupported version");
 const c=good();c.cfg.d=8;assert.equal(Loader.check(Brain,c),"config mismatch");
 const s=good();s.theta.pop();assert.equal(Loader.check(Brain,s),"weight count mismatch");
 const b=good();b.theta[5]=null;assert.match(Loader.check(Brain,b),/bad weight/);
 const w=good();w.theta[7]=Infinity;assert.match(Loader.check(Brain,w),/bad weight/);});
test("a refused file leaves the sim without a brain and an accepted one sets it",()=>{
 const calls=[],fake={setBrain:f=>calls.push(f),candidates(){}},bad=good();bad.adopt=false;
 assert.equal(Loader.apply(fake,Brain,bad).ok,false);assert.equal(calls.length,0);
 assert.equal(Loader.apply(fake,Brain,good()).ok,true);assert.equal(calls.length,1);
 assert.equal(Loader.apply({},Brain,good()).ok,false);});
test("install does nothing without ?brain=on and applies the file with it",async()=>{
 let set=null;const sim2={setBrain:f=>{set=f;},candidates(){}},mk=search=>({location:{search:search},LotsSim:sim2,LotsBrain:Brain,console:{info(){}}});
 assert.equal(Loader.install(mk("?game=on"),()=>{throw new Error("fetch must not run");}),null);
 const st=Loader.install(mk("?game=on&brain=on"),()=>Promise.resolve({ok:true,json:()=>Promise.resolve(good())}));
 assert.equal(st.status,"loading");await new Promise(r=>setTimeout(r,0));await new Promise(r=>setTimeout(r,0));
 assert.equal(st.status,"on");assert.equal(typeof set,"function");});
test("with the real brain.json, a one-day game stays rule-clean and repeats exactly",{skip:!fs.existsSync(BJ)&&"no brain.json"},()=>{
 const j=JSON.parse(fs.readFileSync(BJ,"utf8"));
 function run(){Sim.newGame(1000);const r=Loader.apply(Sim,Brain,j);assert.ok(r.ok,r.why);Sim.advance(1440);const d=Sim.digest();
  Sim.state().sims.forEach(s=>{assert.ok(s.mood>=0&&s.mood<=100);Sim.NK.forEach(k=>assert.ok(s.needs[k]>=0&&s.needs[k]<=100));});Sim.setBrain(null);return d;}
 assert.equal(run(),run());});
test("the loader uses no eval, storage, DOM writes or sockets, and fetches only brain.json",()=>{
 const src=fs.readFileSync(path.join(root,"docs","world","lots","brain-loader.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["eval(","localStorage","sessionStorage","document.","innerHTML","XMLHttpRequest","WebSocket","child_process"].forEach(w=>assert.ok(!src.includes(w),"uses "+w));
 assert.deepEqual(src.match(/world\/lots\/[a-z.\-]+/g),["world/lots/brain.json"]);});
test("the page patcher inserts the loader once and refuses a missing anchor",()=>{
 const r=P.patch("<body>\n"+P.BEFORE+"\n</body>");assert.ok(r.changed&&r.html.includes("brain-loader.js"));
 assert.equal(P.patch(r.html).changed,false);assert.ok(P.patch("<body></body>").error);});
