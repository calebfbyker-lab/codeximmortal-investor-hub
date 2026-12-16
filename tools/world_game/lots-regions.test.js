const test=require("node:test"),assert=require("node:assert/strict");
const Sim=require("../../docs/world/lots/sim.js"),Reg=require("../../docs/world/lots/regions.js");
function fresh(opts){Sim.newGame(7);return Reg.create(Object.assign({Sim:Sim},opts||{}));}
function houses(){return Sim.HPOS.map((p,i)=>({x:-60+i*20,z:-40}));}
function venues(){const v={};["market","plaza","briefing","research","gallery"].forEach((id,i)=>{v[id]={x:-50+i*25,z:30};});return v;}
test("14 regions that do not overlap and sit inside the grid",()=>{
 const R=fresh();assert.ok(R);assert.equal(R.regions.length,14);
 let n=0;for(let y=0;y<Sim.H;y++)for(let x=0;x<Sim.W;x++)if(R.inside(x,y))n++;
 assert.equal(n,R.regions.reduce((s,r)=>s+r.tw*r.th,0));});
test("every home object and every zone object lies in exactly its own region",()=>{
 const R=fresh(),S=Sim.state();let seen=0;
 S.objs.forEach(o=>{if(o.type==="tree")return;const g=R.regionAt(o.x,o.y);
  assert.ok(g,o.type+" at "+o.x+","+o.y+" is in no region");
  if(o.h!==null)assert.equal(g.id,"home"+o.h);else assert.equal(g.kind,"zone");seen++;});
 assert.ok(seen>50);});
test("every sim starts inside its own home region",()=>{
 const R=fresh();Sim.state().sims.forEach(s=>{assert.equal(R.regionAt(s.px,s.py).id,"home"+s.h);});});
test("before place, toWorld is the legacy map and toTile is null",()=>{
 const R=fresh({legacy:(x,y)=>[x*2,y*2]});assert.deepEqual(R.toWorld(5,6),[10,12]);assert.equal(R.toTile(1,1),null);assert.equal(R.placed(),false);});
test("place puts every region beside its anchor and toWorld and toTile are inverses",()=>{
 const R=fresh(),a=Reg.anchorsFrom(Sim,houses(),venues());assert.deepEqual(a.missing,[]);
 const rep=R.place(a.anchors,[],150);assert.equal(rep.ok,true,rep.reason);assert.equal(rep.placed,14);
 R.regions.forEach(g=>{const w=R.toWorld(g.tx+1.25,g.ty+2.5),t=R.toTile(w[0],w[1]);
  assert.ok(Math.abs(t[0]-(g.tx+1.25))<1e-9&&Math.abs(t[1]-(g.ty+2.5))<1e-9);});});
test("regions never overlap each other or an obstacle",()=>{
 const R=fresh(),a=Reg.anchorsFrom(Sim,houses(),venues()),h=houses(),obs=h.map(p=>({x:p.x,z:p.z,w:10,d:10}));
 const rep=R.place(a.anchors,obs,150);assert.equal(rep.ok,true,rep.reason);
 const boxes=R.regions.map(g=>{const p=R.origin(g.id);return {id:g.id,x0:p.x,x1:p.x+g.tw*R.scale,z0:p.z,z1:p.z+g.th*R.scale};});
 for(let i=0;i<boxes.length;i++){for(let j=i+1;j<boxes.length;j++){const A=boxes[i],B=boxes[j];assert.ok(!(A.x0<B.x1&&B.x0<A.x1&&A.z0<B.z1&&B.z0<A.z1),A.id+" overlaps "+B.id);}
  obs.forEach(q=>{assert.ok(!(boxes[i].x0<q.x+q.w/2&&q.x-q.w/2<boxes[i].x1&&boxes[i].z0<q.z+q.d/2&&q.z-q.d/2<boxes[i].z1),boxes[i].id+" overlaps an obstacle");});}});
test("placement is deterministic",()=>{
 const a=Reg.anchorsFrom(Sim,houses(),venues()).anchors,A=fresh(),B=fresh();A.place(a,[],150);B.place(a,[],150);
 A.regions.forEach(g=>assert.deepEqual(A.origin(g.id),B.origin(g.id)));});
test("placement is all or nothing and fails closed",()=>{
 const R=fresh({legacy:()=>[0,0]}),a=Reg.anchorsFrom(Sim,houses(),venues()).anchors,rep=R.place(a,[],10);
 assert.equal(rep.ok,false);assert.ok(rep.failed.length>0);assert.equal(R.placed(),false);assert.deepEqual(R.toWorld(3,3),[0,0]);
 delete a.zone3;const rep2=R.place(a,[],150);assert.equal(rep2.ok,false);assert.ok(/zone3/.test(rep2.reason));});
test("missing venues are reported, not guessed",()=>{
 const a=Reg.anchorsFrom(Sim,houses(),{market:{x:1,z:1}});assert.ok(a.missing.indexOf("zone3")>=0);});
test("mask blocks every tile outside a region and no tile inside one",()=>{
 const R=fresh(),m=R.mask();assert.equal(m(0,0),true);assert.equal(m(-1,5),true);assert.equal(m(R.regions[0].tx,R.regions[0].ty),false);});
test("each region has a free door tile on its south row",()=>{
 const R=fresh(),S=Sim.state();R.regions.forEach(g=>{const d=R.doorTile(g.id,(x,y)=>Sim.free(x,y));
  assert.ok(d,g.id+" has no door");assert.equal(R.regionAt(d[0],d[1]).id,g.id);assert.equal(d[1],g.ty+g.th-1,g.id+" door is not on the south row");});});
