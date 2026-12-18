/* world/cityapi.js: the CityAPI (version 1.1, the contract of docs/city-api.js) on top of the v2 renderer, so layers written for it run on v2 without text-patching city.js.
   It does nothing unless the address has ?world=on. With the flag on it installs window.CityAPI at load time, replacing the one from city-api.js (whose text patch only affects the classic city.js, which then draws nothing through it),
   so a layer that looks for CityAPI at startup, such as city-sim3d.js, finds this one. Load it after world/primitives.js and before city-sim3d.js.
   Same surface as city-api.js: version, onFrame, onTick, off, addBuilding, removeBuilding, addLabel, removeLabel, flyTo, stats; the same limits (16 frame hooks, 16 tick hooks, 64 buildings, 32 labels);
   a hook that throws is logged once and removed. onFrame fn(ctx) gets ctx.tm, D, DL, box, boxT, quad, prism, lineSeg, lineBox, reduced, proj(x,y,z), W, fly, agent(id), role(id), walk, path, near and V.
   NOT available on v2 (as the contract allows): agent() and role() return null, walk, path, near and V are null, so layers that need the walking figures do nothing yet.
   It draws nothing itself: frame(env) runs the tick and frame hooks and returns the geometry they wrote (T triangles, L lines) and the label list with screen positions; world/boot.js hands those to the renderer and the label layer.
   NOT yet run in a real browser. No network, eval or storage. */
