"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),S=require("../../docs/city-sim3d.js"),C=require("../../docs/city-console.js"),E=require("../../docs/city-engine.js");
const L=E.LIMITS,CANON=[{id:"a",name:"Alpha",d:"web"},{id:"b",name:"Beta",d:"infra"},{id:"c",name:"Gamma",d:"research"},{id:"p",name:"PrivateOne",d:"warlab",vis:"private"}];
test("enabled only with sim3d=on, and the plot can be moved within bounds",()=>{
 assert.equal(S.enabled(""),false);assert.equal(S.enabled("?sim3d=off"),false);assert.equal(S.enabled("?x=1&sim3d=on"),true);assert.equal(S.enabled("?sim3d=ontology"),false);
 assert.deepEqual([S.plotFrom("").x,S.plotFrom("").z],[S.DEFAULT_PLOT.x,S.DEFAULT_PLOT.z]);const p=S.plotFrom("?sim3d=on&simplot=-80,45");assert.deepEqual([p.x,p.z],[-80,45]);
 const bad=S.plotFrom("?simplot=900,0");assert.equal(bad.x,S.DEFAULT_PLOT.x);});
test("slot positions fill a grid centered on the plot with no overlaps",()=>{const p=S.DEFAULT_PLOT,seen={},n=p.cols*p.rows;let minx=1e9,maxx=-1e9,minz=1e9,maxz=-1e9;
 for(let i=0;i<n;i++){const q=S.slotXZ(i,p),k=q.x+","+q.z;assert.ok(!seen[k]);seen[k]=1;minx=Math.min(minx,q.x);maxx=Math.max(maxx,q.x);minz=Math.min(minz,q.z);maxz=Math.max(maxz,q.z);}
 assert.equal((minx+maxx)/2,p.x);assert.equal((minz+maxz)/2,p.z);assert.ok(n>=L.maxActive);});
test("slots are stable while buildings stay, reused when they leave, and unique",()=>{
 const mk=ids=>ids.map(i=>({id:"sim-"+i}));let m=S.assignSlots({},mk([1,2,3]),24);assert.deepEqual([m["sim-1"],m["sim-2"],m["sim-3"]],[0,1,2]);
 m=S.assignSlots(m,mk([1,3,4]),24);assert.equal(m["sim-1"],0);assert.equal(m["sim-3"],2);assert.equal(m["sim-4"],1);
 const big=S.assignSlots({},mk(Array.from({length:24},(_,i)=>i+1)),24);assert.equal(new Set(Object.values(big)).size,24);
 const over=S.assignSlots({},mk(Array.from({length:30},(_,i)=>i+1)),24);assert.equal(Object.keys(over).length,24);});
test("dimensions are deterministic, and heights grow while building",()=>{
 const b={id:"sim-7",phase:"building",at:10},d=S.dims(b);assert.deepEqual(d,S.dims({id:"sim-7"}));assert.ok(d.w>=5&&d.d>=5&&d.H>=6);
 const h0=S.heightOf(b,10,L),h3=S.heightOf(b,13,L),h6=S.heightOf(b,16,L);assert.ok(h0<h3&&h3<h6);assert.equal(h6,d.H);
 assert.equal(S.heightOf({id:"sim-7",phase:"active"},99,L),d.H);assert.ok(S.heightOf({id:"sim-7",phase:"renovating"},99,L)<d.H);});
test("labels use only the simulated id, never canon names, and at most three newest",()=>{
 const s=E.runTo({seed:3,canon:CANON},300),n=S.newest(s.b,3);assert.ok(n.length<=3);for(let i=1;i<n.length;i++)assert.ok(n[i-1].born>=n[i].born);
 n.forEach(b=>{const t=S.labelText(b);assert.match(t,/^Sim \d+ \u00b7 simulation$/);assert.ok(!/Alpha|Beta|Gamma|Private/.test(t));});});
function fakeCtx(){const calls=[];return {D:[],box:(D,x,y,z,w,h,d,c,m)=>calls.push({x,y,z,w,h,d,c,m}),calls};}
test("draw puts violet blocks inside the plot, with scaffold while building and window material when active",()=>{
 const s=E.runTo({seed:3,canon:CANON},200),c=fakeCtx(),st={slots:{}};S.draw(c,s,st,S.DEFAULT_PLOT,L);assert.ok(c.calls.length>0);
 const p=S.DEFAULT_PLOT,half=(p.cols-1)/2*p.sp+6,halfz=(p.rows-1)/2*p.sp+6;
 c.calls.forEach(b=>{assert.ok(Math.abs(b.x-p.x)<=half&&Math.abs(b.z-p.z)<=halfz);assert.ok(b.h>0);});
 assert.ok(c.calls.some(b=>b.m[0]===7),"active buildings use the simulated window material");assert.ok(!c.calls.some(b=>JSON.stringify(b.c)==="[0.95,0.72,0.26]"),"no gold evidence color");
 const e=E.runTo({seed:3,canon:[]},50),c2=fakeCtx();S.draw(c2,e,{slots:{}},S.DEFAULT_PLOT,L);assert.equal(c2.calls.length,0);});
