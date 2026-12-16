const test=require("node:test"),assert=require("node:assert/strict");
const Sim=require("../../docs/world/lots/sim.js"),Reg=require("../../docs/world/lots/regions.js"),Nav=require("../../docs/world/lots/nav.js"),T=require("../../docs/world/lots/transit.js");
function build(){
 Sim.setBlocker(null);Sim.setRouter(null);Sim.newGame(7);
 const R=Reg.create({Sim:Sim,scale:1.2}),anchors={};
 R.regions.forEach((g,i)=>{anchors[g.id]={x:-110+(i%5)*55,z:-90+Math.floor(i/5)*60};});
 const rep=R.place(anchors,[],200);assert.ok(rep.ok,rep.reason);
 const V=[],hub=Nav.addVertex(V,0,0);
 R.regions.forEach(g=>{const o=R.origin(g.id),v=Nav.addVertex(V,o.x+g.tw*1.2/2,o.z+g.th*1.2+10);Nav.link(V,hub,v);});
 const ctl=T.create({Sim:Sim,Nav:Nav,Reg:R,getV:()=>V});assert.ok(ctl);assert.ok(ctl.activate());
 return {R:R,V:V,ctl:ctl};}
function cafeSpec(){const o=Sim.state().objs.find(q=>q.type==="cafe_table");return {id:"cafe",obj:o.id};}
function run(w,until,max){let n=0;while(n++<(max||6000)){Sim.update(.25);w.ctl.tick();if(until())return n;}return -1;}
test("a sim queued for an object in another region leaves home, walks the road and starts the action there",()=>{
 const w=build(),S=Sim.state(),s=S.sims[0];
 Sim.queueAct("S0",cafeSpec(),true);
 assert.ok(s.tr,"the router did not take the sim over");assert.ok(s.chat&&s.chat.transit);assert.equal(s.act,null);assert.ok(Array.isArray(s.xw));
 const x0=s.xw.slice();
 assert.ok(run(w,()=>!s.tr)>0,"the sim never arrived");
 assert.equal(w.R.regionAt(s.px,s.py).id,"zone0");assert.equal(s.chat,null);assert.equal(s.xw,undefined);
 assert.ok(s.act&&s.act.id==="cafe","the action did not start after the walk");
 assert.ok(S.log.some(q=>/set off for the Cafe/.test(q.t))&&S.log.some(q=>/arrived at the Cafe/.test(q.t)));
 assert.notDeepEqual(x0,[s.px,s.py]);});
test("no two regions that touch on the grid can be walked across",()=>{
 const w=build(),g=Sim.grids(),W=Sim.W,H=Sim.H;let bad=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(g.blk[y*W+x])continue;const a=w.R.regionAt(x,y);if(!a){bad++;continue;}
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H||g.blk[ny*W+nx])continue;const b=w.R.regionAt(nx,ny);if(!b||b.id!==a.id)bad++;}}
 assert.equal(bad,0);});
test("every region has a free door tile and a road end",()=>{
 const w=build();w.R.regions.forEach(g=>{const d=w.ctl.doorOf(g.id);assert.ok(d,g.id+" has no door");assert.ok(Sim.free(d.tile[0],d.tile[1]),g.id+" door is blocked");assert.ok(w.V[d.vertex]);});});
test("a path inside one region never starts a trip",()=>{
 const w=build(),s=Sim.state().sims[0];const bed=Sim.state().objs.find(q=>q.type==="bed"&&q.h===0);
 Sim.queueAct("S0",{id:"sleep",obj:bed.id},true);assert.equal(s.tr,undefined);assert.ok(s.act);assert.equal(w.ctl.away(),0);});
test("switched off, the old single grid is back: no trip starts and the sim walks the grid as before",()=>{
 const w=build(),s=Sim.state().sims[0];w.ctl.deactivate();
 Sim.queueAct("S0",cafeSpec(),true);assert.equal(s.tr,undefined);assert.equal(w.ctl.active(),false);assert.ok(s.act&&s.act.obj===cafeSpec().obj);});
test("a sim in the middle of a trip survives serialize and restore",()=>{
 const w=build();Sim.queueAct("S0",cafeSpec(),true);run(w,()=>false,40);
 assert.ok(Sim.state().sims[0].tr);const j=Sim.serialize();Sim.restore(j);
 const s=Sim.state().sims[0];assert.ok(s.tr&&s.xw);
 assert.ok(run(w,()=>!s.tr)>0);assert.equal(w.R.regionAt(s.px,s.py).id,"zone0");});
test("a busy marker without a trip is cleared and the sim is put at its home door",()=>{
 const w=build(),s=Sim.state().sims[2];s.chat={with:null,transit:true};s.px=-5;s.py=-5;w.ctl.tick();
 assert.equal(s.chat,null);assert.equal(w.R.regionAt(s.px,s.py).id,"home1");});
test("a sim that is not inside any region is put home when the walker is switched on",()=>{
 Sim.setBlocker(null);Sim.setRouter(null);Sim.newGame(7);const s=Sim.state().sims[4];s.px=1.5;s.py=1.5;
 const R=Reg.create({Sim:Sim,scale:1.2}),a={};R.regions.forEach((g,i)=>{a[g.id]={x:-110+(i%5)*55,z:-90+Math.floor(i/5)*60};});R.place(a,[],200);
 const V=[],hub=Nav.addVertex(V,0,0);R.regions.forEach(g=>{const o=R.origin(g.id);Nav.link(V,hub,Nav.addVertex(V,o.x,o.z+20));});
 const ctl=T.create({Sim:Sim,Nav:Nav,Reg:R,getV:()=>V});ctl.activate();assert.equal(R.regionAt(s.px,s.py).id,"home2");});
test("create refuses missing parts, and install does nothing without the flags",()=>{
 assert.equal(T.create({}),null);assert.equal(T.install({location:{search:"?game=on"}}),null);assert.equal(T.install({location:{search:"?regions=on"}}),null);});
test("the module uses no network, eval, storage or randomness",()=>{
 const t=require("node:fs").readFileSync(require("node:path").join(__dirname,"..","..","docs","world","lots","transit.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|localStorage|sessionStorage|Math\.random|innerHTML/.test(t));});
