/* city-sim3d.js: draws the sandbox city's simulated buildings in the 3D view, using the CityAPI extension (city-api.js).
   OFF by default. It does nothing unless the address has ?sim3d=on (index.html then also loads city-api.js). With it on, each simulated building in the engine state
   is drawn as a violet block on a small plot at the south-west edge of the city (see DEFAULT_PLOT), growing while it is built and fenced with posts while it is renovated.
   Move the plot with ?simplot=X,Z if it overlaps something. Up to 3 of the newest buildings get a short label such as "Sim 12 · simulation". No canon or private names are used.
   It reads the engine state from window.__dock.state() every frame and never changes it. It draws illustrations only: violet means simulated (docs/DESIGN.md principle 5).
   Console: "fly to sim-5" calls window.__sim3d.flyTo("sim-5"). If CityAPI, the engine or the dock is missing, nothing is drawn and the dock note says so.
   NOT yet seen in a real browser: CityAPI has never run on the live page, the plot position is a guess, and the shadow table has no free slots, so these blocks draw without shadows.
   Pure helpers are exported for tests (node --test tools/city_engine/). */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else{root.CitySim3D=api;api.boot(root);}})(typeof self!=="undefined"?self:this,function(){
"use strict";
var DEFAULT_PLOT={x:-62,z:36,cols:6,rows:4,sp:9},MAXLABELS=3,
 VIO=[.42,.3,.62],CAP=[.3,.2,.5],BEACON=[.65,.45,1],PAD=[.74,.62,.46],POST=[.55,.55,.6],
 OLD="Simulated buildings are not drawn in the 3D view yet.",
 ON="Simulated buildings are drawn in the violet plot at the south-west edge of the 3D city (sim3d is on).",
 FAIL="?sim3d=on is set, but the 3D drawing hook did not start, so simulated buildings are not drawn. See the browser console.";
function enabled(search){return /[?&]sim3d=on\b/.test(String(search||""));}
function plotFrom(search){var p={x:DEFAULT_PLOT.x,z:DEFAULT_PLOT.z,cols:DEFAULT_PLOT.cols,rows:DEFAULT_PLOT.rows,sp:DEFAULT_PLOT.sp},m=/[?&]simplot=(-?\d{1,3}),(-?\d{1,3})(?:&|$)/.exec(String(search||""));
 if(m){var x=parseInt(m[1],10),z=parseInt(m[2],10);if(Math.abs(x)<=120&&Math.abs(z)<=120){p.x=x;p.z=z;}}return p;}
function slotXZ(i,p){var c=i%p.cols,r=Math.floor(i/p.cols);return {x:p.x+(c-(p.cols-1)/2)*p.sp,z:p.z+(r-(p.rows-1)/2)*p.sp};}
function numId(id){var n=parseInt(String(id).slice(4),10);return isFinite(n)?n:0;}
function assignSlots(prev,list,max){var used={},map={},sorted=list.slice().sort(function(a,b){return numId(a.id)-numId(b.id);}),i,s,b;
 for(i=0;i<sorted.length;i++){b=sorted[i];s=prev&&prev[b.id];if(typeof s==="number"&&s>=0&&s<max&&!used[s]){map[b.id]=s;used[s]=1;}}
 for(i=0;i<sorted.length;i++){b=sorted[i];if(typeof map[b.id]==="number")continue;for(s=0;s<max;s++)if(!used[s]){map[b.id]=s;used[s]=1;break;}}
 return map;}
function dims(b){var n=numId(b.id);return {w:5+(n%3)*.8,d:5+((n+1)%3)*.8,H:6+(n%5)*1.8,seed:(n*37)%997};}
function heightOf(b,tick,L){var d=dims(b),p;
 if(b.phase==="building"){p=Math.max(0,Math.min(1,(tick-b.at)/L.buildTicks));return Math.max(.6,d.H*p);}
 if(b.phase==="renovating")return d.H*.7;
 return d.H;}
function labelText(b){return "Sim "+numId(b.id)+" \u00b7 simulation";}
function newest(list,n){return list.slice().sort(function(a,b){return (b.born-a.born)||(numId(b.id)-numId(a.id));}).slice(0,n);}
function drawBuilding(c,b,xz,tick,L){var d=dims(b),h=heightOf(b,tick,L),D=c.D,x=xz.x,z=xz.z,box=c.box,k,sx,sz;
 box(D,x,0,z,d.w+1.2,.16,d.d+1.2,PAD,[1,0,0,0]);
 if(b.phase==="building"||b.phase==="renovating"){
  for(k=0;k<4;k++){sx=(k&1?1:-1)*d.w/2;sz=(k&2?1:-1)*d.d/2;box(D,x+sx,.16,z+sz,.24,h+.8,.24,POST,[1,0,0,0]);}
  box(D,x,.16+h+.8,z,d.w+.3,.16,d.d+.3,POST,[1,0,0,0]);
  box(D,x,.16,z,d.w*.78,h,d.d*.78,VIO,[1,d.seed,0,0]);}
 else{
  box(D,x,.16,z,d.w,h,d.d,VIO,[7,d.seed,.55,0]);
  box(D,x,.16+h,z,d.w+.5,.28,d.d+.5,CAP,[1,d.seed,0,0]);
  box(D,x,.44+h,z,.5,1.2,.5,BEACON,[2,0,0,0]);}
 return h;}
function draw(c,s,state,plot,L){var slots,i,b,xz,list=s.b;
 state.slots=assignSlots(state.slots,list,plot.cols*plot.rows);
 for(i=0;i<list.length;i++){b=list[i];if(typeof state.slots[b.id]!=="number")continue;xz=slotXZ(state.slots[b.id],plot);drawBuilding(c,b,xz,s.tick,L);}
 return state.slots;}
function annotate(doc,from,to){try{var dock=doc&&doc.getElementById&&doc.getElementById("cx-dock");if(!dock||!dock.children||!dock.children[0])return;
 var p=dock.children[0],t=p.lastChild;if(t&&typeof t.textContent==="string"){var cur=t.textContent;if(cur.indexOf(from)>=0)t.textContent=cur.replace(from,to);else if(cur.indexOf(ON)>=0&&to===FAIL)t.textContent=cur.replace(ON,to);}}catch(e){}}
function boot(root){var search=(root.location&&root.location.search)||"";if(!enabled(search))return;
 var doc=root.document;
 function ready(){try{start(root,doc,search);}catch(e){try{console.warn("city sim3d: "+e.message);}catch(x){}}}
 if(doc&&doc.readyState==="loading")doc.addEventListener("DOMContentLoaded",ready);else ready();}
function start(root,doc,search){
 var API=root.CityAPI,E=root.CityEngine,D=root.__dock;
 if(!API||typeof API.onFrame!=="function"||!E||!D||typeof D.state!=="function"){
  try{console.warn("city sim3d: skipped (needs CityAPI, the engine and the dock)");}catch(e){}
  root.__sim3d={active:function(){return false;},flyTo:function(){return false;},reason:"missing CityAPI, engine or dock"};annotate(doc,OLD,FAIL);return;}
 var plot=plotFrom(search),L=E.LIMITS,state={slots:{}},shown={},api;
 function syncLabels(s){var keep={},list=newest(s.b,MAXLABELS),i,b,xz,h;
  for(i=0;i<list.length;i++){b=list[i];if(typeof state.slots[b.id]!=="number")continue;xz=slotXZ(state.slots[b.id],plot);h=heightOf(b,s.tick,L);
   keep[b.id]=1;API.addLabel("sim3d-"+b.id,labelText(b),xz.x,h+4,xz.z);}
  Object.keys(shown).forEach(function(id){if(!keep[id])API.removeLabel("sim3d-"+id);});shown=keep;}
 api={active:function(){return true;},
  flyTo:function(id){var s=D.state(),b=null,i;for(i=0;i<s.b.length;i++)if(s.b[i].id===id)b=s.b[i];
   if(!b||typeof state.slots[id]!=="number"||typeof API.flyTo!=="function")return false;
   var xz=slotXZ(state.slots[id],plot),d=dims(b),h=heightOf(b,s.tick,L);
   API.flyTo({id:"sim3d-"+id,x:xz.x,z:xz.z,w:d.w,d3:d.d,top:h+6,name:labelText(b)});return true;},
  plot:function(){return plot;},slots:function(){return state.slots;}};
 root.__sim3d=api;
 API.onFrame("sim3d",function(c){var s=D.state();if(!s||!Array.isArray(s.b))return;draw(c,s,state,plot,L);syncLabels(s);});
 annotate(doc,OLD,ON);
 if(typeof root.setTimeout==="function")root.setTimeout(function(){try{var st=typeof API.stats==="function"?API.stats():null;if(st&&st.live===false){annotate(doc,ON,FAIL);root.__sim3d.active=function(){return false;};}}catch(e){}},5000);}
return {DEFAULT_PLOT:DEFAULT_PLOT,enabled:enabled,plotFrom:plotFrom,slotXZ:slotXZ,assignSlots:assignSlots,dims:dims,heightOf:heightOf,labelText:labelText,newest:newest,draw:draw,boot:boot};
});
