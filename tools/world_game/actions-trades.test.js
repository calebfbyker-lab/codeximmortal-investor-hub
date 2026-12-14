/* Tests for the trade counter in world/game/actions.js: a bought or bartered item counts as a trade in the kernel's stats, like the kernel's own market does; a refused deal counts nothing; a state without stats does not crash. Pure logic; no browser. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const A=require("../../docs/world/game/actions.js");
function item(id,house,cls,s,sh,sp,up){return {id:id,name:"Item "+id,cls:cls,house:house,status:"certified",dur:10,st:{strike:s,shield:sh,speed:sp,upkeep:up},born:0};}
function ks(over){const houses=[],agents=[];
 for(let h=0;h<7;h++){houses.push({id:"H"+h,name:"House "+h,treasury:300,lab:1,mesh:false,fault:false,trust:50,K:0.3,links:0,earn:0,leader:null});agents.push({id:"SIM-H"+h+"-1",name:"Sim agent 1, house "+h,kind:"sim",alive:true,house:"H"+h,cap:2,cash:10});}
 return Object.assign({seed:1,tick:100,season:1,tune:{seasonTicks:100,refBase:4,band:0.35,marketFee:0.05,arsenalCap:6,labUpCost:30,meshCost:40},houses:houses,agents:agents,items:[],market:[],caps:{},freeze:{trade:false,war:false,lab:false},king:{house:"H6",since:1},wars:[],log:[],stats:{trades:0}},over||{});}
const agent=(k,id)=>k.agents.find(a=>a.id===id);
test("a purchase adds one to the kernel's trade count, a refused purchase adds nothing",()=>{
 const k=ks();k.items=[item("IT-1","H1","drone",3,3,3,2)];k.market=[{item:"IT-1",ask:40,seller:"H1",tick:99}];
 assert.equal(A.resolve(k,agent(k,"SIM-H0-1"),"buy").ok,true);assert.equal(k.stats.trades,1);
 const k2=ks();k2.items=[item("IT-1","H1","drone",3,3,3,2)];k2.market=[{item:"IT-1",ask:40,seller:"H1",tick:99}];k2.houses[1].trust=10;
 assert.equal(A.resolve(k2,agent(k2,"SIM-H0-1"),"buy").ok,false);assert.equal(k2.stats.trades,0);
 const k3=ks();k3.freeze.trade=true;k3.items=[item("IT-1","H1","drone",3,3,3,2)];k3.market=[{item:"IT-1",ask:40,seller:"H1",tick:99}];
 assert.equal(A.resolve(k3,agent(k3,"SIM-H0-1"),"buy").ok,false);assert.equal(k3.stats.trades,0);});
test("a barter adds one to the trade count, a refused barter adds nothing",()=>{
 const k=ks();k.items=[item("IT-1","H0","drone",3,3,3,2),item("IT-2","H4","robot",3,3,3,2)];
 assert.equal(A.resolve(k,agent(k,"SIM-H0-1"),"barter").ok,true);assert.equal(k.stats.trades,1);
 const k2=ks();k2.items=[item("IT-1","H0","drone",3,3,3,2),item("IT-2","H4","drone",3,3,3,2)];
 assert.equal(A.resolve(k2,agent(k2,"SIM-H0-1"),"barter").ok,false);assert.equal(k2.stats.trades,0);});
test("selling lists an item but is not yet a trade, and a state without stats does not crash",()=>{
 const k=ks();k.items=[item("IT-1","H0","drone",3,3,3,2)];assert.equal(A.resolve(k,agent(k,"SIM-H0-1"),"sell").ok,true);assert.equal(k.stats.trades,0);
 const k2=ks();delete k2.stats;k2.items=[item("IT-1","H1","drone",3,3,3,2)];k2.market=[{item:"IT-1",ask:40,seller:"H1",tick:99}];
 assert.equal(A.resolve(k2,agent(k2,"SIM-H0-1"),"buy").ok,true);});
