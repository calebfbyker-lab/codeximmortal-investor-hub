/* world/model.js: the scene model. One list of placed objects for the whole city, each tagged canon or sandbox, so the renderer, click-picking, labels and the list view can all read the same thing.
   Pure code: no DOM and no WebGL. It never changes the nodes or the engine state it is given.
   Rules it enforces (docs/DESIGN.md): every sandbox object has evidence "simulation" and layer "sandbox"; a private node (vis "private") is never offered as a label;
   nothing here writes canon. Canon positions come from world/layout.js and match city.js.
   Sandbox placement is a stand-in: it keeps the plot that docs/city-sim3d.js uses today (a guessed position) until the placement decision in docs/ARCHITECTURE-V2.md is made.
   The engine fields used are the ones city-sim3d.js already reads (id, phase, born, at, name) and E.LIMITS.buildTicks. Not yet run against the real engine in a browser.
   Loads as window.WorldModel in the browser and with require() in Node. */
(function(root,factory){
 var cjs=(typeof module==="object"&&module.exports),L=cjs?require("./layout.js"):root.WorldLayout;
 var api=factory(L);if(cjs)module.exports=api;else root.WorldModel=api;})(typeof self!=="undefined"?self:this,function(Lay){
"use strict";
var PLOT={x:-62,z:36,cols:6,rows:4,sp:9},LANDMARKS=["wb-hub","wl-master","rs-agent","rs-local","in-start","wb-main"];
function numId(id){var n=parseInt(String(id).slice(4),10);return isFinite(n)?n:0;}
function simDims(b){var n=numId(b.id);return {w:5+(n%3)*.8,d:5+((n+1)%3)*.8,H:6+(n%5)*1.8,seed:(n*37)%997};}
function slotXZ(i,p){var c=i%p.cols,r=Math.floor(i/p.cols);return {x:p.x+(c-(p.cols-1)/2)*p.sp,z:p.z+(r-(p.rows-1)/2)*p.sp};}
function assignSlots(prev,list,max){
 var used={},map={},sorted=list.slice().sort(function(a,b){return numId(a.id)-numId(b.id);}),i,s,b;
 for(i=0;i<sorted.length;i++){b=sorted[i];s=prev&&prev[b.id];if(typeof s==="number"&&s>=0&&s<max&&!used[s]){map[b.id]=s;used[s]=1;}}
 for(i=0;i<sorted.length;i++){b=sorted[i];if(typeof map[b.id]==="number")continue;for(s=0;s<max;s++)if(!used[s]){map[b.id]=s;used[s]=1;break;}}
 return map;}
function kindOf(t){return t==="repo"||t==="module"||t==="product"||t==="site"?t:"civic";}
function create(opts){
 var nodes=(opts&&opts.nodes)||[],lay=Lay.layout(nodes,opts&&opts.lay),buildTicks=(opts&&opts.buildTicks)||30,plot=(opts&&opts.plot)||PLOT,slots={},canon=[],sandbox=[],byId={},last={};
 lay.placed.forEach(function(p){
  var n=p.node,o={id:n.id,name:String(n.name||n.id),layer:"canon",kind:kindOf(n.type),district:n.d,evidence:String(n.ev||"unverified"),phase:"built",progress:1,
   x:p.x,z:p.z,w:p.w,d:p.d3,h:p.H,topY:p.top,vis:n.vis==="private"?"private":"public",seed:p.seed};
  canon.push(o);byId[o.id]=o;});
 function simObject(b,slot,tick){
  var d=simDims(b),xz=slotXZ(slot,plot),phase=String(b.phase||"active"),prog=1;
  if(phase==="building"){var at=typeof b.at==="number"?b.at:(typeof b.born==="number"?b.born:tick);prog=Math.max(0,Math.min(1,(tick-at)/buildTicks));}
  var h=phase==="building"?Math.max(.6,d.H*prog):(phase==="renovating"?d.H*.7:d.H);
  return {id:b.id,name:"Sim "+numId(b.id),layer:"sandbox",kind:"repo",district:"sandbox",evidence:"simulation",phase:phase,progress:prog,
   x:xz.x,z:xz.z,w:d.w,d:d.d,h:h,topY:h+6,vis:"public",seed:d.seed};}
 function diff(prev,next){
  var added=[],removed=[],changed=[],k;
  Object.keys(next).forEach(function(id){if(!prev[id])added.push(id);else if(prev[id].phase!==next[id].phase||prev[id].progress!==next[id].progress||prev[id].h!==next[id].h)changed.push(id);});
  Object.keys(prev).forEach(function(id){if(!next[id])removed.push(id);});
  return {added:added,removed:removed,changed:changed};}
 var model={
  update:function(state){
   var list=(state&&Array.isArray(state.b))?state.b:[],tick=(state&&state.tick)||0,max=plot.cols*plot.rows,next={},i;
   slots=assignSlots(slots,list,max);sandbox=[];
   for(i=0;i<list.length;i++){var b=list[i];if(typeof slots[b.id]!=="number")continue;var o=simObject(b,slots[b.id],tick);sandbox.push(o);next[o.id]=o;}
   var d=diff(last,next);last=next;
   Object.keys(byId).forEach(function(id){if(byId[id].layer==="sandbox")delete byId[id];});
   sandbox.forEach(function(o){byId[o.id]=o;});
   return d;},
  objects:function(){return canon.concat(sandbox);},
  byId:function(id){return byId[id]||null;},
  pickBoxes:function(){return canon.concat(sandbox).map(function(o){return {id:o.id,x0:o.x-o.w/2,x1:o.x+o.w/2,z0:o.z-o.d/2,z1:o.z+o.d/2,y0:0,y1:o.topY};});},
  labels:function(view){
   var out=[],i,o,all=canon.concat(sandbox);view=view||{};
   for(i=0;i<all.length;i++){o=all[i];if(o.vis==="private")continue;
    var landmark=LANDMARKS.indexOf(o.id)>=0,rest=view.mode!=="focus";
    if(o.layer==="sandbox"){if(view.sandbox)out.push({id:o.id,text:o.name+" \u00b7 simulation",layer:"sandbox",priority:1});continue;}
    if(landmark||!rest||view.selected===o.id||view.hover===o.id)out.push({id:o.id,text:o.name,layer:"canon",priority:landmark?3:2});}
   return out;},
  skipped:function(){return lay.skipped.slice();},
  lots:function(){return lay.lots;}};
 return model;}
return {create:create,LANDMARKS:LANDMARKS,PLOT:PLOT,assignSlots:assignSlots,slotXZ:slotXZ,simDims:simDims};
});
