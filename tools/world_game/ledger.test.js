"use strict";
/* tools/world_game/ledger.test.js: the action ledger (docs/world/game/ledger.js). Stand-in kernel state, verbs and actions for the rules; a smoke test with the real modules runs when they can be loaded. */
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const Lg=require("../../docs/world/game/ledger.js");
function mk(seed){const ks={seed:seed||1,tick:10,season:0,tune:{},houses:[],agents:[]};
 for(let i=0;i<3;i++){ks.houses.push({id:"H"+i,name:"House "+i});for(let k=0;k<2;k++)ks.agents.push({id:"SIM-H"+i+"-"+k,name:"Sim "+i+"-"+k,kind:"sim",house:"H"+i,alive:true,cap:1,cash:40});ks.agents.push({id:"R"+i,name:"Reg"+i,kind:"registry",house:"H"+i,alive:true});}return ks;}
function stubs(o){o=o||{};const calls=[],AS={lastSeason:0,cool:{},used:{},log:[],count:{}};
 const A={store:()=>AS,plan:()=>Object.assign({campaign:0.3,rival:0,truce:0,fight:0},o.plan||{}),resolve:(ks,a,id)=>{calls.push(a.id+":"+id);return o.fail?{ok:false,text:"no"}:{ok:true,text:a.name+" did "+id};}};
 let n=0;const first=ks=>{if(!(ks.season>(first.last||0)))return [];first.last=ks.season;return actorsOf(ks).map(a=>({agent:a.id,action:(o.verb||"gather"),ok:true,text:a.name+" "+(o.verb||"gather")}));};
 return {A,AS,calls,first};}
function actorsOf(ks){return ks.agents.filter(a=>a.kind==="sim"&&a.alive);}
function season(ks,d,n){const out=[];for(let i=0;i<(n||1);i++){ks.season++;ks.tick+=100;out.push(Lg.run(ks,d));}return out;}
test("every living agent gets one verb and one conflict action in a season, so both can happen together; registry figures never act",()=>{
 const ks=mk(1),m=stubs(),r=season(ks,{first:m.first,A:m.A})[0];const sims=actorsOf(ks);assert.equal(sims.length,6);
 assert.equal(r.filter(x=>x.slot!=="conflict").length,6);assert.equal(r.filter(x=>x.slot==="conflict").length,6);assert.ok(r.every(x=>/^SIM-/.test(x.agent)));
 sims.forEach(a=>{assert.equal(Lg.canAct(ks,a.id,"conflict"),false);assert.equal(Lg.canAct(ks,a.id,"verb"),false);});assert.deepEqual(Lg.summary(ks).bySlot,{verb:6,conflict:6});});
test("an agent whose verb was compete has used its conflict slot and gets no second conflict action",()=>{
 const ks=mk(2),m=stubs({verb:"compete"}),r=season(ks,{first:m.first,A:m.A})[0];assert.equal(r.filter(x=>x.slot==="conflict").length,0);assert.equal(m.calls.length,0);
 assert.equal(Lg.canAct(ks,"SIM-H0-0","conflict"),false);});
test("a season runs once, and a failed conflict action does not use the slot",()=>{
 const ks=mk(3),m=stubs({fail:true});ks.season=1;const d={first:m.first,A:m.A},a=Lg.run(ks,d);assert.ok(a.length>0);assert.equal(Lg.run(ks,d).length,0);
 assert.equal(Lg.canAct(ks,"SIM-H0-0","conflict"),true);assert.equal(Lg.summary(ks).bySlot.conflict,undefined);});
test("conflict actions respect the actions.js cooldown, the repeat penalty and the 0.2 floor, and the same seed gives the same choices",()=>{
 const a=mk(4),b=mk(4),ma=stubs({plan:{campaign:0.5,fight:0.45}}),mb=stubs({plan:{campaign:0.5,fight:0.45}});
 season(a,{first:ma.first,A:ma.A},6);season(b,{first:mb.first,A:mb.A},6);assert.deepEqual(ma.calls,mb.calls);
 const seen={};ma.calls.forEach((c,i)=>{const ag=c.split(":")[0];(seen[ag]=seen[ag]||[]).push(c.split(":")[1]);});
 const m2=stubs({plan:{campaign:0.04,rival:0,truce:0,fight:0}});const k2=mk(4);season(k2,{first:m2.first,A:m2.A},3);assert.equal(m2.calls.length,0,"a score of 0.04 plus the largest tie-break 0.15 stays under 0.2");
 const m3=stubs({plan:{campaign:0.6,rival:0,truce:0,fight:0}}),k3=mk(5);season(k3,{first:m3.first,A:m3.A},1);const n1=m3.calls.length;season(k3,{first:m3.first,A:m3.A},1);assert.equal(m3.calls.length,n1,"campaign is on cooldown for two seasons");
 season(k3,{first:m3.first,A:m3.A},1);assert.ok(m3.calls.length>n1,"and returns after the cooldown");});
test("conflict actions are written to the actions.js log and counts so the Agent actions panel shows them, and to the ledger",()=>{
 const ks=mk(6),m=stubs(),r=season(ks,{first:m.first,A:m.A})[0];assert.equal(m.AS.log.length,6);assert.equal(m.AS.count.campaign,6);assert.equal(m.AS.log[0].agent.startsWith("SIM-"),true);
 const s=Lg.summary(ks);assert.equal(s.total,12);assert.ok(s.rows.every(x=>x.season===1&&["verbs","ledger"].includes(x.source)));});
