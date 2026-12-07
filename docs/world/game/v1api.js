/* world/game/v1api.js: gives the classic city (v1) a working CityAPI frame hook, so the game can draw its houses in it. Loaded by index.html only when the address has ?game=on,
   before city-upgrade.js. WHY: city-api.js (window.CityAPI) was written to patch city.js by wrapping fetch, but its two anchors do not exist in the current city.js, so its frame hook never ran.
   This file wraps fetch for "city.js" the same way and inserts one statement after the camera declaration (var cam=...). The statement wraps dynScene so each drawn frame also calls
   window.CityAPI._frame(...) with the drawing context (D, DL, box, boxT, quad, prism, lineSeg, lineBox, reduced, proj, fly, and the walking-figure helpers when present).
   city-upgrade.js then patches the same text as before; its replaced region ends before the camera line, so this insertion survives.
   If the anchor is missing or the patched text does not parse, the original city.js is used unchanged, a warning is logged, and nothing is drawn through CityAPI. It never touches the engine or the game state.
   NOT yet run in a real browser. Pure patch() is exported for tests (node --test tools/world_game/). */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else api.install(root);})(typeof self!=="undefined"?self:this,function(){
"use strict";
var ANCHOR="var cam={tx:0,ty:8,tz:0,yaw:.65,pitch:.4,dist:96,gtx:0,gty:8,gtz:0,gdist:96,fov:.82};";
var HOOK="var dynCityApi=dynScene;dynScene=function(tm){dynCityApi(tm);try{var A=window.CityAPI;if(A&&A._frame)A._frame({tm:tm,D:D,DL:DL,box:box,boxT:boxT,quad:typeof quad===\"function\"?quad:null,prism:typeof prism===\"function\"?prism:null,lineSeg:lineSeg,lineBox:typeof lineBox===\"function\"?lineBox:null,reduced:reduced,proj:function(x,y,z){var p=xf(VP,x,y,z,1);return p[3]>0?[(p[0]/p[3]*.5+.5)*cw,(1-(p[1]/p[3]*.5+.5))*ch]:null;},fly:function(o){try{flyTo(o);}catch(e){}},agent:function(id){return typeof CMAP!==\"undefined\"?(CMAP[id]||null):null;},role:function(id){if(typeof CH===\"undefined\")return null;for(var i=0;i<CH.length;i++)if(CH[i].role&&CH[i].role.id===id)return CH[i];return null;},walk:typeof crxWalk===\"function\"?crxWalk:null,path:typeof crxPath===\"function\"?crxPath:null,near:typeof crxNear===\"function\"?crxNear:null,V:typeof V!==\"undefined\"?V:null});}catch(e){if(!window.__cityApiFw){window.__cityApiFw=1;try{console.warn(\"city api: frame hook failed: \"+e.message);}catch(x){}}}};";
function warn(m){try{console.warn("game v1api: "+m);}catch(e){}}
function patch(src){var i=src.indexOf(ANCHOR),out;
 if(i<0||src.indexOf(ANCHOR,i+1)>=0)return {text:src,ok:false,why:"camera anchor not found exactly once"};
 out=src.slice(0,i+ANCHOR.length)+"\n"+HOOK+src.slice(i+ANCHOR.length);
 try{new Function(out);}catch(e){return {text:src,ok:false,why:"patched text does not parse: "+e.message};}
 return {text:out,ok:true,why:""};}
function install(root){var search=(root.location&&root.location.search)||"",of;
 if(!/[?&]game=on\b/.test(search)||typeof root.fetch!=="function"||root.__v1api)return;
 of=root.fetch;root.__v1api={patched:null,why:"waiting"};
 root.fetch=function(u,o){
  if(u==="city.js"){return of.call(this,u,o).then(function(r){if(!r.ok)return r;
   return r.text().then(function(t){var res=patch(t);root.__v1api.patched=res.ok;root.__v1api.why=res.why;if(!res.ok)warn("skipped: "+res.why);
    return new Response(res.text,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
  return of.apply(this,arguments);};}
return {ANCHOR:ANCHOR,HOOK:HOOK,patch:patch,install:install};
});
