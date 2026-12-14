/* Tests for world/game/proposals.js: who may propose, what a proposal must carry, approve and refuse, the canon-is-never-changed rule, determinism, drawing, and that the kernel state is untouched. Pure logic; no browser. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const P=require("../../docs/world/game/proposals.js"),geo=require("../../docs/world/primitives.js");
let K=null;try{K=require("../../docs/world/game/kernel.js");}catch(e){K=null;}
function ks(over){const agents=[{id:"CRX-003",name:"Offer Architect",kind:"registry",alive:true,house:"H0"}];
 for(let h=0;h<7;h++)for(let n=1;n<=2;n++)agents.push({id:"SIM-H"+h+"-"+n,name:"Sim agent "+n+", house "+h,kind:"sim",alive:true,house:"H"+h});
 return Object.assign({seed:1,tick:50,season:1,tune:{seasonTicks:100},houses:[{id:"H0",name:"A"}],agents:agents,log:[],items:[]},over||{});}
const good=()=>({agent:"SIM-H0-1",target:{kind:"game",id:"council"},change:{type:"renovate",summary:"Renovate the Council hall using the memory mesh."},source:{kind:"module",ref:"CI-058 memory mesh"}});
const canon=()=>({agent:"SIM-H1-1",target:{kind:"canon",id:"warlab/3",name:"War Lab hall",pos:[10,-34]},change:{type:"annex",summary:"Add an annex to the War Lab hall."},source:{kind:"repo",ref:"codeximmortal-warlab"}});
test("a living simulation agent with a target, a change and a source can propose, and the proposal is labelled simulation",()=>{
 const k=ks(),r=P.propose(k,good());assert.equal(r.ok,true,r.reason);const p=r.proposal;
 assert.equal(p.status,"pending");assert.equal(p.ev,"simulation");assert.equal(p.sim,true);assert.equal(p.canon,false);assert.equal(p.id,"PR-1");assert.equal(p.target.name,"Council hall");assert.equal(p.decidedBy,null);assert.equal(p.source.ref,"CI-058 memory mesh");});
test("registry figures, dead agents and unknown agents cannot propose",()=>{
 const k=ks(),g=good();g.agent="CRX-003";assert.match(P.propose(k,g).reason,/simulation agent/);
 k.agents.find(a=>a.id==="SIM-H0-1").alive=false;assert.match(P.propose(k,good()).reason,/simulation agent/);const u=good();u.agent="NOPE";assert.match(P.propose(k,u).reason,/simulation agent/);assert.equal(P.store(k).list.length,0);});
test("a proposal with no source, a bad target, a bad change or a currency symbol is refused",()=>{
 const k=ks();let g=good();delete g.source;assert.match(P.propose(k,g).reason,/must cite/);g=good();g.source={kind:"rumour",ref:"x"};assert.match(P.propose(k,g).reason,/must cite/);
 g=good();g.target={kind:"game",id:"palace"};assert.match(P.propose(k,g).reason,/bad target/);g=good();g.target={kind:"canon",id:"../etc",name:"x"};assert.match(P.propose(k,g).reason,/bad target/);
 g=good();g.target={kind:"canon",id:"a/1",name:"x",pos:[999,0]};assert.match(P.propose(k,g).reason,/bad target/);
 g=good();g.change={type:"demolish",summary:"x"};assert.match(P.propose(k,g).reason,/bad change type/);
 g=good();g.change.summary="Renovate for $5000";assert.match(P.propose(k,g).reason,/bad summary/);g=good();g.change.summary="x".repeat(141);assert.match(P.propose(k,g).reason,/bad summary/);assert.equal(P.store(k).list.length,0);});
test("approving a game building adds one simulation annex, and the annexes stop at five",()=>{
 const k=ks();let id;for(let i=0;i<7;i++){const g=good();g.agent="SIM-H"+(i%7)+"-1";const r=P.propose(k,g);assert.equal(r.ok,true,r.reason);id=r.proposal.id;const d=P.decide(k,id,"approve");assert.equal(d.ok,true);assert.equal(d.applied,true);}
 assert.equal(P.store(k).reno.council,5);assert.equal(P.store(k).list.every(p=>p.status==="approved"&&p.decidedBy==="steward"),true);});
test("approving a canon building only records the idea and never marks anything applied",()=>{
 const k=ks(),r=P.propose(k,canon());assert.equal(r.ok,true,r.reason);assert.equal(r.proposal.canon,true);
 const d=P.decide(k,r.proposal.id,"approve");assert.equal(d.ok,true);assert.equal(d.applied,false);assert.match(d.note,/canon is not changed/);assert.deepEqual(P.store(k).reno,{});assert.equal(r.proposal.status,"approved");});
test("refusing changes nothing but the status, and a decided proposal cannot be decided again",()=>{
 const k=ks(),r=P.propose(k,good()),d=P.decide(k,r.proposal.id,"refuse");assert.equal(d.ok,true);assert.equal(d.applied,false);assert.equal(r.proposal.status,"refused");assert.deepEqual(P.store(k).reno,{});
 assert.match(P.decide(k,r.proposal.id,"approve").reason,/pending/);assert.match(P.decide(k,"PR-99","approve").reason,/pending/);const r2=P.propose(k,good());assert.match(P.decide(k,r2.proposal.id,"maybe").reason,/approve or refuse/);});
test("the pending cap is 12 and one agent has one pending proposal per building",()=>{
 const k=ks(),a=P.propose(k,good());assert.equal(a.ok,true);assert.match(P.propose(k,good()).reason,/already has a pending/);
 const g2=good();g2.target={kind:"game",id:"market"};assert.equal(P.propose(k,g2).ok,true);
 const k2=ks();for(let i=0;i<12;i++){const g=canon();g.agent="SIM-H"+(i%7)+"-"+(1+Math.floor(i/7));g.target.id="b/"+i;g.target.name="B"+i;assert.equal(P.propose(k2,g).ok,true,"proposal "+i);}
 const over=canon();over.agent="SIM-H6-2";over.target.id="b/99";assert.match(P.propose(k2,over).reason,/too many pending/);});
test("a pending proposal expires after three seasons and not before",()=>{
 const k=ks({tick:0}),r=P.propose(k,good());k.tick=300;assert.equal(P.expire(k),0);assert.equal(r.proposal.status,"pending");k.tick=301;assert.equal(P.expire(k),1);assert.equal(r.proposal.status,"expired");assert.match(P.decide(k,r.proposal.id,"approve").reason,/pending/);});
test("suggest is deterministic, only uses simulation agents, always cites a source, and auto asks once per season",()=>{
 const a=ks(),b=ks(),sa=P.suggest(a,{max:3}),sb=P.suggest(b,{max:3});assert.ok(sa.length>=1);assert.equal(JSON.stringify(sa),JSON.stringify(sb));
 sa.forEach(p=>{assert.ok(/^SIM-/.test(p.agent));assert.ok(p.source.ref&&p.source.kind);assert.equal(p.status,"pending");assert.ok(p.change.summary.length<=140);});
 const c=ks({season:2});assert.equal(P.auto(c).length,1);assert.equal(P.auto(c).length,0,"same season asks only once");c.season=3;assert.equal(P.auto(c).length,1);
 const none=ks();none.agents=none.agents.filter(x=>x.kind!=="sim");assert.deepEqual(P.suggest(none),[]);
 const withCanon=ks();const sc=P.suggest(withCanon,{max:3,canon:[{kind:"canon",id:"warlab/3",name:"War Lab hall",pos:[10,-34]}],catalog:[{kind:"blueprint",ref:"Blueprint Foundry template"}]});sc.forEach(p=>assert.equal(p.source.ref,"Blueprint Foundry template"));});
test("the proposal list never enters the kernel state: JSON, own keys and the kernel's rule keys are untouched",()=>{
 const k=ks(),before=JSON.stringify(k),keys=Object.keys(k).join();P.propose(k,good());P.decide(k,"PR-1","approve");P.suggest(k);
 assert.equal(JSON.stringify(k),before);assert.equal(Object.keys(k).join(),keys);assert.ok(!Object.keys(k).includes("__proposals"));assert.equal(JSON.stringify(k.log),"[]");});
test("draw: a pending game proposal is a wire frame on its site, an approved one adds solid annexes, canon needs a position",()=>{
 const sites={council:{x:-4,z:20,hw:2.7,hd:2.2},market:{x:54,z:17,hw:4.75,hd:2}};
 const ctx=()=>({D:[],DL:[],box:geo.box,lineSeg:geo.lineSeg}),k=ks();
 const empty=ctx();assert.equal(P.draw(empty,P.store(k),sites),0);assert.equal(empty.DL.length,0);
 const r=P.propose(k,good()),c1=ctx();assert.equal(P.draw(c1,P.store(k),sites),1);assert.ok(c1.DL.length>0);assert.equal(c1.D.length,0,"a ghost is lines only, nothing solid");
 const xs=[];for(let i=0;i<c1.DL.length;i+=geo.STRIDE)xs.push(c1.DL[i]);
 P.decide(k,r.proposal.id,"approve");const c2=ctx();assert.equal(P.draw(c2,P.store(k),sites),1);assert.equal(c2.DL.length,0);assert.ok(c2.D.length>0&&c2.D.length%geo.STRIDE===0);
 const k2=ks(),cn=canon();cn.target.pos=undefined;assert.equal(P.propose(k2,cn).ok,true);const c3=ctx();assert.equal(P.draw(c3,P.store(k2),sites),0);
 const k3=ks();P.propose(k3,canon());const c4=ctx();assert.equal(P.draw(c4,P.store(k3),sites),1);assert.ok(c4.DL.length>0);
 assert.equal(P.draw(null,P.store(k),sites),0);assert.equal(P.draw({D:[],DL:[]},P.store(k),sites),0);});
test("the module has no network, eval, storage or randomness, and does not write to the page with innerHTML",()=>{
 const src=fs.readFileSync(path.join(__dirname,"../../docs/world/game/proposals.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","Math.random","Date.now","innerHTML"].forEach(w=>assert.ok(!src.includes(w),w));});
function registry(){const groups=["Demand and deals","Service delivery","Digital products","Affiliate and sponsors","Marketplace and community","Finance and proof","Opportunity pipeline"],agents=[];
 groups.forEach((n,g)=>{for(let i=0;i<4;i++)agents.push(["CRX-"+(100+g*4+i),"Figure "+g+"-"+i,g,""]);});return {groups:groups,agents:agents};}
test("with the real kernel, proposals change nothing: same state, same rule check, same game after 120 ticks",{skip:!K},()=>{
 const a=K.create({registry:registry(),seed:1}),b=K.create({registry:registry(),seed:1});
 const sim=a.agents.find(x=>x.kind==="sim");assert.ok(sim,"the kernel makes simulation agents");
 const before=JSON.stringify(a),rule=JSON.stringify(K.problems(a));
 const r=P.propose(a,{agent:sim.id,target:{kind:"game",id:"market"},change:{type:"annex",summary:"Annex for the Marketplace."},source:{kind:"module",ref:"OSINT fusion"}});assert.equal(r.ok,true,r.reason);
 assert.equal(JSON.stringify(a),before);assert.equal(JSON.stringify(K.problems(a)),rule);P.decide(a,r.proposal.id,"approve");
 for(let i=0;i<120;i++){K.step(a);K.step(b);if(i===40)P.suggest(a,{max:2});}
 assert.equal(JSON.stringify(a),JSON.stringify(b));assert.equal(JSON.stringify(K.problems(a)),JSON.stringify(K.problems(b)));assert.equal(P.store(a).reno.market,1);});
