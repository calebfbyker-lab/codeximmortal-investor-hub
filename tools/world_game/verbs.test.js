"use strict";
/* tools/world_game/verbs.test.js: the verb catalog v2 (docs/world/game/verbs.js). Stand-in kernel state and stand-in actions, rivalry, proposals and government modules for the rules;
   a smoke test with the real modules runs when they can be loaded. */
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const V=require("../../docs/world/game/verbs.js");
function mk(seed){const n=7,ks={seed:seed||1,tick:10,season:0,tune:{startTreasury:100,income:2,trainCost:3,designCost:4,labUpCost:40,meshCost:60},houses:[],agents:[],items:[],market:[],king:{house:null,since:0},freeze:{trade:false,war:false,lab:false},stats:{trades:0,deaths:0}};
 for(let i=0;i<n;i++){ks.houses.push({id:"H"+i,name:"House "+i,leader:"R"+i,treasury:100+i*10,lab:1,mesh:false,trust:50,K:0.3+i*0.05,links:0});
  ks.agents.push({id:"R"+i,name:"Reg"+i,kind:"registry",house:"H"+i,role:"citizen",alive:true,cap:2,cash:30});
  for(let k=0;k<2;k++)ks.agents.push({id:"SIM-H"+i+"-"+k,name:"Sim "+i+"-"+k,kind:"sim",house:"H"+i,role:"citizen",alive:true,cap:1,cash:40});}return ks;}
function stubs(o){o=o||{};const calls=[],props=[],A={store:ks=>{if(!ks.__a)Object.defineProperty(ks,"__a",{value:{lastSeason:0,cool:{},used:{},log:[],count:{}},enumerable:false,writable:true});return ks.__a;},plan:(ks,a)=>Object.assign({campaign:0,rival:0,truce:0,fight:0,buildLab:0,buildMesh:0,sell:0,buy:0,barter:0,propose:0.3},o.plan||{}),
  resolve:(ks,a,id)=>{calls.push(a.id+":"+id);return {ok:true,text:a.name+" did "+id};},run:()=>["old"]};
 const rv={list:()=>o.rivals||[],observe(){this.o=(this.o||0)+1;},fade(){this.f=(this.f||0)+1;}};
 const PR={CATALOG:[{ref:"CRX-1"}],NAMES:{council:"Council hall",market:"Marketplace",yard:"Workshop Yard",war:"War memorial"},propose:(ks,req)=>{props.push(req);return o.refuse?{ok:false,reason:"closed"}:{ok:true};}};
 const g={mandate:o.mandate||null,allies:{},ministers:o.ministers||{}},Gov={store:()=>g,summary:()=>o.noGov?{king:"none"}:{king:"House 3",mandate:g.mandate,index:61.5,treasury:12}};
 V.init({A:A,RV:rv,PR:o.noPR?null:PR,Gov:Gov});return {A,rv,PR,Gov,g,calls,props};}
function season(ks,n){const out=[];for(let i=0;i<(n||1);i++){ks.season++;ks.tick+=100;out.push(V.run(ks));}return out;}
test("every living simulation agent takes exactly one verb per season, registry figures never act, and a season is only run once",()=>{
 const ks=mk(1);stubs();const r=season(ks)[0];assert.equal(r.length,14);assert.ok(r.every(x=>/^SIM-/.test(x.agent)));assert.ok(r.every(x=>V.IDS.includes(x.action)||x.action==="idle"));
 assert.equal(V.run(ks).length,0);ks.agents.find(a=>a.id==="SIM-H0-0").alive=false;const r2=season(ks)[0];assert.equal(r2.length,13);});
