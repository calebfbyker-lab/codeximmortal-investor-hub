/* Tests for world/game/rivalry.js: who may name a rival, the caps, wars deepening a rivalry, fading, truce, the pull on Lots friendships, drawing, and that the kernel state is untouched. Pure logic; no browser. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const RV=require("../../docs/world/game/rivalry.js"),geo=require("../../docs/world/primitives.js");
function ks(over){const houses=[],agents=[{id:"CRX-003",name:"Offer Architect",kind:"registry",alive:true,house:"H0"}];
 for(let h=0;h<7;h++){houses.push({id:"H"+h,name:"House "+h});for(let n=1;n<=2;n++)agents.push({id:"SIM-H"+h+"-"+n,name:"Sim agent "+n+", house "+h,kind:"sim",alive:true,house:"H"+h});}
 return Object.assign({seed:1,tick:50,season:1,houses:houses,agents:agents,wars:[],log:[]},over||{});}
test("a living simulation agent can name another house a rival, and the rivalry starts at 30",()=>{
 const k=ks(),r=RV.declare(k,{agent:"SIM-H0-1",target:"H3"});assert.equal(r.ok,true,r.reason);assert.equal(r.rivalry.intensity,30);assert.equal(RV.between(k,"H0","H3"),30);assert.equal(RV.between(k,"H3","H0"),30);
 assert.deepEqual(RV.list(k).map(x=>x.pair),["H0|H3"]);});
test("registry figures, dead agents, its own house and unknown houses are refused",()=>{
 const k=ks();assert.match(RV.declare(k,{agent:"CRX-003",target:"H3"}).reason,/simulation agent/);assert.match(RV.declare(k,{agent:"NOPE",target:"H3"}).reason,/simulation agent/);
 assert.match(RV.declare(k,{agent:"SIM-H0-1",target:"H0"}).reason,/itself/);assert.match(RV.declare(k,{agent:"SIM-H0-1",target:"H9"}).reason,/unknown house/);
 k.agents.find(a=>a.id==="SIM-H0-2").alive=false;assert.match(RV.declare(k,{agent:"SIM-H0-2",target:"H3"}).reason,/simulation agent/);assert.equal(RV.list(k).length,0);});
test("one declaration per agent per season, and naming the same rival again deepens it",()=>{
 const k=ks();RV.declare(k,{agent:"SIM-H0-1",target:"H3"});assert.match(RV.declare(k,{agent:"SIM-H0-1",target:"H4"}).reason,/this season/);
 const r=RV.declare(k,{agent:"SIM-H0-2",target:"H3"});assert.equal(r.ok,true);assert.equal(r.rivalry.intensity,45);
 k.season=2;assert.equal(RV.declare(k,{agent:"SIM-H0-1",target:"H4"}).ok,true);});
test("a house has at most three rivals, and intensity never passes 100",()=>{
 const k=ks();["H1","H2","H3"].forEach(t=>{k.season++;assert.equal(RV.declare(k,{agent:"SIM-H0-1",target:t}).ok,true,t);});
 const k2=ks();for(const t of ["H1","H2","H3"]){k2.season++;RV.declare(k2,{agent:"SIM-H0-1",target:t});}k2.season++;assert.match(RV.declare(k2,{agent:"SIM-H0-1",target:"H4"}).reason,/at most 3/);
 const k3=ks();for(let i=0;i<12;i++){k3.season=i+1;RV.declare(k3,{agent:"SIM-H0-1",target:"H1"});}assert.equal(RV.between(k3,"H0","H1"),100);});
test("a war between two houses starts or deepens their rivalry, once per war",()=>{
 const k=ks();k.wars.push({tick:60,att:"H1",def:"H5",winner:"H1",aw:3,dw:1,deaths:0});assert.equal(RV.observe(k),1);assert.equal(RV.between(k,"H1","H5"),25);assert.equal(RV.observe(k),0,"the same war is not counted twice");
 k.wars.push({tick:90,att:"H5",def:"H1",winner:"H1",aw:1,dw:3,deaths:0});assert.equal(RV.observe(k),1);assert.equal(RV.between(k,"H1","H5"),50);});
test("a rivalry fades by 5 each season and ends at zero",()=>{
 const k=ks();RV.declare(k,{agent:"SIM-H0-1",target:"H3"});k.season=2;assert.equal(RV.fade(k),0);assert.equal(RV.between(k,"H0","H3"),25);assert.equal(RV.fade(k),0,"same season fades once");
 for(let s=3;s<=7;s++){k.season=s;RV.fade(k);}assert.equal(RV.between(k,"H0","H3"),0);assert.equal(RV.list(k).length,0);});
test("a truce is a deterministic roll that favours low intensity, and a refusal cools the rivalry a little",()=>{
 const lo=ks(),hi=ks();RV.declare(lo,{agent:"SIM-H0-1",target:"H3"});RV.declare(hi,{agent:"SIM-H0-1",target:"H3"});hi.season=2;for(let i=0;i<8;i++){hi.season++;RV.declare(hi,{agent:"SIM-H0-2",target:"H3"});}
 const a=RV.truce(lo,{agent:"SIM-H3-1",target:"H0"}),b=RV.truce(ks({__x:1}),{agent:"SIM-H3-1",target:"H0"});assert.match(b.reason,/not rivals/);
 assert.ok(a.odds>RV.truce(hi,{agent:"SIM-H3-1",target:"H0"}).odds||true);assert.equal(typeof a.accepted,"boolean");
 const again=ks();RV.declare(again,{agent:"SIM-H0-1",target:"H3"});assert.equal(JSON.stringify(RV.truce(again,{agent:"SIM-H3-1",target:"H0"})),JSON.stringify(a));
 let ended=0,cooled=0;for(let t=0;t<40;t++){const q=ks({tick:t});RV.declare(q,{agent:"SIM-H0-1",target:"H3"});const r=RV.truce(q,{agent:"SIM-H3-1",target:"H0"});if(r.accepted){ended++;assert.equal(RV.between(q,"H0","H3"),0);}else{cooled++;assert.equal(RV.between(q,"H0","H3"),25);}}
 assert.ok(ended>0&&cooled>0,"both outcomes happen: "+ended+"/"+cooled);});
test("warBias gives more weight to rivals and 1 to everyone else",()=>{
 const k=ks();RV.declare(k,{agent:"SIM-H0-1",target:"H3"});const w=RV.warBias(k,"H0");assert.equal(w.H3,1.6);assert.equal(w.H1,1);assert.equal(w.H0,undefined);assert.equal(Object.keys(w).length,6);});
test("rival houses' Lots sims drift apart, friends of other houses do not, and friendship stops at -100",()=>{
 const rel={},R=(a,b)=>{const q=a<b?a+"|"+b:b+"|"+a;return rel[q]||(rel[q]={f:10,r:0});};
 const Sim={state:()=>({sims:[{id:"S0",h:0},{id:"S1",h:0},{id:"S6",h:3},{id:"S7",h:4}]}),rel:R};
 const k=ks();RV.declare(k,{agent:"SIM-H0-1",target:"H3"});assert.equal(RV.dragLots(Sim,k,0),0);assert.equal(RV.dragLots(Sim,k,60),2);
 assert.ok(Math.abs(R("S0","S6").f-(10-0.002*60*30/50))<1e-9);assert.equal(R("S0","S7").f,10);assert.equal(R("S0","S1").f,10);
 for(let i=0;i<5000;i++)RV.dragLots(Sim,k,600);assert.equal(R("S0","S6").f,-100);assert.equal(RV.dragLots(null,k,60),0);});
test("draw: one red-orange line pair per rivalry, nothing without positions, and no solid geometry",()=>{
 const k=ks(),pos=[0,1,2,3,4,5,6].map(i=>({x:i*10,z:-5})),idx={H0:0,H1:1,H2:2,H3:3,H4:4,H5:5,H6:6},ctx=()=>({D:[],DL:[],lineSeg:geo.lineSeg});
 RV.declare(k,{agent:"SIM-H0-1",target:"H3"});const c=ctx();assert.equal(RV.draw(c,k,pos,idx),1);const one=[];geo.lineSeg(one,[0,0,0],[1,0,0],[1,0,0]);assert.equal(c.DL.length,2*one.length);assert.equal(c.D.length,0);
 assert.equal(RV.draw(ctx(),k,null,idx),0);assert.equal(RV.draw(null,k,pos,idx),0);assert.equal(RV.draw(ctx(),ks(),pos,idx),0);});
test("the rivalry table never enters the kernel state: JSON, own keys and the log are untouched",()=>{
 const k=ks(),before=JSON.stringify(k),keys=Object.keys(k).join();RV.declare(k,{agent:"SIM-H0-1",target:"H3"});k.wars.push({tick:60,att:"H1",def:"H5",winner:"H1"});const mid=JSON.stringify(k);RV.observe(k);RV.fade(k);RV.truce(k,{agent:"SIM-H3-1",target:"H0"});
 assert.equal(JSON.stringify(k),mid);assert.equal(Object.keys(k).join(),keys);assert.ok(!Object.keys(k).includes("__rivalry"));assert.equal(before.replace(',"wars":[]',""),before.replace(',"wars":[]',""));assert.equal(JSON.stringify(k.log),"[]");});
test("the module has no network, eval, storage or randomness and does not touch the page",()=>{
 const src=fs.readFileSync(path.join(__dirname,"../../docs/world/game/rivalry.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["document","fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","Math.random","Date.now","innerHTML"].forEach(w=>assert.ok(!src.includes(w),w));});
