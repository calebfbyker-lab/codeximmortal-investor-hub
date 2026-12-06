/* world/game/city3d.js: draws the game kernel's seven houses in the World v2 3D city, through the CityAPI of world/cityapi.js. It is loaded by panel.js and only when the address
   has both ?game=on and ?world=on. With either missing it does nothing. It reads the game state from window.__game.state() every frame and never changes it.
   Each house is a violet block on a plot in a row at the north edge of the city (default centre x=0, z=-72, north of the War Lab; move it with ?gameplot=X,Z if it overlaps something).
   Height grows with the house's Codex cash (a simulation score, not money). Lab levels stack small blocks beside the house, a Space-Kinetic Mesh adds a thin spire, certified items
   are small cubes in front, a bar shows trust, a lab fault adds a red-orange block, and the crown is a bright pale tower with a star in the label. A declared war draws a blinking violet beam
   between the two houses; a war that just ended stays visible for 12 ticks. Labels read "House name . K score . simulation" and take the violet label style.
   Violet and the word "simulation" mark everything here (docs/DESIGN.md principle 5). Gold is not used: gold means "files exist" in the city's evidence legend.
   NOT yet run in a real browser: CityAPI has never run on the live page, the plot position is a guess and nothing here casts shadows. Pure helpers are exported for tests (node --test tools/world_game/). */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else{root.WorldGame3D=api;api.boot(root);}})(typeof self!=="undefined"?self:this,function(){
"use strict";
var DEFAULT_PLOT={x:0,z:-72,sp:12},W_=6,D_=6,
 VIO=[.42,.3,.62],CAP=[.3,.2,.5],BEACON=[.65,.45,1],PAD=[.74,.62,.46],LABC=[.5,.38,.72],FAULT=[.85,.35,.3],BEAM=[.78,.6,1],CROWN=[.85,.78,1],BAR=[.6,.5,.85],RECENT=12;
function enabled(search){search=String(search||"");return /[?&]game=on\b/.test(search)&&/[?&]world=on\b/.test(search);}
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
function syncLabels(API,s,plot,shown){var n=s.houses.length,keep={},i,h,xz,id;
 for(i=0;i<n;i++){h=s.houses[i];xz=slot(i,n,plot);id="game3d-"+h.id;keep[id]=1;API.addLabel(id,labelText(s,h),xz.x,height(h)+5,xz.z);}
 keep["game3d-plot"]=1;API.addLabel("game3d-plot","Game quarter \u00b7 simulation",plot.x,2.5,plot.z+10);
 Object.keys(shown||{}).forEach(function(k){if(!keep[k])API.removeLabel(k);});return keep;}
function boot(root){var search=(root.location&&root.location.search)||"";
 if(!enabled(search)){root.__game3d={active:function(){return false;},reason:"needs ?game=on and ?world=on"};return;}
 var API=root.CityAPI,plot=plotFrom(search),shown={};
 if(!API||typeof API.onFrame!=="function"){try{console.warn("game 3d: skipped (needs CityAPI from ?world=on)");}catch(e){}
  root.__game3d={active:function(){return false;},reason:"missing CityAPI"};return;}
 root.__game3d={active:function(){return true;},plot:function(){return plot;},
  flyTo:function(id){var g=root.__game&&root.__game.state(),i;if(!g)return false;i=houseIndex(g,id);if(i<0||typeof API.flyTo!=="function")return false;
   var xz=slot(i,g.houses.length,plot);API.flyTo({id:"game3d-"+id,x:xz.x,z:xz.z,w:W_,d3:D_,top:height(g.houses[i])+6,name:g.houses[i].name});return true;}};
 API.onFrame("game3d",function(c){var g=root.__game&&typeof root.__game.state==="function"?root.__game.state():null;
  if(!g||!Array.isArray(g.houses)||!g.houses.length)return;draw(c,g,plot);shown=syncLabels(API,g,plot,shown);});}
return {DEFAULT_PLOT:DEFAULT_PLOT,enabled:enabled,plotFrom:plotFrom,slot:slot,height:height,labelText:labelText,draw:draw,syncLabels:syncLabels,boot:boot};
});
