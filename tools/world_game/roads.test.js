"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const R=require("../../docs/world/game/roads.js"),C3=require("../../docs/world/game/city3d.js");
const SRC=path.join(__dirname,"../../docs/world/game/roads.js");
const PLOT=C3.plotFrom(""),KINDS=["belt","link","stub","spur","quarter"],Q=R.QUARTER;
function houses(){return C3.layout(7,PLOT);}
function net(extra){return R.build(Object.assign({dist:C3.DIST,half:C3.half,houses:houses()},extra||{}));}
function rectOf(k,m){const d=C3.DIST[k],h=C3.half(k);return {x0:d.c[0]-h[0]-m,x1:d.c[0]+h[0]+m,z0:d.c[1]-h[1]-m,z1:d.c[1]+h[1]+m};}
function boxOf(cx,cz,hw,hd,m){return {x0:cx-hw-m,x1:cx+hw+m,z0:cz-hd-m,z1:cz+hd+m};}
function dRect(p,r){return Math.hypot(Math.max(r.x0-p[0],0,p[0]-r.x1),Math.max(r.z0-p[1],0,p[1]-r.z1));}
function samples(s,n){const out=[];for(let i=0;i<=n;i++){const t=i/n;out.push([s.a[0]+(s.b[0]-s.a[0])*t,s.a[1]+(s.b[1]-s.a[1])*t]);}return out;}
function minDist(s,r){return Math.min.apply(null,samples(s,80).map(p=>dRect(p,r)));}
function strictlyInside(s,r){return samples(s,80).some(p=>p[0]>r.x0+.02&&p[0]<r.x1-.02&&p[1]>r.z0+.02&&p[1]<r.z1-.02);}
function allDistricts(m){return Object.keys(C3.DIST).map(k=>rectOf(k,m));}
function allPads(m){return houses().map(h=>boxOf(h.x,h.z,R.PAD_HALF,R.PAD_HALF,m));}
function kind(o,k){return o.segments.filter(s=>s.kind===k);}

test("the clearances are ordered so a road can sit between two buildings",function(){
  assert.ok(R.ROAD_HALF<R.CLEAR&&R.CLEAR<R.GATE);assert.equal(R.RING_OUT,16);assert.equal(R.PAD_HALF,4);});
test("it builds a network with every kind of road and a drawable number of segments",function(){
  const o=net();assert.equal(o.error,null);
  KINDS.forEach(k=>assert.ok(kind(o,k).length>0,k));
  assert.ok(o.segments.length>=30&&o.segments.length<=64,"segments "+o.segments.length);
  assert.ok(kind(o,"link").length>=3);assert.equal(kind(o,"stub").length,6);assert.equal(kind(o,"spur").length>=7,true);assert.equal(kind(o,"quarter").length,1);});
test("the result is deterministic, whole numbers of the same shape, finite, in bounds and marked simulation",function(){
  const a=net(),b=net();assert.equal(JSON.stringify(a),JSON.stringify(b));
  a.segments.forEach(s=>{assert.ok(KINDS.includes(s.kind));assert.equal(s.layer,"simulation");assert.equal(s.game,s.kind==="spur"||s.kind==="quarter");
    [s.a,s.b].forEach(p=>{assert.ok(isFinite(p[0])&&isFinite(p[1]));assert.ok(Math.abs(p[0])<=120&&Math.abs(p[1])<=120);});
    assert.ok(Math.hypot(s.a[0]-s.b[0],s.a[1]-s.b[1])>0.5,"no zero-length road");});});
test("each district has a gate on its far side, exactly one gate-width outside its edge",function(){
  const o=net();assert.deepEqual(Object.keys(o.gates).sort(),Object.keys(C3.DIST).sort());
  Object.keys(o.gates).forEach(k=>{const g=o.gates[k],d=C3.DIST[k],r=rectOf(k,0),len=Math.hypot(d.c[0],d.c[1]);
    assert.ok(Math.abs(dRect(g,r)-R.GATE)<.01,k+" gate is "+dRect(g,r)+" from its district");
    assert.ok((g[0]-d.c[0])*d.c[0]/len+(g[1]-d.c[1])*d.c[1]/len>0,k+" gate is on the far side");});});