test("the same seed gives the same verbs, and an agent never repeats the verb it used last season",()=>{
 const a=mk(4),b=mk(4);stubs();season(a,6);const la=JSON.stringify(V.log(a));stubs();season(b,6);assert.equal(JSON.stringify(V.log(b)),la);
 const ks=mk(5);stubs();const seen={};for(let s=0;s<8;s++){season(ks)[0].forEach(x=>{if(x.action==="idle")return;if(seen[x.agent]&&seen[x.agent].s===ks.season-1)assert.notEqual(seen[x.agent].a,x.action);seen[x.agent]={a:x.action,s:ks.season};});}});
test("gather: a poor house gets cash, then evidence up to 12, then compute slots up to 2, and never more",()=>{
 const ks=mk(2);stubs();const a=ks.agents.find(x=>x.kind==="sim"&&x.house==="H0"),h=ks.houses[0];h.treasury=10;ks.season=1;const t0=h.treasury;let r=V.resolve(ks,a,"gather");assert.ok(r.ok&&h.treasury>t0&&/cash/.test(r.text));
 h.treasury=100;const S=V.store(ks);for(let i=0;i<9;i++)V.resolve(ks,a,"gather");assert.equal(S.e.H0,V.EV_MAX);assert.equal(S.c.H0,V.C_MAX);for(let i=0;i<5;i++)V.resolve(ks,a,"gather");assert.ok(S.e.H0<=V.EV_MAX&&S.c.H0<=V.C_MAX);S.e.H0=11;S.c.H0=V.C_MAX;V.resolve(ks,a,"gather");assert.equal(S.e.H0,V.EV_MAX,"11 plus 2 stops at the cap");});
test("train needs a compute slot and a budget, costs the house treasury, lifts every actor of the house by 0.3, and at most 2 programmes run in the city per season",()=>{
 const ks=mk(3);stubs();const S=V.store(ks);ks.season=1;const a=h=>ks.agents.find(x=>x.kind==="sim"&&x.house===h);
 assert.equal(V.resolve(ks,a("H0"),"train").ok,false,"no compute");S.c.H0=1;S.c.H1=1;S.c.H2=1;const h0=ks.houses[0],t0=h0.treasury,caps=ks.agents.filter(x=>x.house==="H0").map(x=>x.cap);
 const r=V.resolve(ks,a("H0"),"train");assert.ok(r.ok);assert.ok(h0.treasury<t0);ks.agents.filter(x=>x.house==="H0").forEach((x,i)=>assert.ok(Math.abs(x.cap-caps[i]-0.3)<1e-9));assert.equal(S.c.H0,0);
 assert.ok(V.resolve(ks,a("H1"),"train").ok);assert.equal(V.resolve(ks,a("H2"),"train").ok,false,"city limit of "+V.TRAIN_CAP);season(ks);assert.equal(S.trains,0,"the counter resets each season");});
test("renovate and create cost evidence, go to the steward as proposals of the right type, and fail without proposals or evidence",()=>{
 const ks=mk(6),m=stubs();ks.season=1;const S=V.store(ks),a=ks.agents.find(x=>x.kind==="sim"&&x.house==="H0");assert.equal(V.resolve(ks,a,"renovate").ok,false);S.e.H0=5;
 let r=V.resolve(ks,a,"renovate");assert.ok(r.ok);assert.equal(m.props[0].change.type,"renovate");assert.equal(S.e.H0,3);assert.equal(S.renov.H0,1);
 r=V.resolve(ks,a,"create");assert.ok(r.ok);assert.equal(m.props[1].change.type,"build");assert.equal(m.props[1].target.id,"yard");assert.ok(/synthetic-only/.test(m.props[1].change.summary));assert.equal(S.e.H0,0);assert.equal(V.resolve(ks,a,"create").ok,false);
 const k2=mk(6),m2=stubs({refuse:true});k2.season=1;V.store(k2).e.H0=9;const a2=k2.agents.find(x=>x.kind==="sim"&&x.house==="H0");assert.equal(V.resolve(k2,a2,"renovate").ok,false);assert.equal(V.store(k2).e.H0,9,"no evidence spent on a refused proposal");
 const k3=mk(6);stubs({noPR:true});k3.season=1;V.store(k3).e.H0=9;assert.equal(V.resolve(k3,k3.agents.find(x=>x.kind==="sim"),"create").ok,false);});