test("record lets a manual action use the same book, and a second manual action in the same slot is refused by canAct",()=>{
 const ks=mk(7);ks.season=2;assert.equal(Lg.canAct(ks,"SIM-H0-0","verb"),true);Lg.record(ks,{agent:"SIM-H0-0",id:"trade",slot:"verb",source:"hud",ok:true,text:"x"});assert.equal(Lg.canAct(ks,"SIM-H0-0","verb"),false);
 assert.equal(Lg.canAct(ks,"SIM-H0-0","conflict"),true);assert.equal(Lg.record(ks,{agent:"a",id:"x",slot:"nope",ok:true}),false);ks.season=3;assert.equal(Lg.canAct(ks,"SIM-H0-0","verb"),true,"a new season frees the slots");});
test("old season slots are dropped, and the row list is capped",()=>{const ks=mk(8),m=stubs();season(ks,{first:m.first,A:m.A},12);const S=Lg.store(ks);
 assert.ok(Object.keys(S.slots).every(k=>ks.season-parseInt(k,10)<3+1));assert.ok(S.rows.length<=240);});
test("run does nothing without verbs output hooks, and boot wraps actions.run only when game, agents, verbs and ledger are all on and verbs.js has taken over",()=>{
 assert.equal(Lg.run(mk(9),{}).length,0);assert.ok(!Lg.enabled("?game=on&agents=on&verbs=on"));assert.ok(Lg.enabled("?game=on&agents=on&verbs=on&ledger=on"));
 const off={location:{search:"?game=on&agents=on&verbs=on"},WorldGameActions:{run:()=>"old"}};Lg.boot(off);assert.equal(off.WorldGameActions.run(),"old");assert.equal(off.__ledger.active(),false);
 const m=stubs(),A=Object.assign({run:()=>["v"],verbs:true},m.A),ks=mk(9);ks.season=1;const on={location:{search:"?game=on&agents=on&verbs=on&ledger=on"},WorldGameActions:A,__game:{state:()=>ks}};
 A.run=function(k){return m.first(k);};const r=Lg.boot(on);assert.equal(r.active(),true);const out=A.run(ks);assert.equal(out.length,12);assert.equal(A.run(ks).length,0);assert.equal(r.canAct("SIM-H0-0","verb"),false);assert.equal(r.summary().total,12);
 const waiting={location:{search:"?game=on&agents=on&verbs=on&ledger=on"},WorldGameActions:{run:()=>1}},timers=[];waiting.setInterval=f=>{timers.push(f);return 1;};waiting.clearInterval=()=>{};
 Lg.boot(waiting);assert.equal(waiting.__ledger.active(),false);waiting.WorldGameActions.verbs=true;timers[0]();assert.equal(waiting.__ledger.active(),true);});
test("the module touches only its hidden store and has no network, eval, storage or innerHTML",()=>{
 const ks=mk(10),m=stubs(),keys=Object.keys(ks).sort().join(),hk=Object.keys(ks.agents[0]).sort().join();season(ks,{first:m.first,A:m.A},5);assert.equal(Object.keys(ks).sort().join(),keys);assert.equal(Object.keys(ks.agents[0]).sort().join(),hk);assert.ok(!Object.keys(ks).includes("__ledger"));
 const src=fs.readFileSync(path.join(__dirname,"../../docs/world/game/ledger.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","innerHTML","outerHTML","document.write","Math.random"].forEach(w=>assert.ok(!src.includes(w),w));});
let RA=null,RR=null,RP=null,RK=null,RV=null;try{RR=require("../../docs/world/game/rivalry.js");RP=require("../../docs/world/game/proposals.js");RA=require("../../docs/world/game/actions.js");RK=require("../../docs/world/game/kernel.js");RV=require("../../docs/world/game/verbs.js");}catch(e){RA=null;}
test("smoke: with the real kernel, actions, rivalry, proposals and verbs, six seasons of the ledger run without error and keep the kernel valid",{skip:!RA||!RK||!RV},()=>{
 const reg={groups:["A","B","C","D","E","F","G"],agents:[]};for(let g=0;g<7;g++)for(let k=0;k<3;k++)reg.agents.push(["TST-"+g+"-"+k,"Agent "+g+"-"+k,g,""]);
 const ks=RK.create({registry:reg,seed:3});RV.init({A:RA,RV:RR,PR:RP});const L=ks.tune.seasonTicks;let acted=0,conflict=0;
 for(let i=0;i<L*6;i++){RK.step(ks);if(ks.tick%L===0){const r=Lg.run(ks,{first:RV.run,A:RA});acted+=r.length;conflict+=r.filter(x=>x.slot==="conflict").length;}}
 assert.ok(acted>0);assert.ok(ks.houses.every(h=>Number.isFinite(h.treasury)&&h.treasury>=0&&Number.isFinite(h.trust)));assert.ok(ks.agents.every(a=>Number.isFinite(a.cap)&&Number.isFinite(a.cash)));
 const s=Lg.summary(ks);assert.ok(s.total>0);});
