"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),path=require("node:path");
const dir=path.join(__dirname,"..","..","docs","world");
const Geo=require(path.join(dir,"primitives.js")),CA=require(path.join(dir,"cityapi.js")),Rd=require(path.join(dir,"renderer.js")),Cam=require(path.join(dir,"camera.js"));
const Sim=require(path.join(__dirname,"..","..","docs","city-sim3d.js"));
const ST=Geo.STRIDE;
function fakeGL(){const calls=[];return new Proxy({},{get(t,p){if(p==="calls")return calls;if(p==="drawArrays")return function(){calls.push([].slice.call(arguments));};return function(){return true;};}});}
function simRoot(inst,b,tick){return {location:{search:"?world=on&sim3d=on"},document:{readyState:"complete",getElementById(){return null;}},CityAPI:inst.api,CityEngine:{LIMITS:{buildTicks:30}},__dock:{state(){return {tick:tick,b:b};}},setTimeout(){return 0;}};}
const BLD=[{id:"sim-1",phase:"active",born:1},{id:"sim-2",phase:"building",at:50,born:2},{id:"sim-3",phase:"renovating",born:3},{id:"sim-4",phase:"active",born:4},{id:"sim-5",phase:"active",born:5}];
test("the adapter has the CityAPI 1.1 surface and the same limits as city-api.js",()=>{
 const i=CA.create(),a=i.api;assert.equal(a.version,"1.1");
 ["onFrame","onTick","off","addBuilding","removeBuilding","addLabel","removeLabel","flyTo","stats"].forEach(k=>assert.equal(typeof a[k],"function",k));
 for(let k=0;k<16;k++)assert.equal(a.onFrame("h"+k,()=>{}),true);assert.equal(a.onFrame("h16",()=>{}),false);assert.equal(a.onFrame("h3",()=>{}),true,"same name replaces");
 for(let k=0;k<32;k++)assert.equal(a.addLabel("l"+k,"t",0,0,0),true);assert.equal(a.addLabel("l32","t",0,0,0),false);assert.equal(a.addLabel("l3","new",1,1,1),true);
 for(let k=0;k<64;k++)assert.equal(a.addBuilding({id:"b"+k,x:k,z:0}),true);assert.equal(a.addBuilding({id:"b64",x:1,z:1}),false);
 assert.equal(a.addLabel("bad","t",NaN,0,0),false);assert.equal(a.addBuilding({id:"x"}),false);});
test("a frame hands hooks the drawing helpers; the fields v2 lacks are null",()=>{
 const i=CA.create();let seen=null;i.api.onFrame("t",c=>{seen=c;c.box(c.D,0,0,0,1,1,1,[1,1,1],[1,0,0,0]);});
 const out=i.frame({tm:1.5,proj:()=>[10,20],W:800,reduced:true});
 ["D","DL","box","boxT","quad","prism","lineSeg","lineBox","proj","fly"].forEach(k=>assert.ok(seen[k]!==undefined,k));
 assert.equal(seen.tm,1.5);assert.equal(seen.W,800);assert.equal(seen.reduced,true);assert.equal(seen.agent("x"),null);assert.equal(seen.role("x"),null);
 ["walk","path","near","V"].forEach(k=>assert.equal(seen[k],null,k));
 assert.equal(out.T.length,6*5*ST);assert.ok(out.T instanceof Float32Array);assert.equal(i.api.stats().live,true);});
test("a hook that throws is removed once and the others keep running",()=>{
 const i=CA.create();let n=0,ok=0;i.api.onFrame("bad",()=>{n++;throw new Error("boom");});i.api.onFrame("good",()=>{ok++;});
 i.frame({});i.frame({});i.frame({});assert.equal(n,1);assert.equal(ok,3);assert.equal(i.api.stats().errors,1);assert.equal(i.api.stats().hooks,1);});
test("tick hooks run before frame hooks with dt in seconds, and flyTo reaches the host",()=>{
 const i=CA.create(),order=[];i.api.onTick("a",dt=>order.push("tick"+dt));i.api.onFrame("a",()=>order.push("frame"));
 let flown=null;i.frame({dt:.05,fly:o=>{flown=o;}});assert.deepEqual(order,["tick0.05","frame"]);
 i.api.flyTo({id:"q",x:1,z:2});assert.deepEqual(flown,{id:"q",x:1,z:2});i.api.off("a");assert.equal(i.api.stats().hooks+i.api.stats().ticks,0);});
