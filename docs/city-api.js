/* city-api.js: one small extension API for the city (window.CityAPI, version 1.0). Loaded only with ?layers=on, before the other layers.
   WHY: each layer used to patch city.js text on its own. This file patches the same single anchor once; new features register through the API instead.
   Same anchor and same context names that city-talk.js already uses on main, so nothing new is assumed about city.js. If the anchor is missing it logs
   "city api: skipped" and CityAPI stays usable but inert (hooks never fire). NOT yet run in a real browser or with city_qa.
   API: CityAPI.version, onFrame(name,fn), off(name), addBuilding(b), removeBuilding(id), addLabel(id,text,x,y,z), removeLabel(id), flyTo(target), stats().
   fn(ctx) gets ctx.tm, ctx.D, ctx.DL, ctx.box, ctx.boxT, ctx.quad, ctx.prism, ctx.lineSeg, ctx.lineBox, ctx.reduced, ctx.proj(x,y,z), ctx.W.
   A hook that throws is logged once and removed. Limits: 64 buildings, 32 labels, 16 hooks. Buildings are drawn as illustrations; b.state is one of
   specified, construction, built, tested, verified, and it only changes how the box looks. It proves nothing. Add ?api=off to skip. */
(function(){
"use strict";
if(window.CityAPI||!window.fetch||/[?&]api=off\b/.test(location.search))return;
var MAXB=64,MAXL=32,MAXH=16,hooks=[],blds={},labs={},ctx0=null,layer=null,fly=null,errs=0,frames=0;
function warn(m){try{console.warn("city api: "+m);}catch(e){}}
function num(v){return typeof v==="number"&&isFinite(v);}
var API={version:"1.0",
 onFrame:function(name,fn){if(typeof name!=="string"||typeof fn!=="function")return false;API.off(name);if(hooks.length>=MAXH){warn("hook limit reached: "+name);return false;}hooks.push({n:name,f:fn});return true;},
 off:function(name){hooks=hooks.filter(function(h){return h.n!==name;});},
 addBuilding:function(b){if(!b||typeof b.id!=="string"||!num(b.x)||!num(b.z))return false;if(!blds[b.id]&&Object.keys(blds).length>=MAXB){warn("building limit reached: "+b.id);return false;}
  blds[b.id]={id:b.id,x:b.x,z:b.z,w:num(b.w)?b.w:5,d3:num(b.d3)?b.d3:5,h:num(b.h)?b.h:4,state:String(b.state||"specified"),label:b.label?String(b.label):""};return true;},
 removeBuilding:function(id){delete blds[id];},
 addLabel:function(id,text,x,y,z){if(typeof id!=="string"||!num(x)||!num(y)||!num(z))return false;if(!labs[id]&&Object.keys(labs).length>=MAXL){warn("label limit reached: "+id);return false;}labs[id]={id:id,t:String(text),x:x,y:y,z:z,e:labs[id]&&labs[id].e};return true;},
 removeLabel:function(id){var l=labs[id];if(l&&l.e&&l.e.parentNode)l.e.parentNode.removeChild(l.e);delete labs[id];},
 flyTo:function(t){if(fly&&t)try{fly(t);}catch(e){}},
 stats:function(){return {hooks:hooks.length,buildings:Object.keys(blds).length,labels:Object.keys(labs).length,frames:frames,errors:errs,live:!!ctx0};}};
function drawBuilding(c,b){var D=c.D,s=b.state,x=b.x,z=b.z,h=b.h;
 c.box(D,x,0,z,b.w+.6,.14,b.d3+.6,[.82,.78,.62],[1,0,0,0]);
 if(s==="specified"){c.lineBox(c.DL,x,.14,z,b.w,h,b.d3,[1,.8,.35]);return;}
 if(s==="construction"){[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(q){c.box(D,x+q[0]*b.w/2,.14,z+q[1]*b.d3/2,.24,h,.24,[.55,.55,.6],[1,0,0,0]);});c.box(D,x,.14+h,z,b.w,.16,b.d3,[.55,.55,.6],[1,0,0,0]);return;}
 c.box(D,x,.14,z,b.w,h,b.d3,[.6,.72,.85],[1,0,0,0]);c.box(D,x,.14+h,z,b.w+.6,.3,b.d3+.6,[.25,.28,.34],[1,0,0,0]);
 if(s==="tested"||s==="verified"){var col=s==="verified"?[.2,1,.55]:[1,.75,.2];c.box(D,x,h+.5,z,.14,2.4,.14,col,[2,0,0,0]);c.box(D,x,h+2.9,z,.6,.6,.6,col,[2,0,0,0]);}}
function frame(c){ctx0=c;frames++;
 var stage=document.getElementById("stage");
 if(!layer&&stage){layer=document.createElement("div");layer.style.cssText="position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none;z-index:5";stage.appendChild(layer);}
 c.W=layer&&layer.clientWidth||600;fly=c.fly||fly;
 hooks.slice().forEach(function(h){try{h.f(c);}catch(e){errs++;warn("hook \""+h.n+"\" threw and was removed: "+e.message);API.off(h.n);}});
 Object.keys(blds).forEach(function(k){try{drawBuilding(c,blds[k]);}catch(e){errs++;warn("building "+k+" removed: "+e.message);delete blds[k];}});
 if(layer)Object.keys(labs).forEach(function(k){try{var l=labs[k],p=c.proj(l.x,l.y,l.z);
  if(!l.e){l.e=document.createElement("div");l.e.style.cssText="position:absolute;left:0;top:0;white-space:nowrap;background:rgba(36,64,122,.92);color:#fff;border:1px solid #7fa2ff;border-radius:9px;padding:1px 7px;font:11px system-ui,sans-serif;pointer-events:none;will-change:transform";layer.appendChild(l.e);}
  if(l.e.textContent!==l.t)l.e.textContent=l.t;
  if(!p){l.e.style.display="none";return;}l.e.style.display="block";
  l.e.style.transform="translate("+Math.max(60,Math.min(c.W-60,p[0])).toFixed(1)+"px,"+p[1].toFixed(1)+"px) translate(-50%,-100%)";}catch(e){errs++;warn("label "+k+" removed: "+e.message);delete labs[k];}});}
window.CityAPI=API;
var of=window.fetch,A="var GATE80=0,GATE81=0;";
var HOOK="var dynApi=dynScene;dynScene=function(tm){dynApi(tm);try{var A=window.CityAPI;if(A&&A._frame)A._frame({tm:tm,D:D,DL:DL,box:box,boxT:boxT,quad:quad,prism:prism,lineSeg:lineSeg,lineBox:lineBox,reduced:reduced,"+
"proj:function(x,y,z){var p=xf(VP,x,y,z,1);return p[3]>0?[(p[0]/p[3]*.5+.5)*cw,(1-(p[1]/p[3]*.5+.5))*ch]:null;},fly:function(o){try{flyTo(o);}catch(e){}}});}catch(e){}};";
Object.defineProperty(API,"_frame",{value:frame,enumerable:false});
function ap(src){var i=src.indexOf(A);if(i<0||src.indexOf(A,i+1)>=0){warn("skipped frame hook (anchor not found exactly once)");return src;}return src.slice(0,i)+A+HOOK+src.slice(i+A.length);}
window.fetch=function(u,o){
 if(u==="city.js"){return of.call(this,u,o).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var out;
  try{out=ap(t);new Function(out);}catch(e){warn("skipped all, "+e.message);out=t;}
  return new Response(out,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
 return of.apply(this,arguments);};
})();
