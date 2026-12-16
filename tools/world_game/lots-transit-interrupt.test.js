const test=require("node:test"),assert=require("node:assert/strict");
const Sim=require("../../docs/world/lots/sim.js"),Reg=require("../../docs/world/lots/regions.js"),Nav=require("../../docs/world/lots/nav.js"),T=require("../../docs/world/lots/transit.js");
function build(){
 Sim.setBlocker(null);Sim.setRouter(null);Sim.newGame(7);
 const R=Reg.create({Sim:Sim,scale:1.2}),anchors={};
 R.regions.forEach((g,i)=>{anchors[g.id]={x:-110+(i%5)*55,z:-90+Math.floor(i/5)*60};});
 assert.ok(R.place(anchors,[],200).ok);
 const V=[],hub=Nav.addVertex(V,0,0);
 R.regions.forEach(g=>{const o=R.origin(g.id);Nav.link(V,hub,Nav.addVertex(V,o.x+g.tw*1.2/2,o.z+g.th*1.2+10));});
 const ctl=T.create({Sim:Sim,Nav:Nav,Reg:R,getV:()=>V});assert.ok(ctl.activate());return {R:R,ctl:ctl};}
function cafe(){const o=Sim.state().objs.find(q=>q.type==="cafe_table");return {id:"cafe",obj:o.id};}
function bed(h){return Sim.state().objs.find(q=>q.type==="bed"&&q.h===h);}
test("a new order for a travelling sim stops the trip and the order starts (no more busy)",()=>{
 const w=build(),s=Sim.state().sims[0];Sim.queueAct("S0",cafe(),true);assert.ok(s.tr);
 for(let i=0;i<20;i++){Sim.update(.25);w.ctl.tick();}
 assert.ok(s.tr);Sim.queueAct("S0",{id:"sleep",obj:bed(0).id},true);
 assert.equal(s.tr,undefined);assert.equal(s.chat,null);assert.equal(s.xw,undefined);assert.equal(w.R.regionAt(s.px,s.py).id,"home0");
 assert.ok(s.act&&s.act.id==="sleep");assert.ok(Sim.state().log.some(q=>/stopped travelling/.test(q.t)));});
test("past the halfway point a cancel puts the sim at the destination door",()=>{
 const w=build(),s=Sim.state().sims[0];Sim.queueAct("S0",cafe(),true);
 let n=0;while(s.tr&&n++<6000){Sim.update(.25);w.ctl.tick();let d=0;for(let i=0;i<s.tr.w.i;i++)d+=s.tr.w.seg[i];d+=s.tr.w.off;if(d/s.tr.w.total>0.6)break;}
 assert.ok(s.tr);assert.ok(w.ctl.cancel(s));assert.equal(w.R.regionAt(s.px,s.py).id,"zone0");assert.equal(s.tr,undefined);});
test("cancel does nothing for a sim that is not travelling, and a queued (not immediate) order does not stop a trip",()=>{
 const w=build(),s=Sim.state().sims[0];assert.equal(w.ctl.cancel(s),false);
 Sim.queueAct("S0",cafe(),true);assert.ok(s.tr);Sim.queueAct("S0",{id:"sleep",obj:bed(0).id},false);assert.ok(s.tr);});
test("switching the walker off puts the original queueAct back, and switching it on twice does not stack wrappers",()=>{
 Sim.setBlocker(null);Sim.setRouter(null);Sim.newGame(7);
 const a=build(),b=build();assert.ok(Sim.queueAct.__orig);assert.equal(Sim.queueAct.__orig.__orig,undefined);
 b.ctl.deactivate();assert.equal(Sim.queueAct.__orig,undefined);assert.equal(typeof Sim.queueAct,"function");});