test("labels come back with screen positions, or null when behind the camera",()=>{
 const i=CA.create();i.api.addLabel("a","One",1,2,3);i.api.addLabel("b","Two",9,9,9);
 const out=i.frame({proj:(x)=>x===1?[100,50]:null});const a=out.labels.find(l=>l.id==="a"),b=out.labels.find(l=>l.id==="b");
 assert.deepEqual([a.text,a.x,a.y],["One",100,50]);assert.deepEqual([b.x,b.y],[null,null]);i.api.removeLabel("a");assert.equal(i.frame({}).labels.length,1);});
test("the real city-sim3d layer runs on the adapter: violet only, never gold or plain glass",()=>{
 const i=CA.create();Sim.boot(simRoot(i,BLD,60));assert.equal(i.api.stats().hooks,1);
 const out=i.frame({proj:()=>[1,1]}),mats={};
 for(let k=9;k<out.T.length;k+=ST)mats[out.T[k]]=(mats[out.T[k]]||0)+1;
 assert.ok(out.T.length>0);Object.keys(mats).forEach(m=>assert.ok(["1","2","7"].includes(m),"unexpected material "+m));
 assert.ok(mats[7]>0,"active buildings use the simulated window material");assert.ok(!mats[10]&&!mats[0]&&!mats[8]);
 let violet=0;for(let k=0;k<out.T.length;k+=ST)if(out.T[k+9]===7){assert.ok(Math.abs(out.T[k+6]-.42)<1e-6&&Math.abs(out.T[k+7]-.3)<1e-6&&Math.abs(out.T[k+8]-.62)<1e-6);violet++;}
 assert.ok(violet>0);});
test("sim labels read 'Sim N · simulation', at most 3, newest first, and they follow the buildings",()=>{
 const i=CA.create();Sim.boot(simRoot(i,BLD,60));const labels=i.frame({proj:()=>[5,6]}).labels;
 assert.equal(labels.length,3);labels.forEach(l=>assert.ok(/^Sim \d+ \u00b7 simulation$/.test(l.text),l.text));
 assert.deepEqual(labels.map(l=>l.text).sort(),["Sim 3 \u00b7 simulation","Sim 4 \u00b7 simulation","Sim 5 \u00b7 simulation"]);
 const i2=CA.create();const s2=simRoot(i2,BLD.slice(0,1),60);Sim.boot(s2);assert.equal(i2.frame({}).labels.length,1);
 s2.__dock.state=()=>({tick:61,b:[]});assert.equal(i2.frame({}).labels.length,0,"labels are removed with the buildings");});
test("install does nothing without ?world=on and installs CityAPI with it",()=>{
 const off={location:{search:"?sim3d=on"}};assert.equal(CA.install(off),null);assert.equal(off.CityAPI,undefined);
 const on={location:{search:"?x=1&world=on"},CityAPI:{old:true}};const inst=CA.install(on);assert.ok(inst);assert.equal(on.CityAPI.version,"1.1");assert.equal(on.CityAPI.old,undefined);});
test("renderer: dynamic triangles and lines are drawn, and cleared when empty",()=>{
 const gl=fakeGL(),canvas={width:800,height:400,getContext(){return gl;}},r=Rd.create(canvas);assert.equal(r.ok,true);
 r.setDynamic(new Float32Array(ST*6),new Float32Array(6*2));let s=r.stats();assert.equal(s.dynamicTris,2);assert.equal(s.dynamicLines,1);
 r.draw(Cam.create(),0);const counts=gl.calls.map(c=>c[2]);assert.ok(counts.includes(6),"dynamic triangles drawn");assert.ok(counts.includes(2),"dynamic lines drawn");
 gl.calls.length=0;r.setDynamic(null,null);s=r.stats();assert.equal(s.dynamicTris,0);assert.equal(s.dynamicLines,0);r.draw(Cam.create(),0);assert.ok(!gl.calls.map(c=>c[2]).includes(6));});
