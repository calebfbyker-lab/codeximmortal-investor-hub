/* city-api.js: one small extension API for the city (window.CityAPI, version 1.1). Loaded only with ?layers=on, before the other layers.
   WHY: each layer used to patch city.js text on its own. This file patches two anchors once; new features register through the API instead.
   Anchors: the same two that city-talk.js already uses on main. Context names: D, DL, box, boxT, lineSeg, reduced, xf, VP, cw, ch, flyTo and the crx walking functions, CMAP, CH and V
   are the ones city-talk.js already reads. quad, prism and lineBox were NOT confirmed to exist in city.js, so they are checked first and are null when missing.
   If an anchor is missing it logs "city api: skipped ..." and that part stays inert (its hooks never fire); the other part still works.
   If building the hook context fails at run time it logs "city api: frame hook failed" or "tick hook failed" once. NOT yet run in a real browser or with city_qa.
   API: CityAPI.version, onFrame(name,fn), onTick(name,fn), off(name), addBuilding(b), removeBuilding(id), addLabel(id,text,x,y,z), removeLabel(id), flyTo(target), stats().
   onFrame fn(ctx) runs once per drawn frame: ctx.tm, ctx.D, ctx.DL, ctx.box, ctx.boxT, ctx.quad, ctx.prism, ctx.lineSeg, ctx.lineBox, ctx.reduced, ctx.proj(x,y,z), ctx.W,
   plus ctx.agent(id), ctx.role(id), ctx.walk, ctx.path, ctx.near, ctx.V. ctx.quad, ctx.prism, ctx.lineBox, ctx.walk, ctx.path, ctx.near and ctx.V are null when city.js does not have them;
   ctx.agent(id) and ctx.role(id) return null in that case.
   onTick fn(dt) runs once per movement update, before the figures move; dt is in seconds.
   Names: frame hooks and tick hooks have separate name spaces, so one layer can use the same name for both. Registering a name again in the same list replaces the old hook.
   off(name) removes the frame hook and the tick hook with that name. A hook that throws is logged once and only that hook is removed.
   Limits: 64 buildings, 32 labels, 16 frame hooks, 16 tick hooks. Buildings are drawn as illustrations; b.state is one of
   specified, construction, built, tested, verified, and it only changes how the box looks. It proves nothing. Add ?api=off to skip.
   Labels are small chips (class cx-chip, data-cid = the label id) with a short stem and dot that point at their anchor, so a chip reads as attached to what it names.
   city-labels.js hides chips that would overlap or crowd the classic labels; it reads the class and data-cid.
   A chip is kept fully inside the stage using its measured width (4px margin), so long chips are no longer cut off at the edges. */
