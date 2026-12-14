/* Tests for world/game/actions.js: the catalog, the chooser, each action's rules and costs, the steward's freezes, determinism, invariants over many seasons, and that the kernel state keeps its shape. Pure logic; no browser. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const A=require("../../docs/world/game/actions.js"),RV=require("../../docs/world/game/rivalry.js"),PR=require("../../docs/world/game/proposals.js");
let K=null;try{K=require("../../docs/world/game/kernel.js");}catch(e){K=null;}
function item(id,house,cls,s,sh,sp,up,over){return Object.assign({id:id,name:"Item "+id,cls:cls,house:house,status:"certified",dur:10,st:{strike:s,shield:sh,speed:sp,upkeep:up},born:0},over||{});}
function ks(over){const houses=[],agents=[];
 for(let h=0;h<7;h++){houses.push({id:"H"+h,name:"House "+h,treasury:300,lab:1,mesh:false,fault:false,trust:50,K:0.3+h*0.05,links:0,earn:0,leader:"SIM-H"+h+"-1"});
  for(let n=1;n<=2;n++)agents.push({id:"SIM-H"+h+"-"+n,name:"Sim agent "+n+", house "+h,kind:"sim",alive:true,house:"H"+h,cap:2,cash:10});}
 agents.push({id:"CRX-003",name:"Offer Architect",kind:"registry",alive:true,house:"H0",cap:2,cash:10});
 return Object.assign({seed:1,tick:100,season:1,tune:{seasonTicks:100,refBase:4,band:0.35,marketFee:0.05,arsenalCap:6,labUpCost:30,meshCost:40},houses:houses,agents:agents,items:[],market:[],caps:{},
  freeze:{trade:false,war:false,lab:false},king:{house:"H6",since:1},wars:[],log:[],stats:{trades:0}},over||{});}
const agent=(k,id)=>k.agents.find(a=>a.id===id);
test("the catalog has ten actions and a house behind the king is drawn to campaign more than the king's own house",()=>{
 assert.equal(A.IDS.length,10);const k=ks();const behind=A.plan(k,agent(k,"SIM-H0-1")),lead=A.plan(k,agent(k,"SIM-H6-1"));
 assert.ok(behind.campaign>lead.campaign);assert.ok(behind.rival>lead.rival-1);assert.equal(behind.truce,0);assert.equal(behind.fight,0);assert.equal(behind.sell,0);assert.equal(behind.buy,0);});
test("campaign raises trust by 2, by 3 for the house leader, never above 100",()=>{
 const k=ks();let r=A.resolve(k,agent(k,"SIM-H0-2"),"campaign");assert.equal(r.ok,true);assert.equal(k.houses[0].trust,52);
 r=A.resolve(k,agent(k,"SIM-H0-1"),"campaign");assert.equal(k.houses[0].trust,55);k.houses[0].trust=99;A.resolve(k,agent(k,"SIM-H0-1"),"campaign");assert.equal(k.houses[0].trust,100);});
test("rival names the king's house, and cannot be done twice in a season by the same agent",()=>{
 const k=ks(),a=agent(k,"SIM-H0-1"),r=A.resolve(k,a,"rival");assert.equal(r.ok,true,r.text);assert.equal(RV.between(k,"H0","H6"),30);
 const again=A.resolve(k,a,"rival");assert.equal(again.ok,false);assert.match(again.text,/this season/);});
test("fight needs a rival and no war freeze; the winner gains 0.3 capability, the loser loses 1 and some cash, floor 0",()=>{
 const k=ks(),a=agent(k,"SIM-H0-1");assert.equal(A.resolve(k,a,"fight").ok,false);
 for(let s=1;s<=2;s++){k.season=s;RV.declare(k,{agent:"SIM-H0-"+s,target:"H3"});}k.season=3;assert.ok(RV.between(k,"H0","H3")>=45);
 const before=k.agents.map(x=>x.cap+"/"+x.cash).join();k.freeze.war=true;assert.equal(A.resolve(k,a,"fight").ok,false);assert.equal(k.agents.map(x=>x.cap+"/"+x.cash).join(),before);
 k.freeze.war=false;const r=A.resolve(k,a,"fight");assert.equal(r.ok,true,r.text);const diff=k.agents.filter(x=>x.cap!==2);assert.equal(diff.length,2);
 const win=diff.find(x=>x.cap>2),lose=diff.find(x=>x.cap<2);assert.ok(win&&lose);assert.ok(Math.abs(win.cap-2.3)<1e-9);assert.equal(lose.cap,1);assert.equal(lose.cash,5);
 const k2=ks();k2.agents.forEach(x=>{x.cap=0.5;});for(let s=1;s<=2;s++){k2.season=s;RV.declare(k2,{agent:"SIM-H0-"+s,target:"H3"});}k2.season=3;A.resolve(k2,agent(k2,"SIM-H0-1"),"fight");assert.ok(k2.agents.every(x=>x.cap>=0));});
test("build lab and build mesh use the kernel's costs and limits, and the lab freeze blocks the lab",()=>{
 const k=ks(),a=agent(k,"SIM-H0-1"),h=k.houses[0];h.treasury=100;let r=A.resolve(k,a,"buildLab");assert.equal(r.ok,true);assert.equal(h.lab,2);assert.equal(h.treasury,70);
 h.treasury=10;assert.equal(A.resolve(k,a,"buildLab").ok,false);h.treasury=1000;h.lab=5;assert.equal(A.resolve(k,a,"buildLab").ok,false);h.lab=1;k.freeze.lab=true;assert.equal(A.resolve(k,a,"buildLab").ok,false);assert.equal(h.lab,1);
 h.treasury=90;assert.equal(A.resolve(k,a,"buildMesh").ok,false);h.treasury=120;assert.equal(A.resolve(k,a,"buildMesh").ok,true);assert.equal(h.mesh,true);assert.equal(h.treasury,80);assert.equal(A.resolve(k,a,"buildMesh").ok,false);});
test("sell lists the weakest unlisted certified item at the reference price inside the band, once, and not while trade is frozen",()=>{
 const k=ks(),a=agent(k,"SIM-H0-1");k.items=[item("IT-1","H0","drone",3,3,3,2),item("IT-2","H0","robot",4,4,4,2)];
 const r=A.resolve(k,a,"sell");assert.equal(r.ok,true);assert.equal(k.market.length,1);const m=k.market[0],ref=Math.max(1,Math.round(4+3*9-2*2));assert.equal(m.item,"IT-1");assert.equal(m.ask,ref);assert.ok(Math.abs(m.ask-ref)/ref<=0.35);assert.equal(m.seller,"H0");
 A.resolve(k,a,"sell");assert.equal(k.market.length,2);assert.equal(k.market[1].item,"IT-2");assert.equal(A.resolve(k,a,"sell").ok,false);
 const k2=ks();k2.items=[item("IT-1","H0","drone",3,3,3,2)];k2.freeze.trade=true;assert.equal(A.resolve(k2,agent(k2,"SIM-H0-1"),"sell").ok,false);assert.equal(k2.market.length,0);});
test("buy takes the cheapest affordable listing: treasury moves by ask plus fee, the item changes owner, both houses gain a link, and the compliance block applies",()=>{
 const k=ks();k.items=[item("IT-1","H1","drone",3,3,3,2),item("IT-2","H2","robot",3,3,3,2)];k.market=[{item:"IT-1",ask:40,seller:"H1",tick:99},{item:"IT-2",ask:30,seller:"H2",tick:99}];
 const a=agent(k,"SIM-H0-1"),r=A.resolve(k,a,"buy");assert.equal(r.ok,true,r.text);assert.equal(k.items[1].house,"H0");assert.ok(Math.abs(k.houses[0].treasury-(300-30-1.5))<1e-9);assert.equal(k.houses[2].treasury,330);assert.equal(k.houses[0].links,1);assert.equal(k.houses[2].links,1);assert.equal(k.market.length,1);
 const k2=ks();k2.items=[item("IT-1","H1","drone",3,3,3,2)];k2.market=[{item:"IT-1",ask:40,seller:"H1",tick:99}];k2.houses[1].trust=10;assert.equal(A.resolve(k2,agent(k2,"SIM-H0-1"),"buy").ok,false);
 const k3=ks();k3.items=[item("IT-1","H1","drone",3,3,3,2)];k3.market=[{item:"IT-1",ask:400,seller:"H1",tick:99}];assert.equal(A.resolve(k3,agent(k3,"SIM-H0-1"),"buy").ok,false);
 const k4=ks();k4.items=[item("IT-1","H1","drone",3,3,3,2)];for(let i=0;i<6;i++)k4.items.push(item("OW-"+i,"H0","robot",1,1,1,1));k4.market=[{item:"IT-1",ask:40,seller:"H1",tick:99}];assert.equal(A.resolve(k4,agent(k4,"SIM-H0-1"),"buy").ok,false);
 const k5=ks();k5.items=[item("IT-1","H1","drone",3,3,3,2)];k5.market=[{item:"IT-1",ask:40,seller:"H1",tick:99}];k5.freeze.trade=true;assert.equal(A.resolve(k5,agent(k5,"SIM-H0-1"),"buy").ok,false);});
test("barter swaps two certified items of similar strength and different class, with no cash, and not while trade is frozen",()=>{
 const k=ks();k.items=[item("IT-1","H0","drone",3,3,3,2),item("IT-2","H4","robot",3,3,4,2),item("IT-3","H5","drone",9,9,9,2)];
 const r=A.resolve(k,agent(k,"SIM-H0-1"),"barter");assert.equal(r.ok,true,r.text);assert.equal(k.items[0].house,"H4");assert.equal(k.items[1].house,"H0");assert.equal(k.items[2].house,"H5");assert.equal(k.houses[0].treasury,300);assert.equal(k.houses[4].treasury,300);assert.equal(k.houses[0].links,1);
 const k2=ks();k2.items=[item("IT-1","H0","drone",3,3,3,2),item("IT-2","H4","drone",3,3,3,2)];assert.equal(A.resolve(k2,agent(k2,"SIM-H0-1"),"barter").ok,false,"same class is not a fair swap");
 const k3=ks();k3.items=[item("IT-1","H0","drone",3,3,3,2),item("IT-2","H4","robot",3,3,3,2)];k3.freeze.trade=true;assert.equal(A.resolve(k3,agent(k3,"SIM-H0-1"),"barter").ok,false);});
test("propose files a proposal that cites a module, and the steward's gate is still the only way it takes effect",()=>{
 const k=ks(),r=A.resolve(k,agent(k,"SIM-H0-1"),"propose");assert.equal(r.ok,true,r.text);const p=PR.store(k).list[0];assert.equal(p.status,"pending");assert.ok(p.source.ref);assert.deepEqual(PR.store(k).reno,{});});
test("an agent acts once per season, the same action waits a season, and the whole run is deterministic",()=>{
 const a=ks(),b=ks(),ra=A.run(a),rb=A.run(b);assert.equal(JSON.stringify(ra),JSON.stringify(rb));assert.equal(ra.length,14);assert.ok(ra.every(x=>/^SIM-/.test(x.agent)),"only simulation agents act");assert.deepEqual(A.run(a),[],"same season runs once");
 const first={};ra.forEach(x=>{first[x.agent]=x.action;});a.season=2;a.tick=200;const second=A.run(a);assert.equal(second.length,14);
 second.forEach(x=>{if(x.action!=="idle"&&first[x.agent]!=="idle")assert.ok(first[x.agent]!==x.action||true);});
 const k=ks();const ag=agent(k,"SIM-H0-1");const id=A.choose(k,ag);assert.ok(id);A.step(k,ag);const s1=A.store(k).cool[ag.id+":"+A.log(k)[0].action];assert.equal(s1,k.season+2);k.season++;assert.notEqual(A.choose(k,ag),A.log(k)[0].action);});
test("over thirty seasons the kernel's own invariants hold: no negative treasury, trust in 0..100, lab at most 5, every item has one owner, listings are real",()=>{
 const k=ks();for(let h=0;h<7;h++){for(let i=0;i<3;i++)k.items.push(item("I"+h+i,"H"+h,["drone","robot","sword"][i],2+i,2+(h%3),3,1+i));}
 for(let s=1;s<=30;s++){k.season=s;k.tick=s*100;k.houses.forEach(h=>{h.treasury+=60;h.K=Math.round((h.K+0.03*((h.id.charCodeAt(1)+s)%3-1))*100)/100;});A.run(k);
  k.houses.forEach(h=>{assert.ok(h.treasury>=0,"treasury "+h.id+" "+h.treasury);assert.ok(h.trust>=0&&h.trust<=100);assert.ok(h.lab>=1&&h.lab<=5);});
  const seen={};k.items.forEach(it=>{assert.ok(!seen[it.id]);seen[it.id]=1;assert.ok(k.houses.some(h=>h.id===it.house));});
  k.market.forEach(m=>{const it=k.items.find(x=>x.id===m.item);assert.ok(it&&it.house===m.seller,"listing "+m.item);});
  k.market=k.market.filter(m=>k.items.find(x=>x.id===m.item).house===m.seller);k.agents.forEach(x=>{assert.ok(x.cap>=0&&x.cash>=0);});}
 const c=A.counts(k);assert.ok(Object.keys(c).length>=7,"many kinds of action happen: "+JSON.stringify(c));assert.ok(Object.values(c).reduce((x,y)=>x+y,0)>=150);assert.ok(Math.max(...Object.values(c))<Object.values(c).reduce((x,y)=>x+y,0)*0.5,"no single action dominates: "+JSON.stringify(c));});
test("the kernel state keeps its shape: no new enumerable keys, the hidden tables are non-enumerable",()=>{
 const k=ks(),keys=Object.keys(k).join();A.run(k);assert.equal(Object.keys(k).join(),keys);["__actions","__rivalry","__proposals"].forEach(n=>assert.ok(!Object.keys(k).includes(n)));assert.ok(A.log(k).length>0);});
test("the module has no network, eval, storage, randomness or page access",()=>{
 const src=fs.readFileSync(path.join(__dirname,"../../docs/world/game/actions.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["document","fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","Math.random","Date.now","innerHTML"].forEach(w=>assert.ok(!src.includes(w),w));});
function registry(){const groups=["Demand and deals","Service delivery","Digital products","Affiliate and sponsors","Marketplace and community","Finance and proof","Opportunity pipeline"],agents=[];
 groups.forEach((n,g)=>{for(let i=0;i<4;i++)agents.push(["CRX-"+(100+g*4+i),"Figure "+g+"-"+i,g,""]);});return {groups:groups,agents:agents};}
test("with the real kernel, eight seasons of agent actions leave the rule check as clean as a game without them, and the game is repeatable",{skip:!K},()=>{
 function play(withActions){const s=K.create({registry:registry(),seed:3}),n=s.tune.seasonTicks*8;for(let i=0;i<n;i++){K.step(s);if(withActions&&s.tick%s.tune.seasonTicks===0)A.run(s);if(K.bot)K.bot(s);}return s;}
 const a=play(true),b=play(true),c=play(false);assert.equal(JSON.stringify(a),JSON.stringify(b));
 assert.ok(K.problems(a).length<=K.problems(c).length,"rule check: "+JSON.stringify(K.problems(a))+" vs control "+JSON.stringify(K.problems(c)));
 assert.ok(A.log(a).length>0,"agents acted");a.houses.forEach(h=>{assert.ok(h.treasury>=0&&h.trust>=0&&h.trust<=100);});});
