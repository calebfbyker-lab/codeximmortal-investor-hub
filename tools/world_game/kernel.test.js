"use strict";
const test=require("node:test"),assert=require("node:assert");
const G=require("../../docs/world/game/kernel.js"),T=require("../../docs/world/game/tuning.js"),REG=require("../../docs/crx-agents.json");
function run(seed,ticks,bot,tune){return G.run({seed:seed,registry:REG,tune:tune},ticks,bot);}

test("registry becomes seven houses with the proposed leaders",function(){
  const s=G.create({seed:1,registry:REG});
  assert.equal(s.houses.length,7);
  assert.equal(s.agents.filter(a=>a.kind==="registry").length,73);
  s.houses.forEach(function(h,g){const a=s.agents.find(x=>x.id===h.leader);assert.ok(a,"leader exists");assert.equal(a.house,h.id);assert.equal(h.leader,G.LEADERS[g]);});
  assert.equal(s.houses.map(h=>s.agents.filter(a=>a.house===h.id&&a.kind==="registry").length).join(","),"10,12,12,12,8,8,11");
});
test("registry figures are illustrations and simulation agents are labeled simulation",function(){
  const s=G.create({seed:1,registry:REG});
  s.agents.forEach(function(a){if(a.kind==="registry")assert.equal(a.ev,"illustration");else{assert.equal(a.ev,"simulation");assert.equal(a.sim,true);}});
});
test("the human gate and the closed checkout never act, vote, earn or die",function(){
  const s=run(3,3000,true);
  ["CRX-080","CRX-081"].forEach(function(id){const a=s.agents.find(x=>x.id===id);assert.equal(a.cash,0);assert.equal(a.cap,0);assert.equal(a.deaths,0);});
  assert.deepEqual(G.problems(s),[]);
});
test("same seed gives the same game, a different seed does not",function(){
  assert.equal(G.digest(run(7,1500,true)),G.digest(run(7,1500,true)));
  assert.notEqual(G.digest(run(7,1500,true)),G.digest(run(8,1500,true)));
});
test("rule checks stay clean over many seeds and 20 seasons",function(){
  for(let seed=1;seed<=8;seed++){const p=G.problems(run(seed,2000,true));assert.deepEqual(p,[],"seed "+seed);}
});
test("tuning clamps to its ranges and ignores unknown keys",function(){
  const t=T.resolve({startCash:-5,warRounds:99.4,nope:1,noConfidence:"x"});
  assert.equal(t.startCash,0);assert.equal(t.warRounds,9);assert.equal(t.noConfidence,0.6);assert.equal(t.nope,undefined);
  assert.deepEqual(T.parse("?seed=1&tune=startCash:50,evil:9,warRounds:abc"),{startCash:50});
  assert.equal(T.toQuery({startCash:50}),"tune=startCash:50");assert.equal(T.toQuery({}),"");
});
test("weapon lab items are staffed only by simulation agents and hold only the allowed fields",function(){
  const s=run(2,1500,true);assert.ok(s.items.length>0);
  s.items.forEach(function(it){assert.ok(it.designer.startsWith("SIM-"));assert.equal(it.ev,"simulation");assert.deepEqual(Object.keys(it.st).sort(),["shield","speed","strike","upkeep"]);assert.ok(it.depth<=5);});
  assert.deepEqual(G.problems(s),[]);
});
test("an over-budget item is rejected by the hard gate before ranking",function(){
  const s=G.create({seed:1,registry:REG,tune:{buildTicks:1}});
  for(let i=0;i<40&&!s.items.length;i++)G.step(s);
  const it=s.items[0];it.st.strike=10;it.st.shield=10;it.st.speed=10;
  for(let i=0;i<5&&it.status==="draft";i++)G.step(s);
  assert.equal(it.status,"rejected");
});
test("nothing is certified, traded in war or fought without the steward",function(){
  const s=run(4,2500,false);
  assert.equal(s.stats.certified,0);assert.equal(s.stats.wars,0);assert.ok(s.items.every(i=>i.status!=="certified"));assert.deepEqual(G.problems(s),[]);
});
test("war needs a delegation, which lapses on expiry and can be revoked",function(){
  const s=G.create({seed:5,registry:REG});
  assert.equal(G.act(s,{type:"grantWar",wars:0,seasons:1,profile:"restrictive"}).ok,false);
  assert.equal(G.act(s,{type:"grantWar",wars:2,seasons:1,profile:"restrictive"}).ok,true);
  assert.equal(s.delegation.expires,1);
  for(let i=0;i<s.tune.seasonTicks;i++)G.step(s);
  assert.equal(s.delegation,null);
  G.act(s,{type:"grantWar",wars:2,seasons:3,profile:"measured"});assert.equal(G.act(s,{type:"revokeWar"}).ok,true);assert.equal(s.delegation,null);
});
test("a freeze stops the lab, the market and war",function(){
  const s=G.create({seed:6,registry:REG});G.act(s,{type:"freeze",what:"lab",on:true});
  for(let i=0;i<400;i++){G.step(s);G.bot(s);}assert.equal(s.items.length,0);
  const s2=run(6,1500,true);G.act(s2,{type:"freeze",what:"trade",on:true});const t0=s2.stats.trades;for(let i=0;i<500;i++){G.step(s2);G.bot(s2);}assert.equal(s2.stats.trades,t0);
  const s3=G.create({seed:6,registry:REG});G.act(s3,{type:"freeze",what:"war",on:true});for(let i=0;i<1500;i++){G.step(s3);G.bot(s3);}assert.equal(s3.stats.wars,0);
});
test("listing outside the price band fails and inside it works",function(){
  const s=run(2,1500,true);const it=s.items.find(i=>i.status==="certified"&&!s.market.some(m=>m.item===i.id));assert.ok(it);
  const ref=G.refAsk(s.tune,it);
  assert.equal(G.list(s,it.id,ref*2).ok,false);assert.equal(G.list(s,it.id,ref*0.5).ok,false);assert.equal(G.list(s,it.id,ref).ok,true);
});
test("every simulated death restarts the agent with zero capability",function(){
  const s=run(1,3000,true);assert.ok(s.stats.deaths>0);assert.equal(s.stats.deaths,s.stats.restarts);
  s.agents.filter(a=>a.deaths>0).forEach(a=>assert.ok(a.alive));
});
test("a crown is awarded and leaders stay inside their houses",function(){
  const s=run(9,1500,true);assert.ok(s.king.house);
  s.houses.forEach(h=>{const a=s.agents.find(x=>x.id===h.leader);assert.equal(a.house,h.id);assert.equal(a.kind,"registry");});
});
test("no-confidence needs the threshold across houses",function(){
  const t=T.resolve({});assert.equal(G.noConfidence(t,[1,1,1,1,1,1,1]).passes,true);assert.equal(G.noConfidence(t,[1,0,0,0,0,0,0]).passes,false);assert.equal(G.noConfidence(t,[1,0.7,0.7,0.7,0.7,0.7,0]).passes,true);
});
test("the mesh escalates domain-tagged events at any confidence and never acts",function(){
  const t=T.resolve({});
  assert.equal(G.meshDecision(t,0.01,1,"space"),true);assert.equal(G.meshDecision(t,0.01,1,"kinetic"),true);
  assert.equal(G.meshDecision(t,0.2,2,null),false);assert.equal(G.meshDecision(t,0.6,1,null),true);assert.equal(G.meshDecision(t,0.2,3,null),true);
  assert.ok(Object.keys(G).every(k=>!/attack|fire|target|command|engage/i.test(k)));
  const s=run(11,3000,true);assert.ok(s.cards.length>0);s.cards.forEach(c=>assert.equal(c.note,"watch more"));
});
test("an unresolved escalation card changes nothing by itself",function(){
  const s=run(11,1500,false);const pending=s.cards.filter(c=>c.status==="pending").length;assert.ok(pending>0);assert.equal(s.stats.wars,0);
});
test("Codex cash stays bounded over 40 seasons",function(){
  const a=run(12,2000,true),b=run(12,4000,true);
  const sum=s=>s.houses.reduce((x,h)=>x+h.treasury,0)+s.agents.reduce((x,g)=>x+g.cash,0);
  assert.ok(sum(b)<sum(a)*2.5,"supply "+Math.round(sum(a))+" -> "+Math.round(sum(b)));
});
test("the view carries the simulation banner and labels",function(){
  const v=G.view(run(1,300,true));assert.equal(v.banner,G.BANNER);assert.equal(v.label,"simulation");assert.equal(v.houses.length,7);
  assert.ok(v.houses.every(h=>/simulation score, not money/.test(h.label)));
});
