/* Tests for the game link in world/lots/city-link.js: the game roads joined into the walking graph, the kernel buildings as venues, the one-name-one-place rename, and install waiting for the game layer. Pure logic; no browser. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const N=require("../../docs/world/lots/nav.js"),CL=require("../../docs/world/lots/city-link.js"),RJ=require("../../docs/world/game/roadjoin.js"),R=require("../../docs/world/game/roads.js"),C3=require("../../docs/world/game/city3d.js");
const SCALE=1.2,CENTER=[0,-92],OX=24-CENTER[0]/SCALE,OZ=21-CENTER[1]/SCALE,W=48,H=42;
const toWorld=(tx,ty)=>[(tx-OX)*SCALE,(ty-OZ)*SCALE];
function city(){const V=[],r=17.5,n=72;for(let i=0;i<n;i++){const a=i/n*Math.PI*2;N.addVertex(V,Math.cos(a)*r,Math.sin(a)*r);}for(let i=0;i<n;i++)N.link(V,i,(i+1)%n);
 [[0,-1],[1,-.05],[.6,.8],[-.45,.9],[-1,-.05]].forEach(s=>{const a=N.nearest(V,s[0]*r,s[1]*r);N.road(V,a,{x:s[0]*28,z:s[1]*28},{step:4});});return V;}
function nodes(){const out=[];[[0,-34],[40,-2],[27,34],[-17,33],[-38,-3]].forEach(c=>{for(let i=0;i<6;i++)out.push({x:c[0]+(i%3-1)*10.5,z:c[1]+(Math.floor(i/3)-.5)*10.5,w:7.5,d3:7.5});});return out;}
const net=()=>R.build({dist:C3.DIST,half:C3.half,houses:C3.layout(7,C3.plotFrom(""))});
const gameOpts=()=>({Nav:N,toWorld:toWorld,W:W,H:H,nodes:nodes(),roads:net().segments,sites:C3.SITES,RoadJoin:RJ});
function rectDist(p,s){const dx=Math.max(s.x-s.hw-p.x,0,p.x-(s.x+s.hw)),dz=Math.max(s.z-s.hd-p.z,0,p.z-(s.z+s.hd));return Math.hypot(dx,dz);}
test("with the game link on, the game roads are walkable and the venues include the kernel buildings",()=>{
 const V=city(),res=CL.connect(V,gameOpts());assert.equal(res.ok,true,res.reason);
 assert.equal(res.venues.length,10);assert.deepEqual(res.venues.map(v=>v.id).sort(),["briefing","council","depot","gallery","market","plaza","research","war","workshop","yard"]);
 assert.equal(res.roads.segments,net().segments.length);assert.ok(res.roads.added>100);assert.equal(N.components(V),1);assert.ok(res.added>=res.roads.added,"the venue and gate roads come on top of the game roads");
 res.venues.forEach(v=>{const ids=N.route(V,res.gate.vertex,v.vertex);assert.ok(ids,v.id+" unreachable");});});
test("each kernel venue has its door on the building, and the Market square moves to the Marketplace",()=>{
 const V=city(),res=CL.connect(V,gameOpts()),S=C3.SITES,by=id=>res.venues.find(v=>v.id===id);
 [["council","council"],["war","war"],["workshop","yard"],["market","market"]].forEach(p=>{const v=by(p[0]);assert.ok(rectDist(v,S[p[1]])<=3,p[0]+" door is "+rectDist(v,S[p[1]]).toFixed(2)+" from its building");});
 assert.equal(by("market").name,"Marketplace");assert.equal(by("council").name,"Council hall");assert.equal(by("war").name,"War memorial");
 assert.ok(Math.hypot(by("market").x-40,by("market").z-6)>8,"the market is no longer at the old commercial-district door");});
test("one name means one place: no two venues share a name, and the Lots workplace is the Studio workshop",()=>{
 const V=city(),res=CL.connect(V,gameOpts()),names=res.venues.map(v=>v.name);
 assert.equal(new Set(names).size,names.length);assert.equal(res.venues.find(v=>v.id==="yard").name,"Studio workshop");assert.equal(res.venues.find(v=>v.id==="yard").work,"studio");
 assert.equal(res.venues.find(v=>v.id==="workshop").name,"Workshop Yard");assert.equal(res.venues.find(v=>v.id==="depot").work,"market");
 const plain=CL.connect(city(),{Nav:N,toWorld:toWorld,W:W,H:H,nodes:nodes()});assert.equal(plain.venues.length,7);assert.equal(plain.venues.find(v=>v.id==="market").name,"Market square");assert.equal(plain.roads,null);});
test("every kernel venue has a plausible commute and a complete venue record",()=>{
 const V=city(),res=CL.connect(V,gameOpts());
 ["council","war","workshop","market"].forEach(id=>{const v=res.venues.find(q=>q.id===id),ids=N.route(V,res.gate.vertex,v.vertex),len=N.length(N.points(V,ids));
  assert.ok(len>10&&len<300,id+" "+Math.round(len));assert.ok(v.dur>0&&Array.isArray(v.open)&&v.open[0]<v.open[1]&&v.fx&&typeof v.vertex==="number",id);});});
test("the game link is deterministic and idempotent, and a failed road join leaves the graph exactly as it was",()=>{
 const a=city(),b=city(),ra=CL.connect(a,gameOpts()),rb=CL.connect(b,gameOpts());assert.equal(JSON.stringify(ra),JSON.stringify(rb));assert.equal(JSON.stringify(a),JSON.stringify(b));
 const n=a.length;assert.equal(CL.connect(a,gameOpts()),ra);assert.equal(a.length,n);
 const V=city(),before=JSON.stringify(V),o=gameOpts();o.roads=o.roads.concat([{a:[400,400],b:[430,400]}]);const bad=CL.connect(V,o);
 assert.equal(bad.ok,false);assert.match(bad.reason,/game roads/);assert.equal(JSON.stringify(V),before);assert.equal(V.__lotsLink,undefined);assert.equal(V.__roadJoin,undefined);});
function fakeRoot(search){const hooks={},logs=[],api={onFrame:(n,f)=>{hooks[n]=f;return true;},off:n=>{delete hooks[n];}},layer={toWorld:toWorld,sim:{W:W,H:H},city:null};
 return {hooks:hooks,logs:logs,layer:layer,root:{location:{search:search},CityAPI:api,LotsCity:layer,LotsNav:N,console:{info:m=>logs.push(m),warn:m=>logs.push("WARN "+m)},__crx:{nodes:()=>nodes().map(n=>[n.x,n.z,n.w,n.d3])}}};}
test("install waits for the game layer when the kernel is loaded, then joins roads and sites in one pass",()=>{
 const f=fakeRoot("?game=on");f.root.WorldGame={};CL.install(f.root);const V=city();
 for(let i=0;i<5;i++)f.hooks["lots-city-link"]({V:V});assert.equal(f.layer.city,null,"still waiting for the game roads");assert.ok(f.hooks["lots-city-link"]);
 f.root.WorldGame3D=C3;f.root.WorldRoads=R;f.root.WorldRoadJoin=RJ;f.hooks["lots-city-link"]({V:V});
 assert.equal(f.layer.city.ok,true,f.layer.city.reason);assert.equal(f.layer.city.venues.length,10);assert.ok(f.layer.city.roads.segments>=30);assert.equal(f.hooks["lots-city-link"],undefined);
 assert.equal(f.logs.length,1);assert.match(f.logs[0],/city link: gate road and 10 venues/);assert.match(f.logs[0],/game roads joined/);});
test("install gives up waiting for the game layer after 900 frames and joins the city without it",()=>{
 const f=fakeRoot("?game=on");f.root.WorldGame={};CL.install(f.root);const V=city();
 for(let i=0;i<899;i++)f.hooks["lots-city-link"]({V:V});assert.equal(f.layer.city,null);f.hooks["lots-city-link"]({V:V});
 assert.equal(f.layer.city.ok,true);assert.equal(f.layer.city.venues.length,7);assert.equal(f.layer.city.roads,null);assert.match(f.logs[0],/city link: gate road and 7 venues/);});
test("a game road network that cannot be built is skipped with a warning and the city still joins",()=>{
 const f=fakeRoot("?game=on");f.root.WorldGame={};f.root.WorldGame3D=Object.assign({},C3,{half:()=>[500,500]});f.root.WorldRoads=R;f.root.WorldRoadJoin=RJ;CL.install(f.root);
 f.hooks["lots-city-link"]({V:city()});assert.equal(f.layer.city.ok,true);assert.equal(f.layer.city.venues.length,7);assert.ok(f.logs.some(l=>/WARN city link: game roads skipped/.test(l)),f.logs.join("|"));});
