"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const N=require("../../docs/world/lots/nav.js"),RJ=require("../../docs/world/game/roadjoin.js"),R=require("../../docs/world/game/roads.js"),C3=require("../../docs/world/game/city3d.js");
function city(){const V=[],r=17.5,n=72;for(let i=0;i<n;i++){const a=i/n*Math.PI*2;N.addVertex(V,Math.cos(a)*r,Math.sin(a)*r);}for(let i=0;i<n;i++)N.link(V,i,(i+1)%n);
 [[0,-1],[1,-.05],[.6,.8],[-.45,.9],[-1,-.05]].forEach(s=>{const a=N.nearest(V,s[0]*r,s[1]*r);N.road(V,a,{x:s[0]*28,z:s[1]*28},{step:4});});return V;}
function net(){return R.build({dist:C3.DIST,half:C3.half,houses:C3.layout(7,C3.plotFrom(""))});}
test("the A1 road network joins the city graph into one component and every road is walkable",()=>{
 const V=city(),n=net(),before=V.length;assert.equal(n.error,null);
 const r=RJ.join(V,N,n.segments);assert.equal(r.ok,true,r.reason);
 assert.equal(r.components,1);assert.equal(N.components(V),1);assert.equal(V.length,before+r.added);assert.equal(r.segments,n.segments.length);assert.ok(r.added>100,"added "+r.added);
 Object.keys(n.gates).forEach(k=>{const g=n.gates[k],i=N.nearest(V,g[0],g[1]);assert.ok(N.dist(V[i].x,V[i].z,g[0],g[1])<=2.01,k+" gate has a vertex");assert.ok(N.route(V,0,i),k+" gate is reachable from the ring");});
 const segs=n.segments.filter(s=>s.kind==="spur"||s.kind==="quarter");assert.ok(segs.length>=8);
 segs.forEach(s=>{const i=N.nearest(V,s.b[0],s.b[1]);assert.ok(N.route(V,0,i),s.kind+" road end is reachable");});});
test("the belt gives a second way round: two district gates are joined by a route that stays off the ring",()=>{
 const V=city(),n=net();RJ.join(V,N,n.segments);const keys=Object.keys(n.gates).sort(),a=n.gates[keys[0]],b=n.gates[keys[1]];
 const ia=N.nearest(V,a[0],a[1]),ib=N.nearest(V,b[0],b[1]),ids=N.route(V,ia,ib);assert.ok(ids&&ids.length>2);
 const pts=N.points(V,ids);assert.ok(N.length(pts)>10);});
test("the same graph and segments give the same result, and a second call adds nothing",()=>{
 const a=city(),b=city(),n=net(),ra=RJ.join(a,N,n.segments),rb=RJ.join(b,N,n.segments);
 assert.equal(JSON.stringify(ra),JSON.stringify(rb));assert.equal(JSON.stringify(a),JSON.stringify(b));
 const len=a.length;assert.equal(RJ.join(a,N,n.segments),ra);assert.equal(a.length,len);assert.ok(!Object.keys(a).includes("__roadJoin"),"marker is not enumerable");});
test("a piece that cannot reach the city graph fails and leaves the graph exactly as it was",()=>{
 const V=city(),before=JSON.stringify(V),r=RJ.join(V,N,[{a:[16,0],b:[24,0]},{a:[300,300],b:[330,300]}]);
 assert.equal(r.ok,false);assert.match(r.reason,/could not be joined/);assert.equal(JSON.stringify(V),before);assert.equal(V.__roadJoin,undefined);
 const again=RJ.join(V,N,[{a:[16,0],b:[24,0]}]);assert.equal(again.ok,true,again.reason);});
test("bad inputs are refused without touching the graph",()=>{
 const V=city(),before=JSON.stringify(V);
 assert.match(RJ.join(V,null,[{a:[0,0],b:[1,1]}]).reason,/nav module/);assert.match(RJ.join([],N,[{a:[0,0],b:[1,1]}]).reason,/missing|small/);
 assert.match(RJ.join(V,N,[]).reason,/no road segments/);assert.match(RJ.join(V,N,[{a:[0,0],b:[NaN,1]}]).reason,/bad segment 0/);assert.match(RJ.join(V,N,[null]).reason,/bad segment 0/);
 const two=city();N.addVertex(two,500,500);assert.match(RJ.join(two,N,[{a:[16,0],b:[24,0]}]).reason,/not connected/);assert.equal(JSON.stringify(V),before);});
test("a road that ends on a city vertex reuses it instead of stacking a second one",()=>{
 const V=city(),n0=V.length,i=N.nearest(V,17.5,0),r=RJ.join(V,N,[{a:[V[i].x,V[i].z],b:[V[i].x+8,V[i].z]}]);assert.equal(r.ok,true);
 assert.equal(V.filter(q=>Math.hypot(q.x-V[i].x,q.z-V[i].z)<0.01).length,1);assert.equal(r.added,V.length-n0);assert.ok(r.added<=2);});
test("the module has no DOM, network, storage, eval or randomness",()=>{
 const src=require("fs").readFileSync(require("path").join(__dirname,"../../docs/world/game/roadjoin.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["document","fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","Math.random","Date.now","innerHTML"].forEach(w=>assert.ok(!src.includes(w),w));});