test("ally stores a 4-season pact in the government store, adds 1 trust and 1 link to both, and skips rivals and busy houses",()=>{
 const ks=mk(7),m=stubs({rivals:[{a:"H6",b:"H0",intensity:50}]});ks.season=2;const a=ks.agents.find(x=>x.kind==="sim"&&x.house==="H0"),t0=ks.houses[0].trust;
 const r=V.resolve(ks,a,"ally");assert.ok(r.ok);const k=Object.keys(m.g.allies)[0];assert.ok(k.split("|").includes("H0"));assert.ok(!k.includes("H6"),"not the rival");assert.equal(m.g.allies[k],2+V.ALLY_LEN);assert.equal(ks.houses[0].trust,t0+1);
 assert.equal(V.resolve(ks,a,"ally").ok,false,"already allied");});
test("invest moves cash from the agent to its house without creating value, and refuses a poor agent",()=>{
 const ks=mk(8);stubs();const a=ks.agents.find(x=>x.kind==="sim"&&x.house==="H1"),h=ks.houses[1],tot=a.cash+h.treasury;ks.season=1;assert.ok(V.resolve(ks,a,"invest").ok);assert.equal(a.cash+h.treasury,tot);assert.ok(a.cash>=5);
 a.cash=6;assert.equal(V.resolve(ks,a,"invest").ok,false);});
test("build, trade and compete delegate to actions.js with the best-scoring old verb, and do nothing when no old verb is possible",()=>{
 const ks=mk(9),m=stubs({plan:{buildMesh:0.4,buy:0.5,sell:0.2,fight:0.6,rival:0.3}});ks.season=1;const a=ks.agents.find(x=>x.kind==="sim");
 V.resolve(ks,a,"build");V.resolve(ks,a,"trade");V.resolve(ks,a,"compete");assert.deepEqual(m.calls.map(c=>c.split(":")[1]),["buildMesh","buy","fight"]);
 const k2=mk(9),m2=stubs();k2.season=1;assert.equal(V.resolve(k2,k2.agents.find(x=>x.kind==="sim"),"trade").ok,false);assert.equal(V.resolve(k2,k2.agents.find(x=>x.kind==="sim"),"compete").ok,false);assert.equal(m2.calls.length,0);});
test("report is chosen only for the King's house or a minister, once a season, and states the King and the index",()=>{
 const ks=mk(10),m=stubs({ministers:{treasury:"H4"}});ks.season=1;ks.king={house:"H3",since:1};const first=h=>ks.agents.find(x=>x.kind==="sim"&&x.house===h);
 assert.ok(V.plan(ks,first("H3")).report>0);assert.ok(V.plan(ks,first("H4")).report>0);assert.equal(V.plan(ks,first("H0")).report,0);assert.equal(V.plan(ks,ks.agents.filter(x=>x.kind==="sim"&&x.house==="H3")[1]).report,0);
 const r=V.resolve(ks,first("H3"),"report");assert.ok(/King House 3/.test(r.text)&&/61.5/.test(r.text));assert.equal(V.plan(ks,first("H3")).report,0,"once a season");
 const k2=mk(10);stubs({noGov:true});k2.season=1;assert.ok(/3 trades|houses/.test(V.resolve(k2,k2.agents.find(x=>x.kind==="sim"),"report").text));});
test("the King's mandate lifts matching verbs: a learning mandate favours train, a trade mandate favours trade",()=>{
 const sc=(mand)=>{const ks=mk(11),m=stubs({mandate:mand,plan:{buy:0.3}});ks.season=1;const S=V.store(ks);S.c.H0=1;S.e.H0=4;const a=ks.agents.find(x=>x.kind==="sim"&&x.house==="H0");return V.plan(ks,a);};
 const l=sc("learning"),t=sc("trade"),n=sc(null);assert.ok(l.train>n.train);assert.ok(t.trade>n.trade);assert.equal(l.trade,n.trade);});
