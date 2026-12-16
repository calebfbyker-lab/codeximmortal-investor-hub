const test=require("node:test"),assert=require("node:assert/strict");
const Sim=require("../../docs/world/lots/sim.js"),Reg=require("../../docs/world/lots/regions.js"),Nav=require("../../docs/world/lots/nav.js"),T=require("../../docs/world/lots/transit.js");
function build(){
 Sim.setBlocker(null);Sim.setRouter(null);Sim.newGame(7);
 const R=Reg.create({Sim:Sim,scale:1.2}),anchors={};
 R.regions.forEach((g,i)=>{anchors[g.id]={x:-110+(i%5)*55,z:-90+Math.floor(i/5)*60};});
 assert.ok(R.place(anchors,[],200).ok);
 const V=[],hub=Nav.addVertex(V,0,0);
 R.regions.forEach(g=>{const o=R.origin(g.id);Nav.link(V,hub,Nav.addVertex(V,o.x+g.tw*1.2/2,o.z+g.th*1.2+10));});
 const ctl=T.create({Sim:Sim,Nav:Nav,Reg:R,getV:()=>V});assert.ok(ctl.activate());
 Sim.state().sims.forEach(s=>{s.free=true;s.needs={social:100,hunger:100,energy:100,fun:100,hygiene:100,bladder:100};});
 return {R:R,ctl:ctl};}
function lab(){return Sim.state().objs.find(q=>q.type==="labterm");}
test("work orders from the schedule at 08:00 leave at different times, and a click is never held",()=>{
 const w=build(),S=Sim.state();S.min=480;const holds=[];
 S.sims.forEach(s=>{Sim.queueAct(s,{id:"work",obj:lab().id},false);if(s.tr)holds.push(s.tr.hold);});
 assert.ok(holds.length>=10);assert.ok(new Set(holds).size>3,"all sims got the same start time");
 holds.forEach(h=>assert.ok(h>=0&&h<60));
 const c=S.sims[0];
 Sim.queueAct(c,{id:"work",obj:lab().id},true);assert.ok(c.tr&&!(c.tr.hold>0),"a click was held");});
test("a held sim stays put until its start time, then walks",()=>{
 const w=build(),S=Sim.state();S.min=480;const s=S.sims.find(q=>{Sim.queueAct(q,{id:"work",obj:lab().id},false);return q.tr&&q.tr.hold>5;});
 assert.ok(s,"no sim was held");const x0=s.xw.slice(),h0=s.tr.hold;
 for(let i=0;i<4*Math.floor(h0)-4;i++){Sim.update(.25);w.ctl.tick();}
 assert.deepEqual(s.xw,x0);assert.ok(s.tr.hold>0);
 for(let i=0;i<4*10;i++){Sim.update(.25);w.ctl.tick();}
 assert.ok(!(s.tr.hold>0));assert.notDeepEqual(s.xw,x0);});
test("a trip knows its destination name and how long is left, and the time falls as the sim walks",()=>{
 const w=build(),S=Sim.state(),s=S.sims[0];Sim.queueAct("S0",{id:"cafe",obj:Sim.state().objs.find(q=>q.type==="cafe_table").id},true);
 assert.equal(s.tr.name,"Cafe");const e0=s.tr.eta;assert.ok(e0>0);
 for(let i=0;i<40;i++){Sim.update(.25);w.ctl.tick();}
 assert.ok(s.tr.eta<e0);});
test("a free sim that is lonely sets off for a sim in another region, and a social action starts on arrival",()=>{
 const w=build(),S=Sim.state();S.min=600;S.tsoc=0;const s=S.sims[0];s.needs.social=10;
 w.ctl.tick();assert.ok(s.tr,"no meetup started");assert.equal(s.tr.spec.id,"social");
 const target=S.sims.find(q=>q.id===s.tr.spec.target);assert.notEqual(w.R.regionAt(target.px,target.py).id,w.R.regionAt(s.px,s.py).id);
 let n=0;while(s.tr&&n++<8000){Sim.update(.25);w.ctl.tick();}
 assert.equal(w.R.regionAt(s.px,s.py).id,w.R.regionAt(target.px,target.py).id);assert.ok(s.act&&s.act.id==="social");});
test("meetups respect the hours, the limit of three, the cooldown, and busy targets",()=>{
 let w=build(),S=Sim.state();S.min=420;S.tsoc=0;S.sims.forEach(s=>{s.needs.social=5;});w.ctl.tick();assert.equal(w.ctl.away(),0);
 w=build();S=Sim.state();S.min=600;S.tsoc=0;S.sims.forEach(s=>{s.needs.social=5;});w.ctl.tick();assert.ok(w.ctl.away()>=1&&w.ctl.away()<=3);
 const s0=S.sims.find(s=>s.tr);const when=s0.tnext;assert.ok(when>S.min);
 w=build();S=Sim.state();S.min=600;S.tsoc=0;S.sims.forEach(s=>{s.needs.social=5;s.act={id:"sleep",phase:"do"};});w.ctl.tick();assert.equal(w.ctl.away(),0);});
test("a trip made before this version (no name, no hold, no eta) still walks and arrives",()=>{
 const w=build(),S=Sim.state(),s=S.sims[0];Sim.queueAct("S0",{id:"cafe",obj:Sim.state().objs.find(q=>q.type==="cafe_table").id},true);
 delete s.tr.name;delete s.tr.hold;delete s.tr.eta;let n=0;while(s.tr&&n++<8000){Sim.update(.25);w.ctl.tick();}
 assert.equal(w.R.regionAt(s.px,s.py).id,"zone0");});
