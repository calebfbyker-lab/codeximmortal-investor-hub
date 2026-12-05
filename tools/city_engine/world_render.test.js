"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),path=require("node:path");
const dir=path.join(__dirname,"..","..","docs","world");
const G=require(path.join(dir,"primitives.js")),Lay=require(path.join(dir,"layout.js")),M=require(path.join(dir,"model.js")),R=require(path.join(dir,"recipes.js")),S=require(path.join(dir,"shaders.js")),C=require(path.join(dir,"camera.js")),Mt=require(path.join(dir,"math.js")),Rd=require(path.join(dir,"renderer.js"));
const DIST=[{id:"warlab",rgb:[.7,.2,.25]},{id:"web",rgb:[.6,.4,.8]}];
const mk=(id,d,type,ev)=>({id:id,name:id,d:d,type:type,ev:ev||"packaged"});
const NODES=[mk("a",  "warlab","repo"),mk("b","warlab","module","tested"),mk("c","warlab","product","unverified"),mk("d","web","site","specified"),mk("e","web","civic")];
function build(){const m=M.create({nodes:NODES});return {m:m,b:R.buildStatic(m,{districts:DIST,filter:"all"})};}
test("static scene writes whole vertices and no NaN",()=>{const b=build().b;assert.equal(b.T.length%G.STRIDE,0);assert.equal(b.G.length%G.STRIDE,0);assert.equal(b.L.length%6,0);
 for(const a of [b.T,b.G,b.L])for(let i=0;i<a.length;i++)assert.ok(Number.isFinite(a[i]));});
test("a specified building draws as a ghost and lines, not as solid surface",()=>{
 const m=M.create({nodes:[mk("g","warlab","repo","specified")]}),out={T:[],G:[],L:[]};R.buildNode(m.objects()[0],out,{rgb:[.5,.5,.5],dim:false,shadow:R.collector()});
 assert.ok(out.G.length>0&&out.L.length>0);assert.equal(out.T.length,0);});
test("an unverified building uses the concrete material only",()=>{
 const m=M.create({nodes:[mk("u","warlab","repo","unverified")]}),out={T:[],G:[],L:[]};R.buildNode(m.objects()[0],out,{rgb:[.5,.5,.5],dim:false,shadow:R.collector()});
 const mats={};for(let i=9;i<out.T.length;i+=G.STRIDE)mats[out.T[i]]=1;assert.ok(mats[11],"concrete present");assert.ok(!mats[10],"no gold");assert.ok(!mats[0]&&!mats[8],"no glass windows");});
test("a simulation building uses the violet window material, never the plain glass one, on its tiers",()=>{
 const m=M.create({nodes:[mk("s","warlab","repo","simulation")]}),out={T:[],G:[],L:[]};R.buildNode(m.objects()[0],out,{rgb:[.5,.5,.5],dim:false,shadow:R.collector()});
 const mats={};for(let i=9;i<out.T.length;i+=G.STRIDE)mats[out.T[i]]=1;assert.ok(mats[7]);assert.ok(!mats[0]);});
test("sandbox buildings draw in violet and never in the gold material",()=>{
 const m=M.create({nodes:[]});m.update({tick:50,b:[{id:"sim-1",phase:"active"},{id:"sim-2",phase:"building",at:45}]});const D=[];m.objects().forEach(o=>R.buildSandbox(o,D));
 assert.ok(D.length>0);for(let i=9;i<D.length;i+=G.STRIDE)assert.notEqual(D[i],10);});
test("the shadow collector keeps at most NB boxes",()=>{const c=R.collector();for(let i=0;i<S.NB+20;i++)c.add(i,i,1,1,1);assert.equal(c.count(),S.NB);});
test("filtering a district dims only that district's complement",()=>{
 const m=M.create({nodes:NODES});const all=R.buildStatic(m,{districts:DIST,filter:"all"}),one=R.buildStatic(m,{districts:DIST,filter:"web"});
 assert.equal(all.T.length,one.T.length);let diff=0;for(let i=12;i<all.T.length;i+=G.STRIDE)if(all.T[i]!==one.T[i])diff++;assert.ok(diff>0);});
test("shaders: material table and the box limit are in the sources",()=>{assert.equal(S.MAT.gold,10);assert.equal(S.MAT.simWindow,7);assert.ok(S.FS_S.indexOf("uBA["+S.NB+"]")>0);assert.ok(S.VS_S.indexOf("gl_Position")>0);});
test("camera: the default is city.js's, the orbit is bounded, fly-to is eased",()=>{
 const c=C.create();assert.equal(c.dist,96);assert.equal(c.yaw,.65);const e=C.eye(c);assert.ok(Math.abs(Math.hypot(e[0]-c.tx,e[1]-c.ty,e[2]-c.tz)-96)<1e-9);
 const k=C.clamp({tx:500,ty:-3,tz:-500,yaw:1,pitch:3,dist:2,fov:.82});assert.equal(k.tx,90);assert.equal(k.tz,-90);assert.equal(k.ty,0);assert.equal(k.dist,14);assert.equal(k.pitch,1.35);
 const a=C.create(),b=C.views.building({x:20,z:10,w:7.5,d:7.5,topY:20});assert.deepEqual(C.tween(a,b,0).dist,a.dist);assert.ok(Math.abs(C.tween(a,b,1).dist-b.dist)<1e-9);
 const mid=C.tween(a,b,.5).dist;assert.ok(mid>Math.min(a.dist,b.dist)&&mid<Math.max(a.dist,b.dist));});
test("camera: yaw takes the short way round",()=>{const a={tx:0,ty:0,tz:0,yaw:3,pitch:.4,dist:50,fov:.8},b={tx:0,ty:0,tz:0,yaw:-3,pitch:.4,dist:50,fov:.8};const y=C.tween(a,b,.5).yaw;assert.ok(Math.abs(Math.abs(y)-Math.PI)<.2);});
test("math: inverse of a view-projection round-trips",()=>{const m=C.matrices(C.create(),16/9),p=Mt.m4mul(m.vp,m.ivp);for(let i=0;i<4;i++)for(let j=0;j<4;j++)assert.ok(Math.abs(p[i*4+j]-(i===j?1:0))<1e-3);});
test("renderer reports not ok instead of throwing when there is no canvas context",()=>{const r=Rd.create({getContext(){return null;}});assert.equal(r.ok,false);});
