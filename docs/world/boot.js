/* world/boot.js: the v2 preview switch. It does nothing unless the address has ?world=on. With the flag on it draws the city with the world modules (scene model, recipes, renderer, camera)
   on a second canvas over the stage, from the page's own NODES and DISTRICTS, and hides the classic canvas. A button on the stage switches back to the classic view at any time.
   The classic city.js keeps running underneath, so every other layer (list view, panels, dock, console, Q&A) works as before.
   Preview only, and it says so on the stage: it draws the static city, the district filters, and the simulated buildings from window.__dock; it does not draw the walking figures, the cars,
   the Workshop Yard builds or the special civic shapes, and clicking a building does not select it yet. Labels: the six landmarks at rest, and the three newest simulated buildings.
   Controls: drag to orbit, shift-drag or right-drag to pan, wheel or pinch to zoom, arrow keys and +/- on the focused canvas, double-click or Reset view to go home.
   Choosing a district filter flies the camera to that district (instant under reduced motion). Draw settings are inferred (see world/renderer.js).
   If WebGL, the world modules, NODES or DISTRICTS are missing it does nothing and the classic city stays. No network, eval or innerHTML; nothing is stored. */
(function(){
"use strict";
if(!/[?&]world=on\b/.test(location.search))return;
var W=window,doc=document;
function warn(m){try{console.warn("world v2: "+m);}catch(e){}}
function ready(fn){if(doc.readyState==="loading")doc.addEventListener("DOMContentLoaded",fn);else fn();}
ready(function(){try{start();}catch(e){warn("stopped: "+e.message);}});
function start(){
 var stage=doc.getElementById("stage"),old=doc.getElementById("city"),oldLabels=doc.getElementById("labels"),nodes=null,dists=null;
 try{nodes=typeof NODES!=="undefined"?NODES:null;dists=typeof DISTRICTS!=="undefined"?DISTRICTS:null;}catch(e){}
 var need=["WorldGeo","WorldMath","WorldShaders","WorldLayout","WorldModel","WorldCamera","WorldRecipes","WorldRenderer"].filter(function(k){return !W[k];});
 if(!stage||!old||!nodes||!dists||need.length){warn("skipped, missing: "+(need.join(",")||(!stage?"stage":!old?"canvas":"NODES/DISTRICTS")));return;}
 var cv=doc.createElement("canvas");cv.id="world";cv.tabIndex=0;cv.setAttribute("role","img");
 cv.setAttribute("aria-label","Interactive 3D map, version 2 preview. Arrow keys orbit, plus and minus zoom. A text list with the same content is below.");
 cv.style.cssText="position:absolute;left:0;top:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none;z-index:1";
 stage.insertBefore(cv,oldLabels||null);
 var R=W.WorldRenderer.create(cv);
 if(!R.ok){warn("skipped, "+R.reason);if(cv.parentNode)cv.parentNode.removeChild(cv);return;}
 var C=W.WorldCamera,Mx=W.WorldMath,Rc=W.WorldRecipes,E=W.CityEngine;
 var M=W.WorldModel.create({nodes:nodes,buildTicks:(E&&E.LIMITS&&E.LIMITS.buildTicks)||30});
 if(M.skipped().length)warn("not placed (district unknown to the layout): "+M.skipped().join(", "));
 var dd=dists.map(function(d){return {id:d.id,name:String(d.name||d.id),rgb:W.WorldGeo.hex(d.color)};});
 var cam=C.create(),filter="all",dirty=true,on=true,tween=null,lastT=0,simKey="",cssW=0,cssH=0,vp=null;
 function reduced(){return !!(W.__cityMotion&&W.__cityMotion.reduced);}
 function buildStatic(){R.setStatic(Rc.buildStatic(M,{districts:dd,filter:filter}));dirty=true;}
 function buildSandbox(){var arr=[];M.objects().forEach(function(o){if(o.layer==="sandbox")Rc.buildSandbox(o,arr);});R.setSandbox(new Float32Array(arr));dirty=true;}
 function syncSim(){
  var D=W.__dock,s=D&&typeof D.state==="function"?D.state():null;if(!s||!Array.isArray(s.b))return;
  var key=s.tick+"|"+s.b.map(function(b){return b.id+b.phase;}).join(",");if(key===simKey)return;simKey=key;
  var d=M.update(s);if(d.added.length||d.removed.length||d.changed.length)buildSandbox();}
 function fly(to){if(reduced()){cam=C.clamp(to);tween=null;dirty=true;return;}tween={from:cam,to:C.clamp(to),t0:performance.now(),ms:650};}
 function size(){cssW=Math.max(320,stage.clientWidth);cssH=Math.max(200,stage.clientHeight);R.resize(cssW,cssH,W.devicePixelRatio||1);dirty=true;}
 var bt=doc.createElement("button");bt.type="button";bt.id="world-toggle";bt.setAttribute("aria-pressed","true");
 bt.style.cssText="position:absolute;left:10px;bottom:34px;z-index:9;max-width:70%;text-align:left;font-size:12px;padding:3px 10px;border-radius:3px;background:rgba(246,241,231,.96);border:1px solid #5b3fa0;color:#241f18";
 function label(){bt.textContent=on?"World v2 preview: on. Click for the classic view. Not drawn yet: figures, cars, builds; click-select.":"Classic view. Click to turn the World v2 preview back on.";}
 stage.appendChild(bt);
 var layer=doc.createElement("div");layer.id="world-labels";layer.style.cssText="position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none;z-index:2";stage.insertBefore(layer,oldLabels||null);
 function setOn(v){on=v;cv.style.display=v?"block":"none";layer.style.display=v?"block":"none";old.style.visibility=v?"hidden":"visible";if(oldLabels)oldLabels.style.display=v?"none":"";bt.setAttribute("aria-pressed",String(v));label();dirty=true;}
 bt.addEventListener("click",function(){setOn(!on);});
 var ptr={},drag=null,pinch=0;
 function pdist(){var k=Object.keys(ptr);if(k.length<2)return 0;var a=ptr[k[0]],b=ptr[k[1]];return Math.hypot(a.x-b.x,a.y-b.y);}
 cv.addEventListener("pointerdown",function(e){try{cv.setPointerCapture(e.pointerId);}catch(x){}ptr[e.pointerId]={x:e.clientX,y:e.clientY};tween=null;cv.style.cursor="grabbing";drag={pan:e.shiftKey||e.button===2};pinch=pdist();});
 cv.addEventListener("pointermove",function(e){var p=ptr[e.pointerId];if(!p)return;var dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(Object.keys(ptr).length>=2){var d=pdist();if(pinch&&d){cam=C.clamp(Object.assign({},cam,{dist:cam.dist*pinch/d}));}pinch=d;dirty=true;return;}
  if(drag&&drag.pan){var k=cam.dist*.0016;cam=C.clamp(Object.assign({},cam,{tx:cam.tx-(dx*Math.cos(cam.yaw)+dy*Math.sin(cam.yaw))*k,tz:cam.tz+(dx*Math.sin(cam.yaw)-dy*Math.cos(cam.yaw))*k}));}
  else cam=C.clamp(Object.assign({},cam,{yaw:cam.yaw-dx*.005,pitch:cam.pitch+dy*.004}));dirty=true;});
 function up(e){delete ptr[e.pointerId];if(!Object.keys(ptr).length){drag=null;cv.style.cursor="grab";}pinch=pdist();}
 cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);cv.addEventListener("contextmenu",function(e){e.preventDefault();});
 cv.addEventListener("wheel",function(e){e.preventDefault();tween=null;cam=C.clamp(Object.assign({},cam,{dist:cam.dist*Math.exp(e.deltaY*.0012)}));dirty=true;},{passive:false});
 cv.addEventListener("dblclick",function(){fly(C.views.city());});
 cv.addEventListener("keydown",function(e){var k=e.key,c=Object.assign({},cam),h=true;
  if(k==="ArrowLeft")c.yaw+=.08;else if(k==="ArrowRight")c.yaw-=.08;else if(k==="ArrowUp")c.pitch+=.05;else if(k==="ArrowDown")c.pitch-=.05;
  else if(k==="+"||k==="=")c.dist*=.9;else if(k==="-"||k==="_")c.dist*=1.1;else if(k==="0"||k==="Home"){fly(C.views.city());e.preventDefault();return;}else h=false;
  if(h){e.preventDefault();tween=null;cam=C.clamp(c);dirty=true;}});
 doc.addEventListener("click",function(e){var t=e.target;if(!t||!t.closest)return;
  if(t.closest("#home")&&on){fly(C.views.city());return;}
  if(t.closest("#filters button")){W.setTimeout(function(){var pressed=doc.querySelector("#filters button[aria-pressed=true]"),nm=pressed?String(pressed.textContent||"").trim().toLowerCase():"",id="all",i;
   for(i=0;i<dd.length;i++)if(dd[i].name.toLowerCase()===nm||dd[i].id===nm){id=dd[i].id;break;}
   if(id!==filter){filter=id;buildStatic();var lot=M.lots()[id];fly(id==="all"||!lot?C.views.city():C.views.district(lot));}},0);}});
 var labs={};
 function newestSim(list){return list.filter(function(l){return l.layer==="sandbox";}).sort(function(a,b){return parseInt(String(b.id).slice(4),10)-parseInt(String(a.id).slice(4),10);}).slice(0,3);}
 function drawLabels(){
  if(!vp)return;var want=M.labels({}).filter(function(l){return l.layer==="canon";}).concat(newestSim(M.labels({sandbox:true}))),keep={};
  want.forEach(function(l){var o=M.byId(l.id);if(!o)return;keep[l.id]=1;var el=labs[l.id];
   if(!el){el=doc.createElement("div");el.style.cssText="position:absolute;left:0;top:0;white-space:nowrap;font:500 11px system-ui,sans-serif;padding:1px 7px;border-radius:3px;will-change:transform;"+(l.layer==="sandbox"?"background:#5b3fa0;color:#fff;border:0":"background:rgba(246,241,231,.94);color:#241f18;border:1px solid #d8cfbd");layer.appendChild(el);labs[l.id]=el;}
   if(el.textContent!==l.text)el.textContent=l.text;
   var p=Mx.xf(vp,o.x,o.topY+1.5,o.z,1);if(p[3]<=0){el.style.display="none";return;}
   var x=(p[0]/p[3]*.5+.5)*cssW,y=(1-(p[1]/p[3]*.5+.5))*cssH;el.style.display="block";el.style.transform="translate("+x.toFixed(1)+"px,"+y.toFixed(1)+"px) translate(-50%,-120%)";});
  Object.keys(labs).forEach(function(id){if(!keep[id]){if(labs[id].parentNode)labs[id].parentNode.removeChild(labs[id]);delete labs[id];}});}
 function frame(ts){
  W.requestAnimationFrame(frame);if(!on)return;
  if(tween){var t=(performance.now()-tween.t0)/tween.ms;cam=C.tween(tween.from,tween.to,t);dirty=true;if(t>=1){cam=tween.to;tween=null;}}
  syncSim();
  var anim=!reduced()&&ts-lastT>60;
  if(dirty||anim){lastT=ts;dirty=false;R.draw(cam,reduced()?0:ts/1000);vp=C.matrices(cam,cv.width/cv.height).vp;drawLabels();}}
 if(W.ResizeObserver)new W.ResizeObserver(size).observe(stage);W.addEventListener("resize",size);
 size();buildStatic();syncSim();setOn(true);W.requestAnimationFrame(frame);
 W.__world={model:M,renderer:R,camera:function(){return cam;},filter:function(){return filter;},stats:function(){return R.stats();},on:function(){return on;}};}
})();
