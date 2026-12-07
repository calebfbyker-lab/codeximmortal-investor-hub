/* world/game/city3d.js: draws the game kernel's seven houses in the classic 3D city (v1), through window.CityAPI (city-api.js). The frame hook that CityAPI needs
   in the classic city is installed by v1api.js; this file only registers a frame hook and draws.
   It is loaded by panel.js and only does something when the address has ?game=on. It reads the game state from window.__game.state() every frame and never changes it.
   Each house is a violet block on a plot in a row (default centre x=0, z=-72, north of the War Lab district; move it with ?gameplot=X,Z if it overlaps something).
   Height grows with the house's Codex cash (a simulation score, not money). Lab levels stack small blocks beside the house, a Space-Kinetic Mesh adds a thin spire, certified items
   are small cubes in front, a bar shows trust, a lab fault adds a red-orange block, and the crown is a bright pale tower. A declared war draws a blinking violet beam
   between the two houses; a war that just ended stays visible for 12 ticks. Labels are this file's own violet DOM chips reading "House name . K score . simulation".
   Violet and the word "simulation" mark everything here. Gold is not used: gold means "files exist" in the city's evidence legend.
   Works with any CityAPI 1.1. NOT yet run in a real browser. Pure helpers are exported for tests (node --test tools/world_game/). */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else{root.WorldGame3D=api;api.boot(root);}})(typeof self!=="undefined"?self:this,function(){
"use strict";
var DEFAULT_PLOT={x:0,z:-72,sp:12},W_=6,D_=6,
 VIO=[.42,.3,.62],CAP=[.3,.2,.5],BEACON=[.65,.45,1],PAD=[.74,.62,.46],LABC=[.5,.38,.72],FAULT=[.85,.35,.3],BEAM=[.78,.6,1],CROWN=[.85,.78,1],BAR=[.6,.5,.85],RECENT=12;
function enabled(search){return /[?&]game=on\b/.test(String(search||""));}
function plotFrom(search){var p={x:DEFAULT_PLOT.x,z:DEFAULT_PLOT.z,sp:DEFAULT_PLOT.sp},m=/[?&]gameplot=(-?\d{1,3}),(-?\d{1,3})(?:&|$)/.exec(String(search||""));
 if(m){var x=parseInt(m[1],10),z=parseInt(m[2],10);if(Math.abs(x)<=120&&Math.abs(z)<=120){p.x=x;p.z=z;}}return p;}
function slot(i,n,plot){return {x:plot.x+(i-(n-1)/2)*plot.sp,z:plot.z};}
function height(h){var t=Math.max(0,Number(h.treasury)||0);return 4+Math.min(14,Math.sqrt(t)*.6);}
function certifiedCount(s,hid){var n=0,i,it;for(i=0;i<(s.items||[]).length;i++){it=s.items[i];if(it.house===hid&&it.status==="certified"&&it.dur>0)n++;}return n;}
function houseIndex(s,id){var i;for(i=0;i<s.houses.length;i++)if(s.houses[i].id===id)return i;return -1;}
function labelText(s,h){return (s.king&&s.king.house===h.id?"\u2605 ":"")+h.name+" \u00b7 K "+h.K+" \u00b7 simulation";}
function beam(c,A,B,y,col){c.lineSeg(c.DL,[A.x,y,A.z],[B.x,y,B.z],col);c.lineSeg(c.DL,[A.x,y+.5,A.z],[B.x,y+.5,B.z],col);}
function draw(c,s,plot){var D=c.D,n=s.houses.length,i,h,xz,H,seed,k,cnt,box=c.box,blink,pw,a,b,w;
 for(i=0;i<n;i++){h=s.houses[i];xz=slot(i,n,plot);H=height(h);seed=(i+1)*131%997;
  box(D,xz.x,0,xz.z,W_+2,.16,D_+2,PAD,[1,0,0,0]);
  box(D,xz.x,.16,xz.z,W_,H,D_,VIO,[7,seed,.55,0]);
  box(D,xz.x,.16+H,xz.z,W_+.5,.28,D_+.5,CAP,[1,seed,0,0]);
  for(k=0;k<Math.max(1,Math.min(5,h.lab||1));k++)box(D,xz.x-W_/2-1.6,.16+k*1.1,xz.z-1.2,1.6,1,1.6,LABC,[1,0,0,0]);
  if(h.fault)box(D,xz.x-W_/2-1.6,.16+Math.max(1,Math.min(5,h.lab||1))*1.1,xz.z-1.2,1.2,.8,1.2,FAULT,[2,0,0,0]);
  if(h.mesh)box(D,xz.x+W_/2+1.4,.16,xz.z-W_/2,.5,H+5,.5,BEACON,[2,0,0,0]);
  cnt=Math.min(8,certifiedCount(s,h.id));for(k=0;k<cnt;k++)box(D,xz.x-3+k*.8,.16,xz.z+D_/2+1.4,.6,.6,.6,LABC,[1,0,0,0]);
  box(D,xz.x+W_/2+2.2,.16,xz.z+D_/2,.4,Math.max(.2,Math.min(100,h.trust||0)/100*6),.4,BAR,[1,0,0,0]);
  if(s.king&&s.king.house===h.id)box(D,xz.x,.44+H,xz.z,1.4,2.4,1.4,CROWN,[2,0,0,0]);}
 blink=c.reduced||Math.sin((c.tm||0)*6)>-0.2;
 pw=s.pending;if(pw&&blink){a=houseIndex(s,pw.att);b=houseIndex(s,pw.def);if(a>=0&&b>=0)beam(c,slot(a,n,plot),slot(b,n,plot),height(s.houses[a])+3,BEAM);}
 if(s.wars&&s.wars.length){w=s.wars[s.wars.length-1];if(s.tick-w.tick<=RECENT){a=houseIndex(s,w.att);b=houseIndex(s,w.def);if(a>=0&&b>=0)beam(c,slot(a,n,plot),slot(b,n,plot),height(s.houses[a])+1.5,CAP);}}
}
function labelCss(){return "position:absolute;left:0;top:0;white-space:nowrap;background:rgba(80,45,140,.85);border:1px solid rgba(200,170,255,.6);border-radius:9px;padding:0 6px;font:10px system-ui,sans-serif;color:#fff;pointer-events:none;will-change:transform";}
function makeLayer(doc,stage){var l=doc.createElement("div");l.style.cssText="position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none;z-index:6";stage.appendChild(l);return l;}
function place(e,p){if(p){e.style.display="block";e.style.transform="translate("+p[0].toFixed(1)+"px,"+p[1].toFixed(1)+"px) translate(-50%,-100%)";}else e.style.display="none";}
function syncLabels(doc,layer,s,plot,shown,proj){var n=s.houses.length,keep={},i,h,xz,id,e,p;
 for(i=0;i<n;i++){h=s.houses[i];xz=slot(i,n,plot);id="game3d-"+h.id;keep[id]=1;e=shown[id];
  if(!e){e=doc.createElement("div");e.style.cssText=labelCss();layer.appendChild(e);shown[id]=e;}
  if(e.textContent!==labelText(s,h))e.textContent=labelText(s,h);
  place(e,proj?proj(xz.x,height(h)+5,xz.z):null);}
 keep["game3d-plot"]=1;e=shown["game3d-plot"];
 if(!e){e=doc.createElement("div");e.style.cssText=labelCss();layer.appendChild(e);shown["game3d-plot"]=e;}
 if(e.textContent!=="Game quarter \u00b7 simulation")e.textContent="Game quarter \u00b7 simulation";
 place(e,proj?proj(plot.x,2.5,plot.z+10):null);
 Object.keys(shown).forEach(function(k){if(!keep[k]){if(shown[k].parentNode)shown[k].parentNode.removeChild(shown[k]);delete shown[k];}});
 return shown;}
function boot(root){var search=(root.location&&root.location.search)||"";
 if(!enabled(search)){root.__game3d={active:function(){return false;},reason:"needs ?game=on"};return;}
 var API=root.CityAPI,doc=root.document,plot=plotFrom(search),shown={},layer=null;
 if(!API||typeof API.onFrame!=="function"||!doc){try{console.warn("game 3d: skipped (needs CityAPI)");}catch(e){}
  root.__game3d={active:function(){return false;},reason:"missing CityAPI"};return;}
 var stage=doc.getElementById&&doc.getElementById("stage");
 if(stage)layer=makeLayer(doc,stage);
 root.__game3d={active:function(){return true;},plot:function(){return plot;},
  flyTo:function(id){var g=root.__game&&root.__game.state(),i;if(!g)return false;i=houseIndex(g,id);if(i<0||typeof API.flyTo!=="function")return false;
   var xz=slot(i,g.houses.length,plot);API.flyTo({id:"game3d-"+id,x:xz.x,z:xz.z,w:W_,d3:D_,top:height(g.houses[i])+6,name:g.houses[i].name});return true;}};
 API.onFrame("game3d",function(c){var g=root.__game&&typeof root.__game.state==="function"?root.__game.state():null;
  if(!g||!Array.isArray(g.houses)||!g.houses.length)return;draw(c,g,plot);
  if(layer)shown=syncLabels(doc,layer,g,plot,shown,typeof c.proj==="function"?c.proj:null);});}
return {DEFAULT_PLOT:DEFAULT_PLOT,enabled:enabled,plotFrom:plotFrom,slot:slot,height:height,labelText:labelText,draw:draw,syncLabels:syncLabels,makeLayer:makeLayer,labelCss:labelCss,boot:boot};
});