test("each stub joins its gate to the edge of its own district",function(){
  const o=net();kind(o,"stub").forEach(s=>{const hit=Object.keys(o.gates).find(k=>Math.hypot(o.gates[k][0]-s.a[0],o.gates[k][1]-s.a[1])<.01);
    assert.ok(hit,"stub starts at a gate");assert.ok(dRect(s.b,rectOf(hit,0))<.01,"stub ends on the "+hit+" edge");});});
test("no road runs through a district, a house pad, the Game quarter or the Lots quarter",function(){
  const o=net(),obs=allDistricts(0).concat(allPads(0),[boxOf(Q.x,Q.z,Q.hw,Q.hd,0),boxOf(R.LOTS.x,R.LOTS.z,R.LOTS.hw,R.LOTS.hd,0)]);
  o.segments.forEach(s=>obs.forEach(r=>assert.ok(!strictlyInside(s,r),s.kind+" "+JSON.stringify(s.a)+" enters a building")));});
test("belt and link roads keep 1.69 clear of every district, pad and the Game quarter, so a 3-wide road touches nothing",function(){
  const o=net(),obs=allDistricts(0).concat(allPads(0),[boxOf(Q.x,Q.z,Q.hw,Q.hd,0)]);
  o.segments.filter(s=>s.kind==="belt"||s.kind==="link").forEach(s=>obs.forEach(r=>assert.ok(minDist(s,r)>=R.CLEAR-.011,s.kind+" "+JSON.stringify(s.a)+" is "+minDist(s,r).toFixed(2)+" from a building")));});
test("spurs and the quarter road also keep 1.69 clear of every building except the one they end at",function(){
  const o=net(),pads=allPads(0).concat([boxOf(Q.x,Q.z,Q.hw,Q.hd,0)]),dists=allDistricts(0);
  o.segments.filter(s=>s.kind==="spur"||s.kind==="quarter").forEach(s=>{
    pads.filter(r=>dRect(s.a,r)>.01&&dRect(s.b,r)>.01).concat(dists).forEach(r=>assert.ok(minDist(s,r)>=R.CLEAR-.011,s.kind+" "+JSON.stringify(s.a)+" is "+minDist(s,r).toFixed(2)+" from a building"));});});
test("no road enters the plaza of the ring road, and links start on the ring",function(){
  const o=net();o.segments.forEach(s=>samples(s,80).forEach(p=>assert.ok(Math.hypot(p[0],p[1])>=15.49,"enters the plaza")));
  let ring=0;kind(o,"link").forEach(s=>{if(Math.abs(Math.hypot(s.a[0],s.a[1])-16)<.01)ring++;});assert.ok(ring>=3,"links on the ring "+ring);});
test("every house has a spur that ends on the edge of its own pad, starting at the gate of its own district",function(){
  const o=net();houses().forEach((h,i)=>{const pad=boxOf(h.x,h.z,R.PAD_HALF,R.PAD_HALF,0),ends=kind(o,"spur").filter(s=>dRect(s.b,pad)<.01);
    assert.ok(ends.length>=1,"house "+i+" has a spur");
    const chain=ends[0];let cur=chain,guard=0;const gate=o.gates[h.district];
    while(guard++<8){const prev=kind(o,"spur").find(s=>s!==cur&&Math.hypot(s.b[0]-cur.a[0],s.b[1]-cur.a[1])<.01);if(!prev)break;cur=prev;}
    assert.ok(Math.hypot(cur.a[0]-gate[0],cur.a[1]-gate[1])<.01,"house "+i+" spur chain starts at the "+h.district+" gate");});});