(function(root,factory){
 var cjs=(typeof module==="object"&&module.exports),geo=cjs?require("./primitives.js"):root.WorldGeo;
 var api=factory(geo);if(cjs)module.exports=api;else{root.WorldCityAPI=api;api.install(root);}})(typeof self!=="undefined"?self:this,function(geo){
"use strict";
var MAXB=64,MAXL=32,MAXH=16;
function num(v){return typeof v==="number"&&isFinite(v);}
function nul(){return null;}
function warn(m){try{console.warn("city api (v2): "+m);}catch(e){}}
function without(list,name){return list.filter(function(h){return h.n!==name;});}
function drawBuilding(c,b){var D=c.D,s=b.state,x=b.x,z=b.z,h=b.h;
 c.box(D,x,0,z,b.w+.6,.14,b.d3+.6,[.82,.78,.62],[1,0,0,0]);
 if(s==="specified"){c.lineBox(c.DL,x,.14,z,b.w,h,b.d3,[1,.8,.35]);return;}
 if(s==="construction"){[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(q){c.box(D,x+q[0]*b.w/2,.14,z+q[1]*b.d3/2,.24,h,.24,[.55,.55,.6],[1,0,0,0]);});c.box(D,x,.14+h,z,b.w,.16,b.d3,[.55,.55,.6],[1,0,0,0]);return;}
 c.box(D,x,.14,z,b.w,h,b.d3,[.6,.72,.85],[1,0,0,0]);c.box(D,x,.14+h,z,b.w+.6,.3,b.d3+.6,[.25,.28,.34],[1,0,0,0]);
 if(s==="tested"||s==="verified"){var col=s==="verified"?[.2,1,.55]:[1,.75,.2];c.box(D,x,h+.5,z,.14,2.4,.14,col,[2,0,0,0]);c.box(D,x,h+2.9,z,.6,.6,.6,col,[2,0,0,0]);}}
function create(){
 var hooks=[],ticks=[],blds={},labs={},flyFn=null,errs=0,frames=0,tickN=0,live=false,tickLive=false,poolD=[],poolL=[],bufT=new Float32Array(4096),bufL=new Float32Array(1024);
 var API={version:"1.1",
  onFrame:function(name,fn){if(typeof name!=="string"||typeof fn!=="function")return false;hooks=without(hooks,name);if(hooks.length>=MAXH){warn("hook limit reached: "+name);return false;}hooks.push({n:name,f:fn});return true;},
  onTick:function(name,fn){if(typeof name!=="string"||typeof fn!=="function")return false;ticks=without(ticks,name);if(ticks.length>=MAXH){warn("tick limit reached: "+name);return false;}ticks.push({n:name,f:fn});return true;},
  off:function(name){hooks=without(hooks,name);ticks=without(ticks,name);},
  addBuilding:function(b){if(!b||typeof b.id!=="string"||!num(b.x)||!num(b.z))return false;if(!blds[b.id]&&Object.keys(blds).length>=MAXB){warn("building limit reached: "+b.id);return false;}
   blds[b.id]={id:b.id,x:b.x,z:b.z,w:num(b.w)?b.w:5,d3:num(b.d3)?b.d3:5,h:num(b.h)?b.h:4,state:String(b.state||"specified"),label:b.label?String(b.label):""};return true;},
  removeBuilding:function(id){delete blds[id];},
  addLabel:function(id,text,x,y,z){if(typeof id!=="string"||!num(x)||!num(y)||!num(z))return false;if(!labs[id]&&Object.keys(labs).length>=MAXL){warn("label limit reached: "+id);return false;}labs[id]={id:id,t:String(text),x:x,y:y,z:z};return true;},
  removeLabel:function(id){delete labs[id];},
  flyTo:function(t){if(flyFn&&t)try{flyFn(t);}catch(e){}},
  stats:function(){return {hooks:hooks.length,ticks:ticks.length,buildings:Object.keys(blds).length,labels:Object.keys(labs).length,frames:frames,tickCalls:tickN,errors:errs,live:live,tickLive:tickLive};}};
 function fit(b,a){if(b.length<a.length)b=new Float32Array(Math.max(a.length,b.length*2));b.set(a);return b;}
 function frame(env){env=env||{};frames++;live=true;if(typeof env.fly==="function")flyFn=env.fly;
  var D=poolD,DL=poolL,proj=typeof env.proj==="function"?env.proj:nul;D.length=0;DL.length=0;
  var c={tm:env.tm||0,D:D,DL:DL,box:geo.box,boxT:geo.boxT,quad:geo.quad,prism:geo.prism,lineSeg:geo.lineSeg,lineBox:geo.lineBox,reduced:!!env.reduced,proj:proj,W:env.W||600,
   fly:function(o){API.flyTo(o);},agent:nul,role:nul,walk:null,path:null,near:null,V:null};/*LOTS-V2-GRAPH*/var Gb=(typeof self!=="undefined"&&self.__crx&&typeof self.__crx.graph==="function")?self.__crx:null;if(Gb){try{c.V=Gb.graph();c.near=Gb.near;c.path=Gb.path;c.walk=Gb.walk;c.agent=Gb.agent;}catch(e){}}
  tickLive=true;tickN++;var dt=num(env.dt)?env.dt:0;
  ticks.slice().forEach(function(h){try{h.f(dt);}catch(e){errs++;warn("tick \""+h.n+"\" threw and was removed: "+e.message);ticks=without(ticks,h.n);}});
  hooks.slice().forEach(function(h){try{h.f(c);}catch(e){errs++;warn("hook \""+h.n+"\" threw and was removed: "+e.message);hooks=without(hooks,h.n);}});
  Object.keys(blds).forEach(function(k){try{drawBuilding(c,blds[k]);}catch(e){errs++;warn("building "+k+" removed: "+e.message);delete blds[k];}});
  var labels=Object.keys(labs).map(function(k){var l=labs[k],p=proj(l.x,l.y,l.z);return {id:l.id,text:l.t,x:p?p[0]:null,y:p?p[1]:null};});
  bufT=fit(bufT,D);bufL=fit(bufL,DL);
  return {T:bufT.subarray(0,D.length),L:bufL.subarray(0,DL.length),labels:labels};}
 return {api:API,frame:frame,hasHooks:function(){return hooks.length>0||ticks.length>0||Object.keys(blds).length>0;}};}
function install(root){
 var search=(root.location&&root.location.search)||"";if(!/[?&]world=on\b/.test(search))return null;
 var inst=create();root.CityAPI=inst.api;api.instance=inst;return inst;}
var api={create:create,install:install,limits:{hooks:MAXH,labels:MAXL,buildings:MAXB},instance:null};
return api;
});
