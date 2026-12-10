/* world/game/city3d.js: draws the game kernel's seven houses in the classic 3D city (v1), through window.CityAPI (city-api.js). The frame hook that CityAPI needs
   in the classic city is installed by v1api.js; this file only registers a frame hook and draws.
   It is loaded by panel.js and only does something when the address has ?game=on. It reads the game state from window.__game.state() every frame and never changes it.
   Layout: with the seven kernel houses, each house stands just outside one classic district, on the side that faces away from the central ziggurat. The mapping is a proposal
   (HOUSE_DISTRICT below, by house order) and the district table (DIST) mirrors the layout table in city.js and graph-data.js; a test checks that they still match.
   With any other number of houses, or with ?gameplot=X,Z in the address, the houses stand in a row on that plot instead (default centre x=0, z=-72) and a "Game quarter" label is shown.
   Height grows with the house's Codex cash (a simulation score, not money). Lab levels stack small blocks beside the house, a Space-Kinetic Mesh adds a thin spire, certified items
   are small cubes in front, a bar shows trust, a lab fault adds a red-orange block, and the crown is a bright pale tower. A declared war draws a blinking violet beam
   between the two houses; a war that just ended stays visible for 12 ticks. Labels are this file's own violet DOM chips reading "House name . K score . simulation";
   chips that would land on top of each other are stacked upward so each stays readable.
   Violet and the word "simulation" mark everything here. Gold is not used: gold means "files exist" in the city's evidence legend.
   Works with any CityAPI 1.1. The chips were seen rendering in Chrome (owner screenshot, 2026-12-07); the house blocks at the district anchors have not been seen yet.
   Pure helpers are exported for tests (node --test "tools/world_game/*.test.js"). */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else{root.WorldGame3D=api;api.boot(root);}})(typeof self!=="undefined"?self:this,function(){
"use strict";
var DEFAULT_PLOT={x:0,z:-72,sp:12},W_=6,D_=6,HOUSE_SP=11,EDGE=10,CHIP_H=13,
 VIO=[.42,.3,.62],CAP=[.3,.2,.5],BEACON=[.65,.45,1],PAD=[.74,.62,.46],LABC=[.5,.38,.72],FAULT=[.85,.35,.3],BEAM=[.78,.6,1],CROWN=[.85,.78,1],BAR=[.6,.5,.85],RECENT=12,
 DIST={warlab:{c:[0,-34],cols:4,sp:10.5,count:10},commercial:{c:[40,-2],cols:3,sp:13.5,count:6},research:{c:[27,34],cols:3,sp:11,count:5},
  infra:{c:[-17,33],cols:2,sp:11,count:2},web:{c:[-38,-3],cols:3,sp:10,count:6},proto:{c:[-50,-36],cols:3,sp:10,count:8}},
 HOUSE_DISTRICT=["commercial","commercial","web","web","commercial","research","proto"];
function enabled(search){return /[?&]game=on\b/.test(String(search||""));}
function plotFrom(search){var p={x:DEFAULT_PLOT.x,z:DEFAULT_PLOT.z,sp:DEFAULT_PLOT.sp},m=/[?&]gameplot=(-?\d{1,3}),(-?\d{1,3})(?:&|$)/.exec(String(search||""));
 if(m){var x=parseInt(m[1],10),z=parseInt(m[2],10);if(Math.abs(x)<=120&&Math.abs(z)<=120){p.x=x;p.z=z;p.custom=true;}}return p;}
function slot(i,n,plot){var p=plot||DEFAULT_PLOT;return {x:p.x+(i-(n-1)/2)*p.sp,z:p.z};}
function half(k){var d=DIST[k],rows=Math.ceil(d.count/d.cols);return [Math.max(d.cols*d.sp/2+2,9),Math.max(rows*d.sp/2+2,9)];}
function reach(u,hx,hz){var a=Math.abs(u[0]),b=Math.abs(u[1]),t=1e9;if(a>1e-6)t=Math.min(t,hx/a);if(b>1e-6)t=Math.min(t,hz/b);return t;}
function mode(n,plot){return n===HOUSE_DISTRICT.length&&!(plot&&plot.custom)?"district":"row";}
function layout(n,plot){var out=[],g={},order=[],i,k;
 if(mode(n,plot)==="row"){for(i=0;i<n;i++)out.push(slot(i,n,plot));return out;}
 for(i=0;i<n;i++){k=HOUSE_DISTRICT[i];if(!g[k]){g[k]=[];order.push(k);}g[k].push(i);}
 order.forEach(function(key){var d=DIST[key],hh=half(key),len=Math.hypot(d.c[0],d.c[1]),u=[d.c[0]/len,d.c[1]/len],v=[-u[1],u[0]],t=reach(u,hh[0],hh[1])+EDGE,m=g[key].length;
  g[key].forEach(function(idx,j){var off=(j-(m-1)/2)*HOUSE_SP;out[idx]={x:d.c[0]+u[0]*t+v[0]*off,z:d.c[1]+u[1]*t+v[1]*off,district:key};});});
 return out;}
function height(h){var t=Math.max(0,Number(h.treasury)||0);return 4+Math.min(14,Math.sqrt(t)*.6);}
function certifiedCount(s,hid){var n=0,i,it;for(i=0;i<(s.items||[]).length;i++){it=s.items[i];if(it.house===hid&&it.status==="certified"&&it.dur>0)n++;}return n;}
function houseIndex(s,id){var i;for(i=0;i<s.houses.length;i++)if(s.houses[i].id===id)return i;return -1;}
function labelText(s,h){return (s.king&&s.king.house===h.id?"\u2605 ":"")+h.name+" \u00b7 K "+h.K+" \u00b7 simulation";}
function beam(c,A,B,y,col){c.lineSeg(c.DL,[A.x,y,A.z],[B.x,y,B.z],col);c.lineSeg(c.DL,[A.x,y+.5,A.z],[B.x,y+.5,B.z],col);}
function draw(c,s,plot){var D=c.D,n=s.houses.length,pos=layout(n,plot),i,h,xz,H,seed,k,cnt,box=c.box,blink,pw,a,b,w;
 for(i=0;i<n;i++){h=s.houses[i];xz=pos[i];H=height(h);seed=(i+1)*131%997;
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
 pw=s.pending;if(pw&&blink){a=houseIndex(s,pw.att);b=houseIndex(s,pw.def);if(a>=0&&b>=0)beam(c,pos[a],pos[b],height(s.houses[a])+3,BEAM);}
 if(s.wars&&s.wars.length){w=s.wars[s.wars.length-1];if(s.tick-w.tick<=RECENT){a=houseIndex(s,w.att);b=houseIndex(s,w.def);if(a>=0&&b>=0)beam(c,pos[a],pos[b],height(s.houses[a])+1.5,CAP);}}
}
function labelCss(){return "position:absolute;left:0;top:0;white-space:nowrap;background:rgba(80,45,140,.85);border:1px solid rgba(200,170,255,.6);border-radius:9px;padding:0 6px;font:10px system-ui,sans-serif;color:#fff;pointer-events:none;will-change:transform";}
function makeLayer(doc,stage){var l=doc.createElement("div");l.className="game3d-chips";l.style.cssText="position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none;z-index:6";stage.appendChild(l);return l;}
function place(e,p){if(p){e.style.display="block";e.style.transform="translate("+p[0].toFixed(1)+"px,"+p[1].toFixed(1)+"px) translate(-50%,-100%)";}else e.style.display="none";}
function chipWidth(txt){return String(txt).length*5.6+16;}
function declutter(items){var placed=[],i,j,it,q,y;
 items.sort(function(a,b){return b.p[1]-a.p[1];});
 for(i=0;i<items.length;i++){it=items[i];y=it.p[1];
  for(j=0;j<placed.length;j++){q=placed[j];if(Math.abs(it.p[0]-q.x)<(it.w+q.w)/2&&Math.abs(y-q.y)<CHIP_H){y=q.y-CHIP_H;j=-1;}}
  placed.push({x:it.p[0],w:it.w,y:y});it.y=y;}
 return items;}
function chip(doc,layer,shown,id){var e=shown[id];if(!e){e=doc.createElement("div");e.style.cssText=labelCss();layer.appendChild(e);shown[id]=e;}return e;}
function syncLabels(doc,layer,s,pos,shown,proj,plotChip){var n=s.houses.length,keep={},items=[],i,h,id,e,p,txt;
 for(i=0;i<n;i++){h=s.houses[i];id="game3d-"+h.id;keep[id]=1;e=chip(doc,layer,shown,id);txt=labelText(s,h);if(e.textContent!==txt)e.textContent=txt;
  p=proj?proj(pos[i].x,height(h)+5,pos[i].z):null;if(p)items.push({e:e,p:p,w:chipWidth(txt)});else place(e,null);}
 if(plotChip){keep["game3d-plot"]=1;e=chip(doc,layer,shown,"game3d-plot");txt="Game quarter \u00b7 simulation";if(e.textContent!==txt)e.textContent=txt;
  p=proj?proj(plotChip.x,2.5,plotChip.z+10):null;if(p)items.push({e:e,p:p,w:chipWidth(txt)});else place(e,null);}
 declutter(items).forEach(function(it){place(it.e,[it.p[0],it.y]);});
 Object.keys(shown).forEach(function(k){if(!keep[k]){if(shown[k].parentNode)shown[k].parentNode.removeChild(shown[k]);delete shown[k];}});
 return shown;}
function boot(root){var search=(root.location&&root.location.search)||"";
 if(!enabled(search)){root.__game3d={active:function(){return false;},reason:"needs ?game=on"};return;}
 var API=root.CityAPI,doc=root.document,plot=plotFrom(search),shown={},layer=null;
 if(!API||typeof API.onFrame!=="function"||!doc){try{console.warn("game 3d: skipped (needs CityAPI)");}catch(e){}
  root.__game3d={active:function(){return false;},reason:"missing CityAPI"};return;}
 var stage=doc.getElementById&&doc.getElementById("stage");
 if(stage)layer=makeLayer(doc,stage);
 function gameState(){return root.__game&&typeof root.__game.state==="function"?root.__game.state():null;}
 root.__game3d={active:function(){return true;},plot:function(){return plot;},
  layout:function(){var g=gameState();return g&&Array.isArray(g.houses)?layout(g.houses.length,plot):[];},
  flyTo:function(id){var g=gameState(),i,pos;if(!g)return false;i=houseIndex(g,id);if(i<0||typeof API.flyTo!=="function")return false;
   pos=layout(g.houses.length,plot)[i];API.flyTo({id:"game3d-"+id,x:pos.x,z:pos.z,w:W_,d3:D_,top:height(g.houses[i])+6,name:g.houses[i].name});return true;}};
 API.onFrame("game3d",function(c){var g=gameState(),pos;if(!g||!Array.isArray(g.houses)||!g.houses.length)return;draw(c,g,plot);
  if(layer){pos=layout(g.houses.length,plot);shown=syncLabels(doc,layer,g,pos,shown,typeof c.proj==="function"?c.proj:null,mode(g.houses.length,plot)==="row"?{x:plot.x,z:plot.z}:null);}});}
return {DEFAULT_PLOT:DEFAULT_PLOT,DIST:DIST,HOUSE_DISTRICT:HOUSE_DISTRICT,enabled:enabled,plotFrom:plotFrom,slot:slot,half:half,mode:mode,layout:layout,height:height,labelText:labelText,draw:draw,
 chipWidth:chipWidth,declutter:declutter,syncLabels:syncLabels,makeLayer:makeLayer,labelCss:labelCss,boot:boot};
});
