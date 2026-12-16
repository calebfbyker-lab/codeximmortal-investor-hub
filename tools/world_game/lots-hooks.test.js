const test=require("node:test"),assert=require("node:assert/strict");
const Sim=require("../../docs/world/lots/sim.js"),Reg=require("../../docs/world/lots/regions.js");
function reset(){Sim.setBlocker(null);Sim.setRouter(null);}
function maskBlocker(R){const m=R.mask();return function(blk,W,H){for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(m(x,y))blk[y*W+x]=1;};}
test("hooks that do nothing leave the game exactly as it was (same digest)",()=>{
 reset();Sim.newGame(7);Sim.advance(600);const a=Sim.digest();
 Sim.setBlocker(function(){});Sim.setRouter(function(){return false;});Sim.newGame(7);Sim.advance(600);const b=Sim.digest();
 reset();assert.equal(b,a);});
test("a blocker survives buying and selling furniture",()=>{
 reset();Sim.newGame(7);const W=Sim.W;
 Sim.setBlocker(function(blk,w){blk[5*w+40]=1;});
 assert.equal(Sim.grids().blk[5*W+40],1);
 assert.ok(Sim.place("S0","plant",4,8));assert.equal(Sim.grids().blk[5*W+40],1);
 assert.ok(Sim.sell("S0",4,8));assert.equal(Sim.grids().blk[5*W+40],1);
 Sim.setBlocker(null);assert.equal(Sim.grids().blk[5*W+40],0);reset();});
test("the router is asked when a path across regions fails, with the sim, the spec and the tile",()=>{
 reset();Sim.newGame(7);const R=Reg.create({Sim:Sim}),calls=[];
 Sim.setBlocker(maskBlocker(R));Sim.setRouter(function(s,sp,u){calls.push({id:s.id,sp:sp,u:u});return true;});
 const S=Sim.state(),cafe=S.objs.find(o=>o.type==="cafe_table");
 Sim.queueAct("S0",{id:"cafe",obj:cafe.id},true);
 assert.equal(calls.length,1);assert.equal(calls[0].id,"S0");assert.equal(calls[0].sp.obj,cafe.id);
 assert.equal(R.regionAt(calls[0].u[0],calls[0].u[1]).id,"zone0");
 assert.equal(S.sims[0].act,null);assert.equal(cafe.user,null);reset();});
test("a path inside one region never asks the router",()=>{
 reset();Sim.newGame(7);const R=Reg.create({Sim:Sim}),calls=[];
 Sim.setBlocker(maskBlocker(R));Sim.setRouter(function(){calls.push(1);return true;});
 const S=Sim.state(),tv=S.objs.find(o=>o.type==="tv"&&o.h===0);
 Sim.queueAct("S0",{id:"tv",obj:tv.id},true);
 assert.equal(calls.length,0);assert.ok(S.sims[0].act);assert.equal(S.sims[0].act.id,"tv");reset();});
test("without a router, or when it declines, the old cannot-reach message is logged and the cafe action does not start",()=>{
 reset();Sim.newGame(7);const R=Reg.create({Sim:Sim});Sim.setBlocker(maskBlocker(R));
 const S=Sim.state(),cafe=S.objs.find(o=>o.type==="cafe_table");
 Sim.queueAct("S0",{id:"cafe",obj:cafe.id},true);
 assert.ok(/reach/.test(S.log[0].t));assert.ok(!S.sims[0].act||S.sims[0].act.obj!==cafe.id);assert.equal(cafe.user,null);
 Sim.setRouter(function(){return false;});S.log.length=0;Sim.queueAct("S0",{id:"cafe",obj:cafe.id},true);
 assert.ok(/reach/.test(S.log[0].t));assert.ok(!S.sims[0].act||S.sims[0].act.obj!==cafe.id);reset();});
