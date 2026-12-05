"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),path=require("node:path");
const dir=path.join(__dirname,"..","..","docs","world");
const G=require(path.join(dir,"primitives.js")),Lay=require(path.join(dir,"layout.js")),M=require(path.join(dir,"model.js"));
const mk=(id,d,type,extra)=>Object.assign({id:id,name:id,d:d,type:type,ev:"specified"},extra||{});
const NODES=[mk("a1","warlab","repo"),mk("a2","warlab","module"),mk("a3","warlab","product"),mk("a4","warlab","site"),mk("a5","warlab","repo"),
 mk("b1","web","repo"),mk("b2","web","civic"),mk("c1","commercial","repo",{vis:"private"}),mk("wl-master","warlab","repo"),mk("x1","nowhere","repo")];
function reference(nodes){
 const LAY=Lay.LAY,byD={},out={};
 nodes.forEach(n=>{if(!LAY[n.d])return;(byD[n.d]=byD[n.d]||[]).push(n);});
 Object.keys(byD).forEach(k=>{const L=LAY[k],arr=byD[k],cols=L.cols,rows=Math.ceil(arr.length/cols);
  arr.forEach((n,i)=>{const c=i%cols,r=Math.floor(i/cols),seed=G.hash(n.id)%997;let H=12+seed%7,w=7,d3=7,top=13,t=n.type;
   if(t==="repo"){w=7.5;d3=7.5;top=H+8;}else if(t==="module"){w=4.4;d3=4.4;H=17+seed%6;top=H+8;}else if(t==="product"){w=8.8;d3=6.4;top=11;}else if(t==="site"){w=4;d3=4;H=25;top=34;}
   out[n.id]={x:L.c[0]+(c-(cols-1)/2)*L.sp,z:L.c[1]+(r-(rows-1)/2)*L.sp,seed,H,w,d3,top};});});
 return out;}
test("a box is five quads of six vertices, thirteen floats each",()=>{const a=[];G.box(a,0,0,0,2,3,2,[1,1,1],[1,0,0,0]);assert.equal(a.length,30*G.STRIDE);});
test("a prism and a pyramid write whole vertices",()=>{const a=[],b=[];G.prism(a,0,0,2,0,3,8,[1,1,1],[1,0,0,0]);G.pyramid(b,0,0,2,2,0,3,[1,1,1],[1,0,0,0]);assert.equal(a.length%G.STRIDE,0);assert.equal(b.length,12*G.STRIDE);});
test("a line box writes twelve segments",()=>{const L=[];G.lineBox(L,0,0,0,2,2,2,[1,1,1]);assert.equal(L.length,12*12);});
test("no geometry goes below the ground",()=>{const a=[];G.box(a,0,0,0,2,3,2,[1,1,1],[1,0,0,0]);G.prism(a,0,0,2,0,3,8,[1,1,1],[1,0,0,0]);for(let i=1;i<a.length;i+=G.STRIDE)assert.ok(a[i]>=0);});
test("layout matches the placement rules copied from city.js, node by node",()=>{
 const ref=reference(NODES),lay=Lay.layout(NODES);
 assert.equal(lay.placed.length,Object.keys(ref).length);
 lay.placed.forEach(p=>{const r=ref[p.id];["x","z","seed","H","w","d3","top"].forEach(k=>assert.equal(p[k],r[k],p.id+"."+k));});});
test("layout gives the first warlab node a known position",()=>{const p=Lay.layout(NODES).placed.find(x=>x.id==="a1");assert.equal(p.x,-15.75);assert.equal(p.z,-39.25);});
test("a node in an unknown district is skipped, not a crash, and the input is not changed",()=>{
 const copy=JSON.stringify(NODES),lay=Lay.layout(NODES);assert.deepEqual(lay.skipped,["x1"]);assert.equal(JSON.stringify(NODES),copy);});
