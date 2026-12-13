/* Tests for world/lots/city-link.js: the gate road, the venue doors, failure handling and the install hook, on a synthetic copy of the city road graph. Pure logic; no browser. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const N=require("../../docs/world/lots/nav.js"),CL=require("../../docs/world/lots/city-link.js");
const SCALE=1.2,CENTER=[0,-92],OX=24-CENTER[0]/SCALE,OZ=21-CENTER[1]/SCALE,W=48,H=42;
const toWorld=(tx,ty)=>[(tx-OX)*SCALE,(ty-OZ)*SCALE];
function city(){const V=[],R=17.5,n=72;for(let i=0;i<n;i++){const a=i/n*Math.PI*2;N.addVertex(V,Math.cos(a)*R,Math.sin(a)*R);}for(let i=0;i<n;i++)N.link(V,i,(i+1)%n);
 [[0,-1],[1,-.05],[.6,.8],[-.45,.9],[-1,-.05]].forEach(s=>{const a=N.nearest(V,s[0]*R,s[1]*R);N.road(V,a,{x:s[0]*28,z:s[1]*28},{step:4});});
 const south=N.nearest(V,0,R),yard=N.road(V,south,{x:-2.5,z:69},{step:4}).ids.pop();let prev=yard;for(let k=-6;k<=6;k++){const id=N.addVertex(V,-2.5+4*k,77);}
 const row=[];for(let i=V.length-13;i<V.length;i++)row.push(i);for(let i=1;i<row.length;i++)N.link(V,row[i-1],row[i]);N.link(V,yard,row[6]);return V;}
function nodes(){const out=[];[[0,-34],[40,-2],[27,34],[-17,33],[-38,-3]].forEach(c=>{for(let i=0;i<6;i++)out.push({x:c[0]+(i%3-1)*10.5,z:c[1]+(Math.floor(i/3)-.5)*10.5,w:7.5,d3:7.5});});return out;}
const opts=()=>({Nav:N,toWorld:toWorld,W:W,H:H,nodes:nodes()});
test("the gate sits just south of the quarter, and a road joins it to the ring",()=>{
 const V=city(),before=V.length,res=CL.connect(V,opts());assert.equal(res.ok,true,res.reason);
 assert.ok(Math.abs(res.gate.x)<1e-9);assert.ok(Math.abs(res.gate.z-toWorld(24,H+1)[1])<1e-6,"gate z "+res.gate.z);assert.ok(res.gate.z>-70&&res.gate.z<-64);
 assert.deepEqual(res.gate.tile,[24,H-2]);assert.equal(N.components(V),1);assert.equal(res.components,1);assert.equal(V.length,before+res.added);assert.ok(res.added>=12);});
test("every venue can be reached from the gate by road, and the commute lengths are plausible",()=>{
 const V=city(),res=CL.connect(V,opts());assert.equal(res.venues.length,7);
 res.venues.forEach(v=>{const ids=N.route(V,res.gate.vertex,v.vertex);assert.ok(ids,v.id+" unreachable");const len=N.length(N.points(V,ids));
  assert.ok(len>30&&len<260,v.id+" "+Math.round(len));const back=N.route(V,v.vertex,res.gate.vertex);assert.ok(Math.abs(N.length(N.points(V,back))-len)<1e-6,"route is symmetric in length");});
 const far=res.venues.map(v=>N.length(N.points(V,N.route(V,res.gate.vertex,v.vertex))));assert.ok(Math.max(...far)>100,"the far side of the city is a real trip");});
test("a venue door is the front of the building nearest its district, and fixed doors are used as given",()=>{
 const V=city(),res=CL.connect(V,opts()),m=res.venues.find(v=>v.id==="market"),p=res.venues.find(v=>v.id==="plaza");
 assert.ok(Math.hypot(m.x-40,m.z-(-2+8))<12,"market near its district: "+m.x+","+m.z);assert.ok(Math.hypot(p.x-0,p.z-10)<1.6,"plaza "+p.x+","+p.z);
 assert.ok(res.venues.every(v=>typeof v.vertex==="number"&&v.dur>0&&Array.isArray(v.open)));assert.ok(res.venues.find(v=>v.id==="depot").work==="market"&&res.venues.find(v=>v.id==="yard").work==="studio");});
test("the same graph gives the same result, and a second call returns the first without adding vertices",()=>{
 const a=city(),b=city(),ra=CL.connect(a,opts()),rb=CL.connect(b,opts());assert.equal(JSON.stringify(ra),JSON.stringify(rb));assert.equal(JSON.stringify(a),JSON.stringify(b));
 const n=a.length;assert.equal(CL.connect(a,opts()),ra);assert.equal(a.length,n);assert.ok(!Object.keys(a).includes("__lotsLink"),"marker is not enumerable");});
test("with no building list the doors fall back to the district centres, and all venues are still reachable",()=>{
 const V=city(),o=opts();o.nodes=[];const res=CL.connect(V,o);assert.equal(res.ok,true,res.reason);res.venues.forEach(v=>assert.ok(N.route(V,res.gate.vertex,v.vertex),v.id));});
test("failures leave the graph untouched and say why",()=>{
 const V=city(),before=JSON.stringify(V);let o=opts();delete o.Nav;assert.equal(CL.connect(V,o).ok,false);o=opts();o.toWorld=null;assert.match(CL.connect(V,o).reason,/world transform/);
 assert.match(CL.connect([],opts()).reason,/missing|small/);const two=city();N.addVertex(two,500,500);assert.match(CL.connect(two,opts()).reason,/not connected/);
 const near=opts();near.toWorld=()=>[0,-5];const rn=CL.connect(V,near);assert.equal(rn.ok,false);assert.match(rn.reason,/too close/);assert.equal(JSON.stringify(V),before);});
function fakeRoot(search,withV){const hooks={},logs=[];const api={onFrame:(n,f)=>{hooks[n]=f;return true;},off:n=>{delete hooks[n];}};
 const layer={toWorld:toWorld,sim:{W:W,H:H},city:null};return {hooks:hooks,logs:logs,layer:layer,root:{location:{search:search},CityAPI:api,LotsCity:layer,LotsNav:N,console:{info:m=>logs.push(m),warn:m=>logs.push("WARN "+m)},__crx:{nodes:()=>nodes().map(n=>[n.x,n.z,n.w,n.d3])}}};}
test("install waits for the road graph, joins it once, stores the result and removes its hook",()=>{
 const f=fakeRoot("?game=on");assert.equal(CL.install(f.root),true);assert.ok(f.hooks["lots-city-link"]);
 f.hooks["lots-city-link"]({V:[]});assert.equal(f.layer.city,null);assert.ok(f.hooks["lots-city-link"],"still waiting");
 const V=city();f.hooks["lots-city-link"]({V:V});assert.equal(f.layer.city.ok,true);assert.equal(f.root.__citylink,f.layer.city);assert.equal(f.hooks["lots-city-link"],undefined);assert.equal(f.logs.length,1);assert.match(f.logs[0],/city link: gate road and 7 venues/);});
test("install does nothing without ?game=on, without the Lots layer, or without the nav module; a missing graph gives up with one warning",()=>{
 assert.equal(CL.install(fakeRoot("").root),null);const a=fakeRoot("?game=on");delete a.root.LotsCity;assert.equal(CL.install(a.root),null);const b=fakeRoot("?game=on");delete b.root.LotsNav;assert.equal(CL.install(b.root),null);
 const c=fakeRoot("?game=on");CL.install(c.root);for(let i=0;i<900;i++)c.hooks["lots-city-link"]&&c.hooks["lots-city-link"]({V:null});assert.equal(c.hooks["lots-city-link"],undefined);assert.equal(c.logs.length,1);assert.match(c.logs[0],/WARN city link: no road graph/);
 const d=fakeRoot("?game=on");CL.install(d.root);d.hooks["lots-city-link"]({V:(()=>{const x=city();N.addVertex(x,900,900);return x;})()});assert.equal(d.layer.city.ok,false);assert.match(d.logs[0],/not joined/);});
test("the module has no DOM, network, storage, eval or randomness",()=>{
 const src=require("fs").readFileSync(require("path").join(__dirname,"../../docs/world/lots/city-link.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["document","fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","Math.random","Date.now","innerHTML"].forEach(w=>assert.ok(!src.includes(w),w));});