test("the Game quarter has a road from the nearest gate to the edge of its pad",function(){
  const o=net(),q=kind(o,"quarter")[0];assert.equal(o.quarterGate,"warlab");
  assert.ok(Math.hypot(q.a[0]-o.gates.warlab[0],q.a[1]-o.gates.warlab[1])<.01);assert.ok(dRect(q.b,boxOf(Q.x,Q.z,Q.hw,Q.hd,0))<.01);});
function components(o){const pts=[],par=[];function id(p){for(let i=0;i<pts.length;i++)if(Math.hypot(pts[i][0]-p[0],pts[i][1]-p[1])<.05)return i;pts.push(p);par.push(pts.length-1);return pts.length-1;}
  function f(x){while(par[x]!==x){par[x]=par[par[x]];x=par[x];}return x;}function u(a,b){par[f(a)]=f(b);}
  o.segments.forEach(s=>{u(id(s.a),id(s.b));});
  const ringIdx=[];pts.forEach((p,i)=>{if(Math.abs(Math.hypot(p[0],p[1])-16)<.01)ringIdx.push(i);});
  for(let i=1;i<ringIdx.length;i++)u(ringIdx[0],ringIdx[i]);
  return {f:f,id:id,ring:ringIdx.length?ringIdx[0]:-1,pts:pts};}
test("one connected network: the ring reaches every gate through the links, and every house and the Game quarter hang off a gate",function(){
  const o=net(),c=components(o);assert.ok(c.ring>=0);const root=c.f(c.ring);
  Object.keys(o.gates).forEach(k=>assert.equal(c.f(c.id(o.gates[k])),root,k+" gate is on the network"));
  kind(o,"spur").concat(kind(o,"quarter")).forEach(s=>{assert.equal(c.f(c.id(s.a)),root);assert.equal(c.f(c.id(s.b)),root);});});
test("only the link roads touch the ring, so the links are what join the new roads to the city",function(){
  const o=net();o.segments=o.segments.filter(s=>s.kind!=="link");assert.equal(components(o).ring,-1);
  assert.ok(net().segments.filter(s=>s.kind==="link").length>=3);});
test("it builds with no houses, and builds for a different set of districts",function(){
  const a=R.build({dist:C3.DIST,half:C3.half,houses:[]});assert.equal(a.error,null);assert.equal(kind(a,"spur").length,0);
  const d={a:{c:[0,-40],cols:2,sp:10,count:4},b:{c:[40,0],cols:2,sp:10,count:4},c:{c:[-40,0],cols:2,sp:10,count:4}};
  const b=R.build({dist:d,half:k=>[12,12],houses:[],quarter:{x:0,z:-70,hw:5,hd:3}});assert.equal(b.error,null,b.error);assert.equal(Object.keys(b.gates).length,3);});
test("it fails with a message and no roads, never a half network",function(){
  [[{dist:C3.DIST},"half"],[{dist:{},half:C3.half},"district"]].forEach(a=>{const o=R.build(a[0]);assert.ok(o.error&&o.error.indexOf(a[1])>=0,o.error);assert.deepEqual(o.segments,[]);});
  const g=net().gates.web,o=R.build({dist:C3.DIST,half:C3.half,houses:[{x:g[0],z:g[1],district:"web"}]});
  assert.ok(o.error&&/inside a building|cross a building|no belt route/.test(o.error),o.error);assert.deepEqual(o.segments,[]);
  const u=R.build({dist:C3.DIST,half:C3.half,houses:[{x:0,z:0,district:"nowhere"}]});assert.ok(/unknown district nowhere/.test(u.error),u.error);assert.deepEqual(u.segments,[]);});
test("it is quick enough to run every time the layout changes",function(){
  const t=Date.now();for(let i=0;i<5;i++)net();assert.ok(Date.now()-t<2500,"five builds took "+(Date.now()-t)+" ms");});
test("the source uses no DOM, eval, storage or network calls",function(){
  const src=fs.readFileSync(SRC,"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  ["innerHTML","eval(","new Function","localStorage","sessionStorage","fetch(","XMLHttpRequest","document.","window.","Math.random","Date.now"].forEach(w=>assert.ok(!src.includes(w),w));});