test("layout is deterministic",()=>{assert.deepEqual(Lay.layout(NODES).placed.map(p=>[p.id,p.x,p.z]),Lay.layout(NODES).placed.map(p=>[p.id,p.x,p.z]));});
test("no two canon footprints overlap",()=>{const o=M.create({nodes:NODES}).objects();
 for(let i=0;i<o.length;i++)for(let j=i+1;j<o.length;j++){const a=o[i],b=o[j];const ov=Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.z-b.z)<(a.d+b.d)/2;assert.ok(!ov,a.id+" overlaps "+b.id);}});
test("a private node is never offered as a label, even if it is a landmark",()=>{
 const m=M.create({nodes:[mk("wb-hub","web","repo",{vis:"private"}),mk("wl-master","warlab","repo")]});
 const ids=m.labels({}).map(l=>l.id);assert.ok(!ids.includes("wb-hub"));assert.ok(ids.includes("wl-master"));
 assert.ok(!m.labels({mode:"focus"}).map(l=>l.id).includes("wb-hub"));});
test("at rest only the curated landmarks are labeled",()=>{
 const ids=M.create({nodes:NODES}).labels({}).map(l=>l.id);assert.deepEqual(ids,["wl-master"]);});
const S=(tick,b)=>({tick:tick,b:b});
test("sandbox objects are always layer sandbox with evidence simulation, and canon is not touched",()=>{
 const m=M.create({nodes:NODES}),before=JSON.stringify(m.objects().filter(o=>o.layer==="canon"));
 m.update(S(50,[{id:"sim-1",phase:"building",at:40,born:40},{id:"sim-2",phase:"active",born:10},{id:"sim-3",phase:"renovating",born:5}]));
 const sb=m.objects().filter(o=>o.layer==="sandbox");assert.equal(sb.length,3);sb.forEach(o=>{assert.equal(o.evidence,"simulation");assert.equal(o.vis,"public");});
 assert.equal(JSON.stringify(m.objects().filter(o=>o.layer==="canon")),before);});
test("a building under construction grows with the tick",()=>{
 const m=M.create({nodes:[],buildTicks:30});m.update(S(40,[{id:"sim-4",phase:"building",at:40}]));const h0=m.byId("sim-4").h;
 m.update(S(55,[{id:"sim-4",phase:"building",at:40}]));const h1=m.byId("sim-4").h;m.update(S(80,[{id:"sim-4",phase:"building",at:40}]));const h2=m.byId("sim-4").h;
 assert.ok(h0<h1&&h1<h2&&m.byId("sim-4").progress===1);});
test("update reports what was added, changed and removed",()=>{
 const m=M.create({nodes:[]});let d=m.update(S(1,[{id:"sim-1",phase:"building",at:1}]));assert.deepEqual(d.added,["sim-1"]);
 d=m.update(S(2,[{id:"sim-1",phase:"building",at:1}]));assert.equal(d.changed.length,1);
 d=m.update(S(3,[]));assert.deepEqual(d.removed,["sim-1"]);});
test("a building keeps its plot slot while others come and go",()=>{
 const m=M.create({nodes:[]});m.update(S(1,[{id:"sim-1",phase:"active"},{id:"sim-2",phase:"active"}]));const x=m.byId("sim-2").x,z=m.byId("sim-2").z;
 m.update(S(2,[{id:"sim-2",phase:"active"},{id:"sim-3",phase:"active"}]));assert.equal(m.byId("sim-2").x,x);assert.equal(m.byId("sim-2").z,z);});
test("the same state gives the same objects twice",()=>{
 const st=S(70,[{id:"sim-1",phase:"active"},{id:"sim-2",phase:"building",at:60}]);
 const a=M.create({nodes:NODES});a.update(st);const b=M.create({nodes:NODES});b.update(st);assert.deepEqual(a.objects(),b.objects());});
test("pick boxes cover every object",()=>{const m=M.create({nodes:NODES});m.update(S(5,[{id:"sim-1",phase:"active"}]));assert.equal(m.pickBoxes().length,m.objects().length);});
