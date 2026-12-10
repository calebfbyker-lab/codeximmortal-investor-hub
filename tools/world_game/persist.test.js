"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const SRC=path.join(__dirname,"../../docs/world/game/persist.js"),P=require(SRC);
function mem(){const m={};return {m,getItem:k=>(k in m?m[k]:null),setItem:(k,v)=>{m[k]=String(v);},removeItem:k=>{delete m[k];}};}
const FAKE={create:o=>({seed:o.seed,tick:0,x:o.seed,acts:[],bad:false}),
 step:s=>{s.tick++;s.x=(s.x*31+s.tick)%1000003;},
 act:(s,a)=>{if(a.type==="nope")return {ok:false,reason:"no"};s.acts.push(a.type+"@"+s.tick);s.x+=7;if(a.type==="poison")s.bad=true;return {ok:true};},
 problems:s=>s.bad?["poisoned"]:[]};
function mk(store,extra){return P.session(Object.assign({game:FAKE,seed:4,tune:{a:1},registry:{h:[1,2]},store:store},extra||{}));}
function play(sess,s,n,acts){for(let i=0;i<n;i++){if(acts[s.tick]){const a=acts[s.tick];const r=FAKE.act(s,a);if(!(r&&r.ok===false))sess.note(s,a);}FAKE.step(s);}}
test("save then load rebuilds the same game, including actions",()=>{
  const st=mem(),a=mk(st),s=FAKE.create({seed:4});play(a,s,60,{5:{type:"freeze"},20:{type:"nope"},40:{type:"grant",n:2}});
  const r=a.save(s);assert.equal(r.ok,true);assert.ok(r.chars<2000);
  const b=mk(st),l=b.load();assert.equal(l.ok,true);assert.deepEqual(l.state,s);assert.equal(l.tick,60);});
test("an action made on the final tick is kept",()=>{
  const st=mem(),a=mk(st),s=FAKE.create({seed:4});play(a,s,10,{});FAKE.act(s,{type:"late"});a.note(s,{type:"late"});a.save(s);
  const l=mk(st).load();assert.equal(l.ok,true);assert.deepEqual(l.state,s);});
test("a different seed, registry or tuning is refused",()=>{
  const st=mem(),a=mk(st),s=FAKE.create({seed:4});play(a,s,5,{});a.save(s);
  assert.match(mk(st,{seed:9}).load().reason,/seed 4/);
  assert.match(mk(st,{registry:{h:[1,3]}}).load().reason,/registry/);
  assert.match(mk(st,{tune:{a:2}}).load().reason,/tuning/);});
test("damaged, edited or foreign data is refused, never thrown",()=>{
  const st=mem(),a=mk(st),s=FAKE.create({seed:4});play(a,s,5,{});a.save(s);const raw=st.m[P.KEY];
  const bad=[raw.replace("\\\"tick\\\":5","\\\"tick\\\":6"),"{not json","null","[]",JSON.stringify({d:"{}",c:"0"}),JSON.stringify({d:5,c:"x"})];
  for(const t of bad){st.m[P.KEY]=t;const l=mk(st).load();assert.equal(l.ok,false);assert.match(l.reason,/damaged|version/);}
  assert.equal(mk(mem()).load().reason,"no saved game");});
test("a replay that disagrees with the rules is refused",()=>{
  const st=mem(),a=mk(st),s=FAKE.create({seed:4});play(a,s,3,{});a.note({tick:2},{type:"nope"});a.save(s);
  assert.match(mk(st).load().reason,/disagreed/);});
test("a game that fails the rule check after loading is discarded",()=>{
  const st=mem(),a=mk(st),s=FAKE.create({seed:4});play(a,s,3,{1:{type:"poison"}});a.save(s);
  assert.match(mk(st).load().reason,/rule check failed/);});
test("full or missing storage returns a reason and does not throw",()=>{
  const full={getItem:()=>null,setItem:()=>{const e=new Error("x");e.name="QuotaExceededError";throw e;},removeItem(){}};
  const s=FAKE.create({seed:4});assert.equal(mk(full).save(s).reason,"browser storage is full");
  assert.equal(mk(null).save(s).ok,false);assert.equal(mk(null).load().ok,false);assert.equal(mk(null).has(),false);
  const angry={getItem(){throw new Error("no");},setItem(){throw new Error("no");},removeItem(){throw new Error("no");}};
  assert.equal(mk(angry).has(),false);assert.equal(mk(angry).load().ok,false);assert.equal(mk(angry).save(s).ok,false);mk(angry).forget();});
test("too many actions refuses to save instead of saving a wrong game",()=>{
  const a=mk(mem()),s=FAKE.create({seed:4});for(let i=0;i<P.MAX_ACTIONS+1;i++)a.note(s,{type:"t"});
  assert.equal(a.save(s).reason,"too many steward actions to save");a.clear();assert.equal(a.save(s).ok,true);});
test("forget removes the save, clear also forgets the action list",()=>{
  const st=mem(),a=mk(st),s=FAKE.create({seed:4});play(a,s,4,{2:{type:"x"}});a.save(s);assert.equal(a.has(),true);a.forget();assert.equal(a.has(),false);
  a.clear();a.save(s);const l=mk(st).load();assert.equal(l.ok,true);assert.deepEqual(l.state.acts,[]);});
test("with the real kernel, a saved and reloaded game matches (runs only where the kernel file exists)",t=>{
  let G,REG,T;try{G=require("../../docs/world/game/kernel.js");REG=require("../../docs/crx-agents.json");T=require("../../docs/world/game/tuning.js");}catch(e){t.skip("kernel not present");return;}
  const st=mem(),sess=P.session({game:G,seed:3,tune:{},registry:REG,store:st}),s=G.create({seed:3,registry:REG,tune:{}});
  const act=a=>{const r=G.act(s,a);if(!(r&&r.ok===false))sess.note(s,a);};
  for(let i=0;i<400;i++){if(s.tick===40)act({type:"freeze",what:"trade",on:true});if(s.tick===90)act({type:"freeze",what:"trade",on:false});if(s.tick===150)act({type:"grantWar",wars:2,seasons:1,profile:"restrictive"});G.step(s);}
  assert.equal(sess.save(s).ok,true);const l=P.session({game:G,seed:3,tune:{},registry:REG,store:st}).load();
  assert.equal(l.ok,true,l.reason);assert.equal(JSON.stringify(l.state),JSON.stringify(s));});
test("this is the only game file that names browser storage, and it has no network, eval or markup injection",()=>{
  const src=fs.readFileSync(SRC,"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  ["innerHTML","eval(","new Function","fetch(","XMLHttpRequest","document.cookie","document.write","Math.random","Date.now"].forEach(w=>assert.ok(!src.includes(w),w));
  assert.ok(src.includes("localStorage"));
  for(const f of ["panel.js","kernel.js","city3d.js","v1api.js","learn.js","tuning.js","autopilot.js"]){const p=path.join(__dirname,"../../docs/world/game",f);if(fs.existsSync(p))assert.ok(!fs.readFileSync(p,"utf8").replace(/\/\*[\s\S]*?\*\//,"").includes("localStorage"),f);}});
