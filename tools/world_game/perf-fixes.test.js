const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path"),vm=require("node:vm");
const ROOT=path.join(__dirname,"..",".."),W=path.join(ROOT,"docs","world");
const Mx=require(path.join(W,"math.js")),Cam=require(path.join(W,"camera.js")),Lay=require(path.join(W,"layout.js")),Model=require(path.join(W,"model.js")),Geo=require(path.join(W,"primitives.js")),CityApi=require(path.join(W,"cityapi.js"));
const BOOT=fs.readFileSync(path.join(W,"boot.js"),"utf8");
const KEYS=["warlab","commercial","research","infra","web","proto","civic"],TYPES=["repo","module","product","site","doc"];
function nodes(){const out=[];let i=0;KEYS.forEach(d=>{for(let k=0;k<5;k++)out.push({id:d+"-"+k,name:d+" "+k,type:TYPES[(i++)%TYPES.length],d:d});});return out;}
function style(){let tr="";const o={writes:0};Object.defineProperty(o,"transform",{get:()=>tr,set:v=>{tr=v;o.writes++;},enumerable:true});return o;}
function el(tag){return {tag:tag,style:style(),children:[],listeners:{},attrs:{},textContent:"",tabIndex:0,width:800,height:600,clientWidth:800,clientHeight:600,parentNode:null,
 addEventListener(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f);},setAttribute(k,v){this.attrs[k]=v;},appendChild(c){c.parentNode=this;this.children.push(c);return c;},insertBefore(c){c.parentNode=this;this.children.push(c);return c;},
 setPointerCapture(){},removeChild(c){const i=this.children.indexOf(c);if(i>=0)this.children.splice(i,1);c.parentNode=null;},getBoundingClientRect(){return {left:0,top:0,width:800,height:600};}};}
function harness(o){o=o||{};const clock={now:0},stage=el("div"),old=el("canvas"),oldLabels=el("div"),loop={f:null},counts={draw:0},overlay=o.overlay===false?null:el("div"),api=CityApi.create();
 if(overlay)overlay.id="lots-loading";
 const doc={readyState:"complete",head:el("head"),documentElement:el("html"),getElementById:id=>({stage:stage,city:old,labels:oldLabels,"lots-loading":overlay&&overlay.parentNode?overlay:null})[id]||null,createElement:t=>el(t),addEventListener(){},querySelector(){return null;}};
 if(overlay)doc.body=el("body"),doc.body.appendChild(overlay);
 const ctx={location:{search:"?world=on"},document:doc,console:{warn(){}},performance:{now:()=>clock.now},WorldGeo:Geo,WorldMath:Mx,WorldShaders:{},WorldLayout:Lay,WorldModel:Model,WorldCamera:Cam,
  WorldRecipes:{buildStatic(){return null;}},WorldRenderer:{create(){return {ok:true,resize(){},setStatic(){},setDynamic(){},draw(){counts.draw++;clock.now+=(o.cost||0);},stats(){return {};}};}},WorldCityAPI:{instance:api},
  requestAnimationFrame(f){loop.f=f;},addEventListener(){},setTimeout(){return 0;},devicePixelRatio:1,NODES:nodes(),DISTRICTS:KEYS.map(k=>({id:k,name:k,color:"#336699"}))};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(BOOT,ctx,{filename:"boot.js"});
 const layer=stage.children.find(c=>c.id==="world-labels");
 return {ctx:ctx,api:api,overlay:overlay,counts:counts,clock:clock,layer:layer,world:ctx.__world,frame(ms){clock.now+=ms;loop.f(clock.now);},at(ts){clock.now=ts;loop.f(ts);}};}
function frameEnv(extra){return Object.assign({tm:1,dt:.016,proj:()=>[0,0],W:800},extra||{});}
test("cityapi: frame hands back Float32Array views with exactly the geometry the hooks wrote",()=>{
 const inst=CityApi.create();inst.api.onFrame("a",c=>{c.D.push(1,2,3);c.DL.push(7,8);});
 const o=inst.frame(frameEnv());assert.ok(o.T instanceof Float32Array&&o.L instanceof Float32Array);assert.deepEqual(Array.from(o.T),[1,2,3]);assert.deepEqual(Array.from(o.L),[7,8]);});
test("cityapi: the next frame reuses the buffers, a shorter frame leaves no stale numbers, and a larger one grows them",()=>{
 const inst=CityApi.create();let n=3;inst.api.onFrame("a",c=>{for(let i=0;i<n;i++)c.D.push(i+1);});
 const a=inst.frame(frameEnv());const buf=a.T.buffer;assert.equal(a.T.length,3);
 n=2;const b=inst.frame(frameEnv());assert.equal(b.T.buffer,buf,"same underlying buffer");assert.deepEqual(Array.from(b.T),[1,2]);
 n=10000;const c=inst.frame(frameEnv());assert.equal(c.T.length,10000);assert.equal(c.T[9999],10000);assert.equal(c.T[0],1);assert.ok(c.T.buffer!==buf,"grew into a bigger buffer");
 n=0;const d=inst.frame(frameEnv());assert.equal(d.T.length,0);assert.equal(d.L.length,0);});
test("cityapi: a hook that throws is still removed and the frame still returns arrays",()=>{
 const inst=CityApi.create();inst.api.onFrame("bad",()=>{throw new Error("x");});inst.api.onFrame("ok",c=>c.D.push(5));
 const o=inst.frame(frameEnv());assert.deepEqual(Array.from(o.T),[5]);assert.equal(inst.api.stats().hooks,1);});
test("boot: the loading overlay stays until the first frame is drawn, then goes, once",()=>{
 const h=harness();assert.ok(h.overlay.parentNode,"still there before any frame");assert.equal(h.counts.draw,0);
 h.frame(100);assert.equal(h.counts.draw,1);assert.equal(h.overlay.parentNode,null,"removed by the first drawn frame");
 assert.doesNotThrow(()=>h.frame(100));});
test("boot: a page without the overlay still draws",()=>{const h=harness({overlay:false});h.frame(100);assert.equal(h.counts.draw,1);});
test("boot: cheap frames keep the 60 ms pace and expensive frames widen it, up to 250 ms",()=>{
 const cheap=harness({cost:0});cheap.at(100);assert.equal(cheap.world.gap(),60);
 const dear=harness({cost:20});dear.at(100);assert.equal(dear.world.gap(),80);
 const huge=harness({cost:400});huge.at(100);assert.equal(huge.world.gap(),250);
 const n0=huge.counts.draw;huge.at(200);assert.equal(huge.counts.draw,n0,"a frame inside the widened gap is skipped");huge.at(400);assert.equal(huge.counts.draw,n0+1,"a frame after it draws");});
test("boot: with a still camera the labels are not rewritten on later frames",()=>{
 const h=harness();h.api.api.addLabel("t1","Test \u00b7 simulation",0,5,0);h.frame(100);const els=h.layer.children;assert.ok(els.length>0,"the label element exists");
 const w0=els.map(e=>e.style.writes);h.frame(100);h.frame(100);assert.deepEqual(els.map(e=>e.style.writes),w0);
 assert.ok(w0.some(n=>n>=1),"and they were written once");});
test("boot: the gap is readable from the page as __world.gap()",()=>{const h=harness();assert.equal(typeof h.world.gap(),"number");});
