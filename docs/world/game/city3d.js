/* world/game/city3d.js: draws the game kernel's seven houses in the classic 3D city (v1), through window.CityAPI (city-api.js). The frame hook that CityAPI needs
   in the classic city is installed by v1api.js; this file only registers a frame hook and draws.
   It is loaded by panel.js and only does something when the address has ?game=on. It reads the game state from window.__game.state() every frame and never changes it.
   Layout: with the seven kernel houses, each house stands just outside one classic district, on the side that faces away from the central ziggurat. The mapping is a proposal
   (HOUSE_DISTRICT below, by house order) and the district table (DIST) mirrors the layout table in city.js and graph-data.js; a test checks that they still match.
   With any other number of houses, or with ?gameplot=X,Z in the address, the houses stand in a row on that plot instead (default centre x=0, z=-72) and a "Game quarter" label is shown.
   Height grows with the house's Codex cash (a simulation score, not money). Lab levels stack small blocks beside the house, a Space-Kinetic Mesh adds a thin spire, certified items
   are small cubes in front, a bar shows trust, a lab fault adds a red-orange block, and the crown is a bright pale tower. A declared war draws a blinking violet beam
   between the two houses; a war that just ended stays visible for 12 ticks. Labels are this file's own violet DOM chips reading "House name \u00b7 K score \u00b7 simulation";
   chips that would land on top of each other are stacked upward so each stays readable.
   This change adds: (1) a Game quarter of four violet, chipped buildings on the open ground between the warlab district and the Lots quarter (x=0, z=-59), drawn only in district
   mode: a Council hall that grows with the season count, a Marketplace with one stall per market ask (red-orange while trade is frozen), a Workshop Yard with one cube per item
   in design or test, and a War memorial with one pillar per war fought. (2) Click-select: clicking near a house in the 3D view picks the nearest projected house within 26 px,
   flies the camera there, draws a crown-colored pad under it and calls window.__game.select when the panel is present; the panel's house rows select the same way through
   window.__game3d.select. pick(), quarter(), quarterCounts() and quarterChips() are pure and exported for tests.
   A2 spreads the game across the whole city: the four quarter buildings now stand at SITES (Council hall on open ground south of the ring road, Marketplace in the gap between
   the commercial and research districts, Workshop Yard and the War memorial flanking the Game gate), and the old quarter pad at QP shrinks to a small Game gate the quarter
   road ends at. The frame hook also draws the roads from world/game/roads.js (window.WorldRoads; this file loads it when missing): belt, link and stub roads are dark with a
   violet edge line, spur and quarter roads are violet, and every district gate gets a violet post. All of it is still simulation geometry marked violet; no canon building moves.
   The boot also loads world/game/roadjoin.js (joins these roads into the city's walking graph) and world/game/proposals.js (renovation proposals) when they are missing; city-link.js and the steward panel use them.
   With &agents=on the boot also loads world/game/rivalry.js, actions.js and agents-wire.js, in that order and with async off so each one finds the one before it: simulation agents then take one action per season, and rivalries are drawn as red-orange lines (agents-wire.js).
 Violet and the word "simulation" mark everything here. Gold is not used: gold means "files exist" in the city's evidence legend.
   Works with any CityAPI 1.1. The chips were seen rendering in Chrome (owner screenshot, 2026-12-07); the house blocks at the district anchors have not been seen yet.
   Pure helpers are exported for tests (node --test "tools/world_game/*.test.js"). */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else{root.WorldGame3D=api;api.boot(root);}})(typeof self!=="undefined"?self:this,function(){
"use strict";
var DEFAULT_PLOT={x:0,z:-72,sp:12},W_=6,D_=6,HOUSE_SP=11,EDGE=10,CHIP_H=13,
 VIO=[.42,.3,.62],CAP=[.3,.2,.5],BEACON=[.65,.45,1],PAD=[.74,.62,.46],LABC=[.5,.38,.72],FAULT=[.85,.35,.3],BEAM=[.78,.6,1],CROWN=[.85,.78,1],BAR=[.6,.5,.85],RECENT=12,
 QP={x:0,z:-59},
 SITES={council:{x:-4,z:20,hw:2.7,hd:2.2},market:{x:54,z:17,hw:4.75,hd:2},yard:{x:16,z:-59.5,hw:3.75,hd:2.5},war:{x:-12,z:-59,hw:2.25,hd:2.25}},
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
function quarterCounts(s){var m=s.market,st=s.stats||{},it=s.items||[],fr=s.freeze||{};
 return {asks:Math.min(6,Array.isArray(m)?m.length:0),
  wip:Math.min(6,it.filter(function(x){return x.status==="draft"||x.status==="tested";}).length),
  wars:Math.min(5,Number(st.wars)||0),
  season:Math.max(0,Math.min(12,Number(s.season)||0)),
  frozen:!!fr.trade};}
function quarter(c,s){var D=c.D,box=c.box,q=quarterCounts(s),k;
 box(D,QP.x,0,QP.z,7,.12,4,PAD,[1,0,0,0]);
 box(D,QP.x-3.2,.12,QP.z,.5,1.6,.5,VIO,[2,0,0,0]);box(D,QP.x+3.2,.12,QP.z,.5,1.6,.5,VIO,[2,1,0,0]);box(D,QP.x,1.72,QP.z,7,.2,.7,CAP,[2,0,0,0]);
 box(D,SITES.council.x,0,SITES.council.z,5.4,.14,4.4,PAD,[1,0,0,0]);
 box(D,SITES.council.x,.14,SITES.council.z,4,3+q.season*.22,3.2,VIO,[3,0,0,0]);
 box(D,SITES.council.x,3.14+q.season*.22,SITES.council.z,4.4,.3,3.6,CAP,[1,0,0,0]);
 box(D,SITES.market.x,0,SITES.market.z,9.5,.12,4,PAD,[1,1,0,0]);
 for(k=0;k<q.asks;k++)box(D,SITES.market.x-2.6+k*1.05,.12,SITES.market.z-1,1,1,1,q.frozen?FAULT:LABC,[1,k,0,0]);
 box(D,SITES.yard.x,0,SITES.yard.z,7.5,.12,5,PAD,[1,2,0,0]);
 for(k=0;k<q.wip;k++)box(D,SITES.yard.x-2.6+(k%3)*1.05,.12,SITES.yard.z-1.5+Math.floor(k/3)*1.25,.9,.9,.9,LABC,[1,k,0,0]);
 box(D,SITES.war.x,0,SITES.war.z,4.5,.12,4.5,PAD,[1,3,0,0]);
 for(k=0;k<q.wars;k++)box(D,SITES.war.x+(k%2)*1.1-.55,.12,SITES.war.z-1.4+Math.floor(k/2)*1.1,.5,1.2+k*.35,.5,CAP,[1,k,0,0]);}
function quarterChips(s){var q=quarterCounts(s);
 return [{id:"game3d-b-council",t:"Council hall \u00b7 season "+q.season+" \u00b7 simulation",x:SITES.council.x,y:6,z:SITES.council.z},
  {id:"game3d-b-market",t:"Marketplace \u00b7 "+q.asks+" asks"+(q.frozen?" \u00b7 trade frozen":"")+" \u00b7 simulation",x:SITES.market.x,y:3,z:SITES.market.z},
  {id:"game3d-b-yard",t:"Workshop Yard \u00b7 "+q.wip+" in test \u00b7 simulation",x:SITES.yard.x,y:3,z:SITES.yard.z},
  {id:"game3d-b-war",t:"War memorial \u00b7 "+q.wars+" wars \u00b7 simulation",x:SITES.war.x,y:4,z:SITES.war.z}]}
function roadSlab(c,s,RH){var ax=s.a[0],az=s.a[1],bx=s.b[0],bz=s.b[1],dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz),nx,nz,y=.05;
 if(l<1e-6)return;nx=-dz/l*RH;nz=dx/l*RH;
 if(s.game){if(typeof c.quad==="function")c.quad(c.D,[ax+nx,y,az+nz],[bx+nx,y,bz+nz],[bx-nx,y,bz-nz],[ax-nx,y,az-nz],[0,1,0],VIO,[5,1,0,0]);
  if(typeof c.lineSeg==="function"){c.lineSeg(c.DL,[ax+nx,y+.05,az+nz],[bx+nx,y+.05,bz+nz],[.8,.7,1]);c.lineSeg(c.DL,[ax-nx,y+.05,az-nz],[bx-nx,y+.05,bz-nz],[.8,.7,1]);}}
 else{if(typeof c.quad==="function")c.quad(c.D,[ax+nx,y,az+nz],[bx+nx,y,bz+nz],[bx-nx,y,bz-nz],[ax-nx,y,az-nz],[0,1,0],[.16,.16,.18],[5,0,0,0]);
  if(typeof c.lineSeg==="function"){c.lineSeg(c.DL,[ax+nx,y+.05,az+nz],[bx+nx,y+.05,bz+nz],[.6,.4,.9]);c.lineSeg(c.DL,[ax-nx,y+.05,az-nz],[bx-nx,y+.05,bz-nz],[.6,.4,.9]);}}}
function drawRoads(c,net,RH){var i,segs=net.segments,gates=net.gates,keys,k,g;
 for(i=0;i<segs.length;i++)roadSlab(c,segs[i],RH);
 keys=Object.keys(gates);for(k=0;k<keys.length;k++){g=gates[keys[k]];
  c.box(c.D,g[0],0,g[1],.5,1.3,.5,VIO,[1,k,0,0]);c.box(c.D,g[0],1.3,g[1],.7,.22,.7,BEACON,[2,0,0,0]);}}
function pick(hot,x,y,r){var i,h,dx,dy,d,best=null,bd=(r||26)*(r||26);
 for(i=0;i<(hot||[]).length;i++){h=hot[i];if(h.sx===null||h.sx===undefined||h.sy===null||h.sy===undefined)continue;
  dx=h.sx-x;dy=h.sy-y;d=dx*dx+dy*dy;if(d<=bd){bd=d;best=h.id;}}
 return best;}
function draw(c,s,plot,sel){var D=c.D,n=s.houses.length,pos=layout(n,plot),i,h,xz,H,seed,k,cnt,box=c.box,blink,pw,a,b,w;
 for(i=0;i<n;i++){h=s.houses[i];xz=pos[i];H=height(h);seed=(i+1)*131%997;
  box(D,xz.x,0,xz.z,W_+2,.16,D_+2,PAD,[1,0,0,0]);
  if(sel&&h.id===sel)box(D,xz.x,.14,xz.z,W_+2.7,.07,D_+2.7,CROWN,[1,0,0,0]);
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
 if(mode(n,plot)==="district")quarter(c,s);}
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
function syncLabels(doc,layer,s,pos,shown,proj,plotChip,extra){var n=s.houses.length,keep={},items=[],i,h,id,e,p,txt;
 for(i=0;i<n;i++){h=s.houses[i];id="game3d-"+h.id;keep[id]=1;e=chip(doc,layer,shown,id);txt=labelText(s,h);if(e.textContent!==txt)e.textContent=txt;
  p=proj?proj(pos[i].x,height(h)+5,pos[i].z):null;if(p)items.push({e:e,p:p,w:chipWidth(txt)});else place(e,null);}
 (extra||[]).forEach(function(b){keep[b.id]=1;e=chip(doc,layer,shown,b.id);if(e.textContent!==b.t)e.textContent=b.t;
  p=proj?proj(b.x,b.y,b.z):null;if(p)items.push({e:e,p:p,w:chipWidth(b.t)});else place(e,null);});
 if(plotChip){keep["game3d-plot"]=1;e=chip(doc,layer,shown,"game3d-plot");txt="Game quarter \u00b7 simulation";if(e.textContent!==txt)e.textContent=txt;
  p=proj?proj(plotChip.x,2.5,plotChip.z+10):null;if(p)items.push({e:e,p:p,w:chipWidth(txt)});else place(e,null);}
 declutter(items).forEach(function(it){place(it.e,[it.p[0],it.y]);});
 Object.keys(shown).forEach(function(k){if(!keep[k]){if(shown[k].parentNode)shown[k].parentNode.removeChild(shown[k]);delete shown[k];}});
 return shown;}
function boot(root){var search=(root.location&&root.location.search)||"";
 if(!enabled(search)){root.__game3d={active:function(){return false;},reason:"needs ?game=on"};return;}
 var API=root.CityAPI,doc=root.document,plot=plotFrom(search),shown={},layer=null,hot=[],selId=null,net=null,netN=0;
 if(!API||typeof API.onFrame!=="function"||!doc){try{console.warn("game 3d: skipped (needs CityAPI)");}catch(e){}
  root.__game3d={active:function(){return false;},reason:"missing CityAPI"};return;}
 var stage=doc.getElementById&&doc.getElementById("stage");
 if(stage)layer=makeLayer(doc,stage);
 function gameState(){return root.__game&&typeof root.__game.state==="function"?root.__game.state():null;}
 function onPick(x,y){var id=pick(hot,x,y,26);if(id!==null&&root.__game3d&&typeof root.__game3d.select==="function")root.__game3d.select(id);}
 function bindCanvas(cv){var down=null;
  if(!cv||typeof cv.addEventListener!=="function")return;
  cv.addEventListener("pointerdown",function(e){down={x:e.clientX,y:e.clientY};});
  cv.addEventListener("pointerup",function(e){var dx,dy,r;
   if(!down)return;dx=e.clientX-down.x;dy=e.clientY-down.y;down=null;
   if(dx*dx+dy*dy>36)return;
   r=typeof cv.getBoundingClientRect==="function"?cv.getBoundingClientRect():{left:0,top:0};
   onPick(e.clientX-r.left,e.clientY-r.top);});}
 root.__game3d={active:function(){return true;},plot:function(){return plot;},
  layout:function(){var g=gameState();return g&&Array.isArray(g.houses)?layout(g.houses.length,plot):[];},
  flyTo:function(id){var g=gameState(),i,pos;if(!g)return false;i=houseIndex(g,id);if(i<0||typeof API.flyTo!=="function")return false;
   pos=layout(g.houses.length,plot)[i];API.flyTo({id:"game3d-"+id,x:pos.x,z:pos.z,w:W_,d3:D_,top:height(g.houses[i])+6,name:g.houses[i].name});return true;},
  select:function(id){var g=gameState();
   if(!g||houseIndex(g,id)<0)return false;
   selId=id;
   if(root.__game&&typeof root.__game.select==="function")root.__game.select(id);
   return root.__game3d.flyTo(id);}};
 bindCanvas(doc.getElementById&&doc.getElementById("city"));
 if(!root.WorldRoads&&doc.body&&typeof doc.createElement==="function"){var rs=doc.createElement("script");rs.src="world/game/roads.js";doc.body.appendChild(rs);}
 if(doc.body&&typeof doc.createElement==="function"){[["WorldRoadJoin","world/game/roadjoin.js"],["WorldGameProposals","world/game/proposals.js"]].concat(/[?&]agents=on\b/.test(search)?[["WorldGameRivalry","world/game/rivalry.js"],["WorldGameActions","world/game/actions.js"],["WorldGameAgents","world/game/agents-wire.js"]]:[]).forEach(function(q){if(root[q[0]])return;var e=doc.createElement("script");e.async=false;e.src=q[1];doc.body.appendChild(e);});}
 API.onFrame("game3d",function(c){var g=gameState(),pos,i,p;
  if(!g||!Array.isArray(g.houses)||!g.houses.length)return;
  draw(c,g,plot,selId);
  if(root.WorldRoads&&mode(g.houses.length,plot)==="district"){
   if(!net||netN!==g.houses.length){net=root.WorldRoads.build({dist:DIST,half:half,houses:layout(g.houses.length,plot)});netN=g.houses.length;}
   if(net&&!net.error)drawRoads(c,net,root.WorldRoads.ROAD_HALF||1.5);}
  if(layer){pos=layout(g.houses.length,plot);hot.length=0;
   if(typeof c.proj==="function")for(i=0;i<pos.length;i++){p=c.proj(pos[i].x,height(g.houses[i])*.5,pos[i].z);if(p&&p.length>1)hot.push({id:g.houses[i].id,sx:p[0],sy:p[1]});}
   shown=syncLabels(doc,layer,g,pos,shown,typeof c.proj==="function"?c.proj:null,mode(g.houses.length,plot)==="row"?{x:plot.x,z:plot.z}:null,mode(g.houses.length,plot)==="district"?quarterChips(g):null);}});}
return {DEFAULT_PLOT:DEFAULT_PLOT,DIST:DIST,HOUSE_DISTRICT:HOUSE_DISTRICT,enabled:enabled,plotFrom:plotFrom,slot:slot,half:half,mode:mode,layout:layout,height:height,labelText:labelText,draw:draw,
 quarter:quarter,quarterCounts:quarterCounts,quarterChips:quarterChips,pick:pick,SITES:SITES,drawRoads:drawRoads,roadSlab:roadSlab,
 chipWidth:chipWidth,declutter:declutter,syncLabels:syncLabels,makeLayer:makeLayer,labelCss:labelCss,boot:boot};
});