(function(){
"use strict";
if(window.CityAPI||!window.fetch||/[?&]api=off\b/.test(location.search))return;
var MAXB=64,MAXL=32,MAXH=16,hooks=[],ticks=[],blds={},labs={},ctx0=null,tickLive=false,layer=null,fly=null,errs=0,frames=0,tickN=0;
function warn(m){try{console.warn("city api: "+m);}catch(e){}}
function num(v){return typeof v==="number"&&isFinite(v);}
function without(list,name){return list.filter(function(h){return h.n!==name;});}
var API={version:"1.1",
 onFrame:function(name,fn){if(typeof name!=="string"||typeof fn!=="function")return false;hooks=without(hooks,name);if(hooks.length>=MAXH){warn("hook limit reached: "+name);return false;}hooks.push({n:name,f:fn});return true;},
 onTick:function(name,fn){if(typeof name!=="string"||typeof fn!=="function")return false;ticks=without(ticks,name);if(ticks.length>=MAXH){warn("tick limit reached: "+name);return false;}ticks.push({n:name,f:fn});return true;},
 off:function(name){hooks=without(hooks,name);ticks=without(ticks,name);},
 addBuilding:function(b){if(!b||typeof b.id!=="string"||!num(b.x)||!num(b.z))return false;if(!blds[b.id]&&Object.keys(blds).length>=MAXB){warn("building limit reached: "+b.id);return false;}
  blds[b.id]={id:b.id,x:b.x,z:b.z,w:num(b.w)?b.w:5,d3:num(b.d3)?b.d3:5,h:num(b.h)?b.h:4,state:String(b.state||"specified"),label:b.label?String(b.label):""};return true;},
 removeBuilding:function(id){delete blds[id];},
 addLabel:function(id,text,x,y,z){if(typeof id!=="string"||!num(x)||!num(y)||!num(z))return false;if(!labs[id]&&Object.keys(labs).length>=MAXL){warn("label limit reached: "+id);return false;}labs[id]={id:id,t:String(text),x:x,y:y,z:z,e:labs[id]&&labs[id].e};return true;},
 removeLabel:function(id){var l=labs[id];if(l&&l.e&&l.e.parentNode)l.e.parentNode.removeChild(l.e);delete labs[id];},
 flyTo:function(t){if(fly&&t)try{fly(t);}catch(e){}},
 stats:function(){return {hooks:hooks.length,ticks:ticks.length,buildings:Object.keys(blds).length,labels:Object.keys(labs).length,frames:frames,tickCalls:tickN,errors:errs,live:!!ctx0,tickLive:tickLive};}};
function drawBuilding(c,b){var D=c.D,s=b.state,x=b.x,z=b.z,h=b.h;
 c.box(D,x,0,z,b.w+.6,.14,b.d3+.6,[.82,.78,.62],[1,0,0,0]);
 if(s==="specified"){if(c.lineBox)c.lineBox(c.DL,x,.14,z,b.w,h,b.d3,[1,.8,.35]);else [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(q){c.box(D,x+q[0]*b.w/2,.14,z+q[1]*b.d3/2,.12,h,.12,[1,.8,.35],[1,0,0,0]);});return;}
 if(s==="construction"){[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(q){c.box(D,x+q[0]*b.w/2,.14,z+q[1]*b.d3/2,.24,h,.24,[.55,.55,.6],[1,0,0,0]);});c.box(D,x,.14+h,z,b.w,.16,b.d3,[.55,.55,.6],[1,0,0,0]);return;}
 c.box(D,x,.14,z,b.w,h,b.d3,[.6,.72,.85],[1,0,0,0]);c.box(D,x,.14+h,z,b.w+.6,.3,b.d3+.6,[.25,.28,.34],[1,0,0,0]);
 if(s==="tested"||s==="verified"){var col=s==="verified"?[.2,1,.55]:[1,.75,.2];c.box(D,x,h+.5,z,.14,2.4,.14,col,[2,0,0,0]);c.box(D,x,h+2.9,z,.6,.6,.6,col,[2,0,0,0]);}}
function chipCss(){if(document.getElementById("cx-chip-css"))return;var s=document.createElement("style");s.id="cx-chip-css";
 s.textContent=".cx-chip::after{content:\"\";position:absolute;left:50%;top:100%;width:1px;height:8px;background:#7fa2ff}.cx-chip::before{content:\"\";position:absolute;left:50%;top:calc(100% + 6px);width:5px;height:5px;margin-left:-2px;border-radius:50%;background:#7fa2ff}";
 (document.head||document.documentElement).appendChild(s);}
function frame(c){ctx0=c;frames++;
 var stage=document.getElementById("stage");
 if(!layer&&stage){layer=document.createElement("div");layer.style.cssText="position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none;z-index:5";stage.appendChild(layer);}
 c.W=layer&&layer.clientWidth||600;fly=c.fly||fly;
 hooks.slice().forEach(function(h){try{h.f(c);}catch(e){errs++;warn("hook \""+h.n+"\" threw and was removed: "+e.message);hooks=without(hooks,h.n);}});
 Object.keys(blds).forEach(function(k){try{drawBuilding(c,blds[k]);}catch(e){errs++;warn("building "+k+" removed: "+e.message);delete blds[k];}});
 if(layer)Object.keys(labs).forEach(function(k){try{var l=labs[k],p=c.proj(l.x,l.y,l.z);
  if(!l.e){l.e=document.createElement("div");l.e.style.cssText="position:absolute;left:0;top:0;white-space:nowrap;background:rgba(36,64,122,.92);color:#fff;border:1px solid #7fa2ff;border-radius:9px;padding:1px 7px;font:11px system-ui,sans-serif;pointer-events:none;will-change:transform";l.e.className="cx-chip";l.e.setAttribute("data-cid",l.id);chipCss();layer.appendChild(l.e);}
  if(l.e.textContent!==l.t)l.e.textContent=l.t;
  if(!p){l.e.style.display="none";return;}l.e.style.display="block";
  var w=l.e.offsetWidth||120,lo=w/2+4,hi=c.W-w/2-4,x=lo>hi?c.W/2:Math.max(lo,Math.min(hi,p[0]));l.e.style.transform="translate("+x.toFixed(1)+"px,"+p[1].toFixed(1)+"px) translate(-50%,calc(-100% - 9px))";}catch(e){errs++;warn("label "+k+" removed: "+e.message);delete labs[k];}});}
function tick(dt){tickLive=true;tickN++;
 ticks.slice().forEach(function(h){try{h.f(dt);}catch(e){errs++;warn("tick \""+h.n+"\" threw and was removed: "+e.message);ticks=without(ticks,h.n);}});}
window.CityAPI=API;
var of=window.fetch,A="var GATE80=0,GATE81=0;",B=" RUN.slice().forEach(function(r){var g=r.A[r.i];";
var HOOK="var dynApi=dynScene;dynScene=function(tm){dynApi(tm);try{var A=window.CityAPI;if(A&&A._frame)A._frame({tm:tm,D:D,DL:DL,box:box,boxT:boxT,"+
"quad:typeof quad===\"function\"?quad:null,prism:typeof prism===\"function\"?prism:null,lineSeg:lineSeg,lineBox:typeof lineBox===\"function\"?lineBox:null,reduced:reduced,"+
"proj:function(x,y,z){var p=xf(VP,x,y,z,1);return p[3]>0?[(p[0]/p[3]*.5+.5)*cw,(1-(p[1]/p[3]*.5+.5))*ch]:null;},fly:function(o){try{flyTo(o);}catch(e){}},"+
"agent:function(id){return typeof CMAP!==\"undefined\"?(CMAP[id]||null):null;},"+
"role:function(id){if(typeof CH===\"undefined\")return null;for(var i=0;i<CH.length;i++)if(CH[i].role&&CH[i].role.id===id)return CH[i];return null;},"+
"walk:typeof crxWalk===\"function\"?crxWalk:null,path:typeof crxPath===\"function\"?crxPath:null,near:typeof crxNear===\"function\"?crxNear:null,V:typeof V!==\"undefined\"?V:null});}"+
"catch(e){if(!window.__cityApiFw){window.__cityApiFw=1;try{console.warn(\"city api: frame hook failed: \"+e.message);}catch(x){}}}};";
Object.defineProperty(API,"_frame",{value:frame,enumerable:false});
Object.defineProperty(API,"_tick",{value:tick,enumerable:false});
var TICK="try{if(window.CityAPI&&window.CityAPI._tick)window.CityAPI._tick(dt);}"+
"catch(e){if(!window.__cityApiTw){window.__cityApiTw=1;try{console.warn(\"city api: tick hook failed: \"+e.message);}catch(x){}}}";
function one(s,a,b,nm){var i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0){warn("skipped "+nm+" (anchor not found exactly once)");return s;}return s.slice(0,i)+b+s.slice(i+a.length);}
function ap(src){src=one(src,A,A+HOOK,"frame hook");src=one(src,B,TICK+B,"tick hook");return src;}
window.fetch=function(u,o){
 if(u==="city.js"){return of.call(this,u,o).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var out;
  try{out=ap(t);new Function(out);}catch(e){warn("skipped all, "+e.message);out=t;}
  return new Response(out,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
 return of.apply(this,arguments);};
})();