function fakeRoot(search,opts){opts=opts||{};const hooks={},labels={},fly=[],warns=[];let s=E.runTo({seed:3,canon:CANON},200);
 const noteText={textContent:"x Simulated buildings are not drawn in the 3D view yet."},dock={children:[{lastChild:noteText}]};
 const API=opts.noApi?undefined:{onFrame:(n,f)=>{hooks[n]=f;return true;},addLabel:(id,t,x,y,z)=>{labels[id]={t,x,y,z};return true;},removeLabel:id=>{delete labels[id];},flyTo:t=>fly.push(t),stats:()=>({live:opts.live!==false})};
 const timers=[];const root={location:{search},document:{readyState:"complete",getElementById:id=>id==="cx-dock"?dock:null},CityAPI:API,CityEngine:E,__dock:{state:()=>s},setTimeout:(f)=>timers.push(f)};
 return {root,hooks,labels,fly,noteText,setState:x=>{s=x;},timers};}
test("with the flag off nothing is registered",()=>{const r=fakeRoot("");S.boot(r.root);assert.equal(r.root.__sim3d,undefined);assert.deepEqual(Object.keys(r.hooks),[]);});
test("with the flag on it registers one frame hook, changes the dock note, draws, labels at most three, and cleans up labels",()=>{
 const r=fakeRoot("?sim3d=on");S.boot(r.root);assert.deepEqual(Object.keys(r.hooks),["sim3d"]);assert.ok(r.root.__sim3d.active());assert.ok(r.noteText.textContent.includes("sim3d is on"));assert.ok(!r.noteText.textContent.includes("not drawn"));
 const c=fakeCtx();r.hooks.sim3d(c);assert.ok(c.calls.length>0);assert.ok(Object.keys(r.labels).length>0&&Object.keys(r.labels).length<=3);
 Object.values(r.labels).forEach(l=>assert.match(l.t,/^Sim \d+ \u00b7 simulation$/));
 r.setState(E.runTo({seed:3,canon:CANON},0));r.hooks.sim3d(fakeCtx());assert.equal(Object.keys(r.labels).length,0);});
test("flyTo goes to a real simulated building and refuses unknown ones",()=>{const r=fakeRoot("?sim3d=on");S.boot(r.root);r.hooks.sim3d(fakeCtx());
 const s=E.runTo({seed:3,canon:CANON},200),id=s.b[0].id;assert.equal(r.root.__sim3d.flyTo(id),true);const t=r.fly[r.fly.length-1];assert.ok(Number.isFinite(t.x)&&Number.isFinite(t.z)&&t.top>0);
 assert.equal(r.root.__sim3d.flyTo("sim-99999"),false);});
test("without CityAPI it draws nothing, says so, and reports inactive",()=>{const r=fakeRoot("?sim3d=on",{noApi:true});S.boot(r.root);assert.equal(r.root.__sim3d.active(),false);assert.equal(r.root.__sim3d.flyTo("sim-1"),false);assert.ok(r.noteText.textContent.includes("did not start"));});
test("if the hook never goes live the dock note and active flag are corrected after the delay",()=>{const r=fakeRoot("?sim3d=on",{live:false});S.boot(r.root);assert.equal(r.root.__sim3d.active(),true);r.timers.forEach(f=>f());assert.equal(r.root.__sim3d.active(),false);assert.ok(r.noteText.textContent.includes("did not start"));});
test("the console routes fly to sim-N to the 3D module, and explains when it is off or the building is missing",()=>{
 const s=E.runTo({seed:3,canon:CANON},200),calls=[],api={};const base={E,api,state:()=>s,nodes:[],select:()=>true};
 assert.match(C.run("fly to sim-1",Object.assign({sim3d:null},base)),/\?sim3d=on/);
 assert.match(C.run("fly to sim-1",Object.assign({sim3d:{active:()=>false,flyTo:()=>false}},base)),/\?sim3d=on/);
 assert.match(C.run("fly to sim-1",Object.assign({sim3d:{active:()=>true,flyTo:id=>{calls.push(id);return true;}}},base)),/Flying to sim-1/);assert.deepEqual(calls,["sim-1"]);
 assert.match(C.run("show sim-77",Object.assign({sim3d:{active:()=>true,flyTo:()=>false}},base)),/no building sim-77/);
 assert.match(C.run("help",base),/sim3d=on/);});