test("verbs write to the actions.js log and counts so the Agent actions panel shows them, and run() also advances rivalry once per season",()=>{
 const ks=mk(12),m=stubs();season(ks,2);const AS=m.A.store(ks);assert.ok(AS.log.length>0&&AS.log.length===V.log(ks).length);const tot=Object.values(AS.count).reduce((a,b)=>a+b,0);assert.equal(tot,Object.values(V.counts(ks)).reduce((a,b)=>a+b,0));
 assert.equal(m.rv.o,2);assert.equal(m.rv.f,2);assert.equal(AS.lastSeason,2);});
test("boot replaces actions.run with the verb catalog only when game, agents and verbs are all on",()=>{
 assert.ok(!V.enabled("?game=on&agents=on"));assert.ok(!V.enabled("?game=on&verbs=on"));assert.ok(V.enabled("?game=on&agents=on&verbs=on"));
 const off={location:{search:"?game=on&agents=on"},WorldGameActions:{run:()=>"old"}};V.boot(off);assert.equal(off.WorldGameActions.run(),"old");
 const A={run:()=>"old",store:ks=>({lastSeason:0,log:[],count:{}}),plan:()=>({})},on={location:{search:"?game=on&agents=on&verbs=on"},WorldGameActions:A,WorldGameRivalry:{list:()=>[]},WorldGameProposals:null};
 const r=V.boot(on);assert.equal(r.active(),true);const ks=mk(13);ks.season=1;const out=A.run(ks);assert.equal(out.length,14);assert.notEqual(out[0],"old");});
test("the module touches only kernel-owned fields and its hidden store, and has no network, eval, storage or innerHTML",()=>{
 const ks=mk(14);stubs();const keys=Object.keys(ks).sort().join(),hk=Object.keys(ks.houses[0]).sort().join();season(ks,5);assert.equal(Object.keys(ks).sort().join(),keys);assert.equal(Object.keys(ks.houses[0]).sort().join(),hk);assert.ok(!Object.keys(ks).includes("__verbs"));
 const src=fs.readFileSync(path.join(__dirname,"../../docs/world/game/verbs.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","innerHTML","outerHTML","document.write"].forEach(w=>assert.ok(!src.includes(w),w));});
let RA=null,RR=null,RP=null,RK=null;try{RR=require("../../docs/world/game/rivalry.js");RP=require("../../docs/world/game/proposals.js");RA=require("../../docs/world/game/actions.js");RK=require("../../docs/world/game/kernel.js");}catch(e){RA=null;}
test("smoke: with the real kernel, actions, rivalry and proposals, six seasons of verbs run without error and keep the kernel valid",{skip:!RA||!RK},()=>{
 const reg={groups:["A","B","C","D","E","F","G"],agents:[]};for(let g=0;g<7;g++)for(let k=0;k<3;k++)reg.agents.push(["TST-"+g+"-"+k,"Agent "+g+"-"+k,g,""]);
 const ks=RK.create({registry:reg,seed:3});V.init({A:RA,RV:RR,PR:RP});const L=ks.tune.seasonTicks;let acted=0;
 for(let i=0;i<L*6;i++){RK.step(ks);if(ks.tick%L===0)acted+=V.run(ks).length;}
 assert.ok(acted>0);assert.ok(ks.houses.every(h=>Number.isFinite(h.treasury)&&h.treasury>=0&&Number.isFinite(h.trust))); assert.ok(ks.agents.every(a=>Number.isFinite(a.cap)&&Number.isFinite(a.cash)));assert.ok(Object.keys(V.counts(ks)).every(k=>V.IDS.includes(k)||RA.IDS.includes(k)));});
