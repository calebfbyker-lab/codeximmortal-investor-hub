/* Tests for world/lots/nav.js: A* against a brute-force shortest path on random road networks, extending the city graph with a new road, and walkers. Pure logic; no browser. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const N=require("../../docs/world/lots/nav.js");
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function cityLike(){const V=[];const R=17.5,n=72;for(let i=0;i<n;i++){const a=i/n*Math.PI*2;N.addVertex(V,Math.cos(a)*R,Math.sin(a)*R);}for(let i=0;i<n;i++)N.link(V,i,(i+1)%n);
 const spokes=[[0,-1],[1,0],[0.6,0.8],[-0.45,0.9],[-1,0]];spokes.forEach(s=>{const a=N.nearest(V,s[0]*R,s[1]*R);N.road(V,a,{x:s[0]*40,z:s[1]*40},{step:4});});return V;}
function dijkstra(V,a,b){const d=new Array(V.length).fill(Infinity),done=new Array(V.length).fill(false);d[a]=0;for(let it=0;it<V.length;it++){let u=-1,bd=Infinity;for(let i=0;i<V.length;i++)if(!done[i]&&d[i]<bd){bd=d[i];u=i;}if(u<0)break;done[u]=true;V[u].a.forEach(e=>{if(d[u]+e[1]<d[e[0]])d[e[0]]=d[u]+e[1];});}return d[b];}
test("link is symmetric, weighted by straight-line length, and never doubled",()=>{
 const V=[];const a=N.addVertex(V,0,0),b=N.addVertex(V,3,4);assert.equal(N.link(V,a,b),true);assert.equal(N.link(V,b,a),false);assert.equal(N.link(V,a,a),false);
 assert.deepEqual(V[a].a,[[b,5]]);assert.deepEqual(V[b].a,[[a,5]]);});
test("route matches a brute-force shortest path on 40 random networks",()=>{
 for(let seed=1;seed<=40;seed++){const r=rng(seed),V=[];const n=25+Math.floor(r()*25);for(let i=0;i<n;i++)N.addVertex(V,r()*100,r()*100);
  for(let i=1;i<n;i++)N.link(V,i,Math.floor(r()*i));for(let k=0;k<n;k++)N.link(V,Math.floor(r()*n),Math.floor(r()*n));
  for(let q=0;q<8;q++){const a=Math.floor(r()*n),b=Math.floor(r()*n),ids=N.route(V,a,b);assert.ok(ids,"seed "+seed);assert.equal(ids[0],a);assert.equal(ids[ids.length-1],b);
   const len=N.length(N.points(V,ids));assert.ok(Math.abs(len-dijkstra(V,a,b))<1e-6,"seed "+seed+" "+len+" vs "+dijkstra(V,a,b));}}});
test("an unreachable or unknown vertex gives null, and a trip to yourself is one vertex",()=>{
 const V=[];const a=N.addVertex(V,0,0),b=N.addVertex(V,5,0),c=N.addVertex(V,50,50);N.link(V,a,b);
 assert.equal(N.route(V,a,c),null);assert.equal(N.reachable(V,a,b),true);assert.equal(N.route(V,a,99),null);assert.deepEqual(N.route(V,a,a),[a]);assert.equal(N.components(V),2);});
test("routes are deterministic: equal-length alternatives always resolve the same way",()=>{
 const mk=()=>{const V=[];[[0,0],[5,5],[5,-5],[10,0]].forEach(p=>N.addVertex(V,p[0],p[1]));N.link(V,0,1);N.link(V,0,2);N.link(V,1,3);N.link(V,2,3);return V;};
 const a=N.route(mk(),0,3),b=N.route(mk(),0,3);assert.deepEqual(a,b);assert.deepEqual(a,[0,1,3]);});
test("road() lays a chain from the graph to a new point, joins it, and refuses a far anchor",()=>{
 const V=cityLike(),before=V.length,c0=N.components(V);assert.equal(c0,1);
 const north=N.nearest(V,0,-30),gate={x:0,z:-68},r=N.road(V,north,gate,{step:4});assert.ok(r&&r.ids.length>=8);assert.equal(r.anchor,north);
 const last=r.ids[r.ids.length-1];assert.equal(V[last].x,0);assert.ok(Math.abs(V[last].z+68)<1e-9);assert.equal(V.length,before+r.ids.length);assert.equal(N.components(V),1);
 const ids=N.route(V,N.nearest(V,40,0),last);assert.ok(ids&&ids.length>3);
 assert.equal(N.road(V,{x:500,z:500},{x:0,z:0},{}),null);assert.ok(N.road(V,{x:500,z:500},{x:0,z:0},{maxSnap:1e9}));});
test("a commute across the city is long but finite, and ring vertices are used when shorter",()=>{
 const V=cityLike(),a=N.nearest(V,0,-17.5),b=N.nearest(V,17.5,0),ids=N.route(V,a,b),len=N.length(N.points(V,ids));
 assert.ok(len<17.5*Math.PI/2*1.05,"a quarter of the ring is the shortest way: "+len);assert.ok(ids.length<=20);});
test("a walker moves exactly the distance it is given, crosses corners, reports done once, and is JSON-safe",()=>{
 const w=N.walker([[0,0],[10,0],[10,10]]);assert.equal(w.total,20);N.step(w,4);assert.deepEqual([w.x,w.z],[4,0]);assert.ok(Math.abs(w.yaw-Math.PI/2)<1e-9);
 N.step(w,8);assert.deepEqual([w.x,w.z],[10,2]);assert.ok(Math.abs(w.yaw-0)<1e-9);assert.equal(w.done,false);
 const copy=JSON.parse(JSON.stringify(w));N.step(copy,1);assert.deepEqual([copy.x,copy.z],[10,3]);assert.deepEqual([w.x,w.z],[10,2]);
 N.step(w,100);assert.deepEqual([w.x,w.z],[10,10]);assert.equal(w.done,true);N.step(w,5);assert.deepEqual([w.x,w.z],[10,10]);
 const z=N.walker([[1,1]]);assert.equal(z.done,true);const d=N.walker([[0,0],[0,0],[3,0]]);N.step(d,1);assert.deepEqual([d.x,d.z],[1,0]);});
test("the module has no DOM, network, storage, eval or randomness",()=>{
 const src=require("fs").readFileSync(require("path").join(__dirname,"../../docs/world/lots/nav.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["document","window","fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","Math.random","Date.now","innerHTML"].forEach(w=>assert.ok(!src.includes(w),w));});
