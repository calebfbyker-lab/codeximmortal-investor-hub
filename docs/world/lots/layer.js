/* world/lots/layer.js: runs the Lots life sim inside the 3D city through the CityAPI, draws its world, and gives the player a panel.
   Nothing happens unless the address has ?game=on and window.CityAPI exists (world/cityapi.js installs it under ?world=on).
   WORLD: the Lots quarter stands on open ground north of the warlab district (center x=0, z=-92, override with ?lotsplot=X,Z, each within 150), 1.2 world units per tile.
   It has a lawn, a road with sidewalks, ground slabs and a low front wall with a sign for the cafe, gym, library and the three workplaces, a park, and seven homes (floor and two walls
   in the household color). Every object is a small model: beds with pillows, couches, TVs and monitors that glow while in use, fridges, glass showers, bookshelves with books,
   easels, treadmills, tables, benches, market stalls with awnings, plants, trees and the fountain. Figures have legs, arms, torso, head and hair, swing while walking and lie down to sleep.
   PLAY: click a figure in the 3D view to select it (click, not drag); Space pauses, 1 to 4 set the speed; the violet panel has the clock, speed, crown, a button per sim, need bars, mood,
   wishes, actions, social actions, a free-will switch, buy buttons, Follow, Fly to sim, Fly to quarter, recent events and a diagnostics line (frames, fps, vertices, hook errors).
   Everything is a simulation: labels say so and Codex cash is a game score, not money. Node-testable: create(opts) takes a fake api, draw(c) a fake ctx, createHud takes a fake document.
   No network, eval, storage or innerHTML. */
(function(root,factory){
 var cjs=(typeof module==="object"&&module.exports);
 var api=factory(cjs?require("./sim.js"):root.LotsSim);
 if(cjs)module.exports=api;else root.LotsLayer=api;
})(typeof self!=="undefined"?self:this,function(Sim){
"use strict";
if(!Sim||typeof Sim.newGame!=="function")return {create:function(){return null;},install:function(){return null;},createHud:function(){return null;}};
var M0=[1,0,0,0],MG=[2,0,0,0],MF=9,MGL=0,VIO=[.6,.45,1],WALLC=[.88,.86,.82],TRUNK=[.4,.28,.16],WALLH=2.4;
var WOOD=[.52,.36,.2],DARK=[.16,.17,.22],WHITE=[.93,.94,.95],GLOW=[.35,.65,1];
var SPEEDS=[["Pause",0],["1x",1],["4x",4],["12x",12],["40x",40]],KEYSPEED={"1":1,"2":4,"3":12,"4":40};
var ACTS=["eat","sleep","nap","shower","toilet","tv","game","logic","paint","workout","read","relax","cafe","work"];
var BUY=["bed","fridge","tv","shower","toilet","computer","easel","treadmill","bookshelf","couch","plant"];
var CSS={panel:"position:absolute;left:10px;top:10px;z-index:8;width:290px;max-height:calc(100% - 52px);overflow:auto;background:rgba(255,255,255,.96);border:1px solid #5b3fa0;border-radius:8px;font:12px system-ui,sans-serif;color:#1b2437;box-shadow:0 1px 6px rgba(0,0,0,.25)",
 head:"display:block;width:100%;text-align:left;background:#5b3fa0;color:#fff;border:0;padding:6px 8px;font:600 12px system-ui,sans-serif;cursor:pointer",
 btn:"font:11px system-ui,sans-serif;padding:2px 6px;margin:1px;border:1px solid #b9a6e6;border-radius:6px;background:#fff;color:#1b2437;cursor:pointer",
 sim:"display:block;width:100%;text-align:left;font:11px system-ui,sans-serif;padding:2px 6px;margin:1px 0;border:1px solid #d9d0f0;border-radius:6px;color:#1b2437;cursor:pointer",
 small:"font-size:11px;color:#5c6a82;margin:2px 0",title:"font-weight:700;font-size:13px;margin:6px 0 2px",row:"display:flex;flex-wrap:wrap;gap:0;margin:2px 0",
 barRow:"display:flex;align-items:center;gap:6px;margin:1px 0;font-size:11px",barOut:"flex:1;height:8px;background:#e3e9f4;border-radius:4px;overflow:hidden",
 bar:"height:100%;width:0%;background:#5fb04a",feed:"font-size:11px;color:#1b2437;white-space:pre-line;margin:2px 0"};
function hex(h){var n=parseInt(String(h).replace("#",""),16);return [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];}
function mixc(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];}
/* LOTS-TRAVEL-LABEL */function travelText(s){var t=s.tr;if(!t)return "Travelling";return (t.hold>0?"Leaving for ":"Travelling to ")+(t.name||"the city")+(t.eta>=0?" \u00b7 "+Math.max(1,Math.ceil(t.eta))+" min":"");}
function actLabel(s){/* LOTS-TRAVEL-FREE */if(s.chat)return s.errand?"On a city errand":(s.chat.transit?travelText(s):"Chatting");if(!s.act)return "Idle";var a=Sim.ACT[s.act.id];return a?a.l:s.act.id;}
function mk(doc,tag,css,text){var e=doc.createElement(tag);if(css)e.style.cssText=css;if(text!==undefined)e.textContent=text;return e;}
function btn(doc,label,fn,css){var b=mk(doc,"button",css||CSS.btn,label);b.type="button";b.addEventListener("click",fn);return b;}
function clear(e){while(e.children&&e.children.length)e.removeChild(e.children[0]);}
function plotFrom(search){var m=/[?&]lotsplot=(-?\d{1,3}),(-?\d{1,3})(?:&|$)/.exec(String(search||"")),p=[0,-92];
 if(m){var x=parseInt(m[1],10),z=parseInt(m[2],10);if(Math.abs(x)<=150&&Math.abs(z)<=150)p=[x,z];}return p;}
function create(opts){
 opts=opts||{};
 var scale=opts.scale||1.2,center=opts.center||[0,-92],speed=opts.simMinutesPerSecond===undefined?4:opts.simMinutesPerSecond,api=opts.api||null;
 var ox=24-center[0]/scale,oz=21-center[1]/scale;
 var acc=0,rects=[],lastCrown=null,frames=0,sel="S0",L=null,pending=null,prevSpeed=4,follow=false,fps=0,lastTm=null,verts=0;
 var shown={},boxes=[],declutter=!!opts.declutter;
 var budget=opts.budgetMs>0?Number(opts.budgetMs):0,clock=opts.now||(budget>0&&typeof performance!=="undefined"&&performance.now?function(){return performance.now();}:null),slow=0,pSteps=0,pMs=0;
 function labelBox(px,py,t){var w=Math.min(260,t.length*6.2+16);return {x:px-w/2,y:py-10,w:w,h:20};}
 function hit(a,b){return a.x<b.x+b.w+4&&b.x<a.x+a.w+4&&a.y<b.y+b.h+2&&b.y<a.y+a.h+2;}
 Sim.newGame(opts.seed||7);
 /* LOTS-REGIONS-WIRING */
 var regs=null;function linear(tx,ty){return [(tx-ox)*scale,(ty-oz)*scale];}
 function toWorld(tx,ty){return regs&&regs.placed()?regs.toWorld(tx,ty):linear(tx,ty);}
 function posOf(s){return s.xw?[s.xw[0],s.xw[1]]:toWorld(s.px,s.py);}
 function applyStamps(){if(regs&&regs.placed())return;
  var g=Sim.grids(),W=Sim.W,H=Sim.H,blk=g.blk,flo=g.floorOf,tl=g.tile,i,x,y,r,k;
  for(i=0;i<rects.length;i++){r=rects[i];if(!r||typeof r.x!=="number"||typeof r.z!=="number")continue;
   var hw=(typeof r.w==="number"?r.w:5)/2,hd=(typeof r.d3==="number"?r.d3:(typeof r.w==="number"?r.w:5))/2;
   var x0=Math.floor((r.x-hw)/scale+ox),x1=Math.ceil((r.x+hw)/scale+ox),z0=Math.floor((r.z-hd)/scale+oz),z1=Math.ceil((r.z+hd)/scale+oz);
   for(y=Math.max(0,z0);y<=Math.min(H-1,z1);y++)for(x=Math.max(0,x0);x<=Math.min(W-1,x1);x++){k=y*W+x;if(flo[k]>=0)continue;if(tl[k]===1)continue;blk[k]=1;}}}
 function stamp(list){rects=rects.concat(list||[]);applyStamps();return rects.length;}
 function newGame(seed){Sim.newGame(seed||7);applyStamps();}
 function tick(dt){if(typeof dt!=="number"||!(dt>0)||!isFinite(dt)||!(speed>0))return;acc+=dt*speed;var steps=0,t0=clock?clock():0,cut=false;
  while(acc>=.25&&steps<40){Sim.update(.25);acc-=.25;steps++;if(budget>0&&clock&&acc>=.25&&clock()-t0>budget){cut=true;break;}}if(steps>=40)acc=0;else if(cut){acc=Math.min(acc,2);slow++;}pSteps=steps;pMs=clock?clock()-t0:0;}
 function setSpeed(n){n=Number(n);speed=isFinite(n)?Math.max(0,Math.min(60,n)):speed;return speed;}
 function find(id){var S=Sim.state(),i;for(i=0;i<S.sims.length;i++)if(S.sims[i].id===id)return S.sims[i];return null;}
 function select(id){if(find(id))sel=id;return sel;}
 function house(i){var P=Sim.HPOS[i],w=toWorld(P[0]+3.5,P[1]+3);return {x:w[0],z:w[1]};}
 function refreshLabels(c){
  if(!api||typeof api.addLabel!=="function")return;
  var S=Sim.state(),i,cand=[];
  for(i=0;i<S.sims.length;i++){var s=S.sims[i],w=posOf(s);
   cand.push({id:"lots-"+s.id,t:Sim.nm(s)+" \u00b7 "+actLabel(s)+" \u00b7 simulation",x:w[0],y:scale*2.2,z:w[1],
    p:s.id===sel?100:(s.path&&s.path.length?45:s.act?35:20)});}
  Sim.ZONES.forEach(function(z,zi){var w=toWorld(z.x+z.w/2,z.y+z.h/2);
   cand.push({id:"lots-zone-"+zi,t:z.n+" \u00b7 simulation",x:w[0],y:scale*3.2,z:w[1],p:60});});
  if(S.crown.house!==null){var h=house(S.crown.house);
   cand.push({id:"lots-crown",t:"Crown \u00b7 "+S.houses[S.crown.house].n+" \u00b7 simulation",x:h.x,y:scale*7,z:h.z,p:90});}
  if(!declutter||!c||typeof c.proj!=="function"){cand.forEach(function(k){api.addLabel(k.id,k.t,k.x,k.y,k.z);});return;}
  cand.forEach(function(k){var p=c.proj(k.x,k.y,k.z);k.sx=p?p[0]:null;k.sy=p?p[1]:null;if(shown[k.id])k.p+=5;});
  cand.sort(function(a,b){return b.p-a.p||(a.id<b.id?-1:1);});
  var acc2=[],keep={};
  cand.forEach(function(k){
   if(k.sx===null||k.sx<-40||k.sy<-30||(c.W&&k.sx>c.W+40)||acc2.length>=18)return;
   var b=labelBox(k.sx,k.sy,k.t),ok=true,j;
   for(j=0;j<acc2.length;j++)if(hit(b,acc2[j])){ok=false;break;}
   if(!ok)return;
   b.id=k.id;b.text=k.t;acc2.push(b);keep[k.id]=1;api.addLabel(k.id,k.t,k.x,k.y,k.z);});
  cand.forEach(function(k){if(!keep[k.id]&&shown[k.id]&&typeof api.removeLabel==="function")api.removeLabel(k.id);});
  shown=keep;boxes=acc2;}
 function rect(c,tx,ty,tw,th,y,h,col,m){var w=toWorld(tx+tw/2,ty+th/2);c.box(c.D,w[0],y,w[1],tw*scale,h,th*scale,col,m||M0);}
 function ground(c){var D=c.D,m=toWorld(24,21),r=toWorld(24,20),a=toWorld(24,18.5),b=toWorld(24,21.5),S=scale;
  c.box(D,m[0],0,m[1],(Sim.W+8)*S,.05,(Sim.H+8)*S,[.47,.62,.36],[MF,3,0,0]);
  c.box(D,r[0],.05,r[1],Sim.W*S,.04,2*S,[.2,.2,.23],M0);
  c.box(D,a[0],.05,a[1],Sim.W*S,.05,S,[.78,.77,.72],M0);c.box(D,b[0],.05,b[1],Sim.W*S,.05,S,[.78,.77,.72],M0);}
 function pads(c){var D=c.D;regs.regions.forEach(function(g){var p=regs.origin(g.id),home=g.kind==="home";if(!p)return;c.box(D,p.x+g.tw*scale/2,0,p.z+g.th*scale/2,g.tw*scale,.05,g.th*scale,home?[.47,.62,.36]:[.78,.77,.72],home?[MF,3,0,0]:M0);});}
 function venue(c,z){var south=z.y>=20,zc=hex(z.c),w=toWorld(z.x+z.w/2,south?z.y+z.h:z.y),t=.3*scale;
  c.box(c.D,w[0],.1,w[1],z.w*scale,1.1,t,mixc(zc,[1,1,1],.35),M0);c.box(c.D,w[0],1.2,w[1],z.w*scale*.6,.45,t*1.4,mixc(zc,[0,0,0],.4),M0);}
 function drawObj(c,o,P){
  var D=c.D,d=Sim.OBJ[o.type]||{col:"#888888",h:20},col=hex(d.col),w=toWorld(o.x+.5,o.y+.5),x=w[0],z=w[1],s=scale,t=o.type,used=!!o.user,sd=o.x*7+o.y;
  function B(dx,y,dz,bw,bh,bd,cl,m){c.box(D,x+dx,y,z+dz,bw,bh,bd,cl,m||M0);}
  function screen(dx,y,dz,bw,bh,bd){B(dx,y,dz,bw,bh,bd,used?GLOW:DARK,used?MG:M0);}
  if(t==="bed"){B(0,.1,0,s*.85,.3,s*.95,WOOD);B(0,.4,0,s*.8,.2,s*.9,col);B(0,.6,-s*.32,s*.6,.14,s*.22,WHITE);}
  else if(t==="couch"){var cd=mixc(col,[0,0,0],.2);B(0,.1,0,s*.9,.4,s*.75,col);B(0,.5,-s*.3,s*.9,.5,s*.2,col);B(-s*.42,.5,0,s*.1,.25,s*.7,cd);B(s*.42,.5,0,s*.1,.25,s*.7,cd);}
  else if(t==="tv"){B(0,.1,0,s*.7,.45,s*.4,WOOD);screen(0,.55,0,s*.68,.5,.08);}
  else if(t==="computer"){B(0,.1,0,s*.9,.55,s*.6,WOOD);screen(0,.65,-s*.1,s*.5,.4,.06);B(0,.65,s*.12,s*.4,.04,.14,DARK);}
  else if(t==="fridge"){B(0,.1,0,s*.75,1.9,s*.7,WHITE);B(s*.3,.9,s*.37,.05,.5,.05,DARK);}
  else if(t==="shower"){B(0,.1,0,s*.85,.12,s*.85,WHITE);B(0,.22,0,s*.8,1.9,s*.8,[.7,.85,.95],[MGL,5,.7,0]);}
  else if(t==="toilet"){B(0,.1,s*.1,s*.5,.35,s*.5,WHITE);B(0,.1,-s*.25,s*.5,.6,.2,WHITE);}
  else if(t==="easel"||t==="studioeasel"){B(-s*.25,.1,0,.08,1.4,.08,WOOD);B(s*.25,.1,0,.08,1.4,.08,WOOD);B(0,.7,s*.05,s*.55,.8,.06,[.95,.95,.9]);B(0,.9,s*.09,s*.3,.3,.02,col);}
  else if(t==="treadmill"){B(0,.1,0,s*.55,.2,s*.95,DARK);B(0,.3,-s*.4,s*.5,.5,.08,DARK);}
  else if(t==="bookshelf"){B(0,.1,0,s*.85,1.9,s*.35,WOOD);B(0,.3,s*.12,s*.7,.35,.1,[.7,.2,.2]);B(0,.85,s*.12,s*.7,.35,.1,[.2,.4,.7]);B(0,1.4,s*.12,s*.7,.35,.1,[.3,.6,.3]);}
  else if(t==="plant"){if(P){c.prism(D,x,z,.3,.1,.35,6,WOOD,M0);c.prism(D,x,z,.5,.45,.7,6,col,[MF,sd,0,0]);}else B(0,.1,0,s*.5,.9,s*.5,col);}
  else if(t==="bench"){B(0,.35,0,s*.9,.12,s*.4,WOOD);B(-s*.35,.1,0,.1,.25,s*.3,WOOD);B(s*.35,.1,0,.1,.25,s*.3,WOOD);}
  else if(t==="cafe_table"){if(P){c.prism(D,x,z,.55,.7,.06,10,col,M0);c.prism(D,x,z,.08,.1,.6,6,DARK,M0);}else B(0,.1,0,s*.8,.7,s*.8,col);}
  else if(t==="libdesk"){B(0,.1,0,s*.9,.65,s*.55,col);}
  else if(t==="labterm"){B(0,.1,0,s*.8,.6,s*.5,col);screen(0,.7,-s*.1,s*.5,.4,.06);}
  else if(t==="stall"){B(0,.1,0,s*.9,.8,s*.6,col);B(-s*.25,1.9,0,s*.45,.1,s*.95,[.9,.3,.25]);B(s*.25,1.9,0,s*.45,.1,s*.95,[.95,.95,.9]);B(-s*.42,.9,-s*.4,.06,1,.06,WOOD);B(s*.42,.9,-s*.4,.06,1,.06,WOOD);}
  else if(t==="fountain"){if(P){c.prism(D,x,z,1.2,.1,.5,10,col,M0);c.prism(D,x,z,1,.55,.05,10,[.55,.78,.95],MG);c.prism(D,x,z,.15,.6,1.2,6,col,M0);}else B(0,.1,0,s*1.6,.6,s*1.6,col);}
  else if(t==="tree"){if(P){B(0,.1,0,.4,1.3,.4,TRUNK);c.prism(D,x,z,1.3,1.3,1.4,6,col,[MF,sd,0,0]);c.prism(D,x,z,.8,2.6,1,6,col,[MF,sd+1,0,0]);}else{B(0,.1,0,.4,1.3,.4,TRUNK);B(0,1.4,0,2,2,2,col,[MF,sd,0,0]);}}
  else if(t==="counter"){B(0,.1,0,s*.9,.9,s*.8,col);}
  else B(0,.1,0,s*.8,Math.max(.4,d.h/42*2),s*.8,col);}
 function drawWorld(c){
  if(!c||typeof c.box!=="function")return;
  var S=Sim.state(),D=c.D,P=typeof c.prism==="function";
  if(regs&&regs.placed())pads(c);else ground(c);
  Sim.ZONES.forEach(function(z){rect(c,z.x,z.y,z.w,z.h,.08,.14,hex(z.c));});
  Sim.ZONES.forEach(function(z){if(!z.park)venue(c,z);});
  Sim.HPOS.forEach(function(p,hi){var hc=hex(Sim.CAST[hi].c),a,b;
   rect(c,p[0],p[1],7,6,.1,.16,mixc(hc,[1,1,1],.7));
   a=toWorld(p[0]+3,p[1]-.5);c.box(D,a[0],.1,a[1],8*scale,WALLH,.3*scale,WALLC,M0);c.box(D,a[0],.1+WALLH,a[1],8*scale,.25,.5*scale,hc,M0);
   b=toWorld(p[0]-.5,p[1]+2.5);c.box(D,b[0],.1,b[1],.3*scale,WALLH,7*scale,WALLC,M0);c.box(D,b[0],.1+WALLH,b[1],.5*scale,.25,7*scale,hc,M0);});
  S.objs.forEach(function(o){drawObj(c,o,P);});}
 function drawFigure(c,s,i,X,Z,bob,walking,tm){
  var D=c.D,hc=hex(Sim.CAST[s.h].c),skin=hex(s.skin),hair=hex(s.hair||"#2b2118"),sw=walking?Math.sin(tm*8+i*1.7)*.16:0;
  if(s.act&&s.act.id==="sleep"&&s.act.phase==="do"){
   var bw=toWorld(typeof s.vx==="number"?s.vx:s.px,typeof s.vy==="number"?s.vy:s.py);
   c.box(D,bw[0],.65,bw[1],.95,.28,.5,hc,[1,i*37+11,0,0]);c.box(D,bw[0]-.62,.65,bw[1],.36,.36,.36,skin,[1,i*37+12,0,0]);c.box(D,bw[0]-.62,.98,bw[1],.4,.08,.4,hair,M0);return;}
  c.box(D,X-.12,.1,Z+sw,.18,.55,.2,DARK,M0);c.box(D,X+.12,.1,Z-sw,.18,.55,.2,DARK,M0);
  c.box(D,X,.65+bob,Z,.5,.6,.3,hc,[1,i*37+11,0,0]);
  c.box(D,X-.34,.7+bob,Z-sw,.12,.5,.14,hc,M0);c.box(D,X+.34,.7+bob,Z+sw,.12,.5,.14,hc,M0);
  c.box(D,X,1.25+bob,Z,.4,.4,.4,skin,[1,i*37+12,0,0]);
  c.box(D,X,1.57+bob,Z,.43,.1,.43,hair,M0);}
 function drawFigures(c){
  if(!c||typeof c.box!=="function")return;
  var S=Sim.state(),i,D=c.D,tm=typeof c.tm==="number"?c.tm:0,pend=pending,best=null,bd=30;pending=null;
  for(i=0;i<S.sims.length;i++){var s=S.sims[i],w=posOf(s),X=w[0],Z=w[1];
   var walking=!!(s.path&&s.path.length)&&!c.reduced,bob=walking?Math.abs(Math.sin(tm*8+i*1.7))*.1:0;
   if(pend&&typeof c.proj==="function"){var p=c.proj(X,.9,Z);if(p){var dx=p[0]-pend.x,dy=p[1]-pend.y,dd=Math.sqrt(dx*dx+dy*dy);if(dd<bd){bd=dd;best=s.id;}}}
   if(s.id===sel)c.box(D,X,.09,Z,scale*1.5,.06,scale*1.5,VIO,MG);
   drawFigure(c,s,i,X,Z,bob,walking,tm);
   if(S.crown.house===s.h)c.box(D,X,1.8+bob,Z,.26,.24,.26,[1,.85,.25],MG);}
  if(best){select(best);if(L&&L.hud)L.hud.select(best);}}
 function errors(){try{return api&&typeof api.stats==="function"?(api.stats().errors||0):0;}catch(e){return 0;}}
 function draw(c){
  if(!c||typeof c.box!=="function")return;
  var n0=c.D.length;
  drawWorld(c);drawFigures(c);
  verts=Math.round((c.D.length-n0)/13);
  var S=Sim.state();
  frames++;
  if(typeof c.tm==="number"){if(lastTm!==null){var dt=c.tm-lastTm;if(dt>0&&dt<1)fps=fps?fps*.9+(1/dt)*.1:1/dt;}lastTm=c.tm;}
  if(frames%3===1)refreshLabels(c);
  if(S.crown.house!==null&&S.crown.house!==lastCrown){
   if(typeof c.fly==="function"){var h=house(S.crown.house);c.fly({id:"lots-crown",x:h.x,z:h.z,w:8*scale,d:7*scale,d3:7*scale,top:14,name:S.houses[S.crown.house].n});}
   lastCrown=S.crown.house;refreshLabels(c);}
  if(follow&&frames%90===0)flyToSim(sel);
  if(L&&L.hud&&frames%20===0)L.hud.refresh();}
 function flyToSim(id){var s=find(id);if(!s||!api||typeof api.flyTo!=="function")return false;var w=posOf(s);
  api.flyTo({id:"lots-"+id,x:w[0],z:w[1],w:6,d:6,d3:6,top:8,name:Sim.nm(s)});return true;}
 function flyToQuarter(){if(!api||typeof api.flyTo!=="function")return false;api.flyTo({id:"lots-quarter",x:center[0],z:center[1],w:Sim.W*scale*.6,d:Sim.H*scale*.6,d3:Sim.H*scale*.6,top:22,name:"Lots quarter"});return true;}
 function agent(id){var s=find(id);if(!s)return null;var w=posOf(s);
  return {id:s.id,name:Sim.nm(s),house:s.h,mood:Math.round(s.mood),action:actLabel(s),x:w[0],z:w[1]};}
 function role(id){var s=find(id);if(!s)return null;var cc=Sim.CAREER[s.career.type];
  return {id:s.id,house:s.h,career:cc.n,title:cc.t[s.career.level-1],level:s.career.level};}
 function walk(){var S=Sim.state(),out=[],i;
  for(i=0;i<S.sims.length;i++){var s=S.sims[i],w=posOf(s);out.push({id:s.id,x:w[0],z:w[1],moving:!!(s.path&&s.path.length)});}return out;}
 function diag(){return {frames:frames,fps:Math.round(fps),verts:verts,errors:errors()};}
 function report(){var S=Sim.state(),d=diag();return JSON.stringify({version:"2.1",frames:d.frames,fps:d.fps,verts:d.verts,hookErrors:d.errors,time:Sim.fmtT(S.min),speed:speed,sims:S.sims.length,objects:S.objs.length,
  selected:sel,crown:S.crown.house,center:center,scale:scale,stamped:rects.length,labels:S.sims.length+Sim.ZONES.length+(S.crown.house===null?0:1)});}
 function bindInput(doc){
  var canvas=doc&&doc.getElementById&&doc.getElementById("city"),down=null;
  if(canvas&&typeof canvas.addEventListener==="function"){
   canvas.addEventListener("pointerdown",function(e){down={x:e.clientX,y:e.clientY,t:Date.now()};});
   canvas.addEventListener("pointerup",function(e){if(!down)return;var dx=e.clientX-down.x,dy=e.clientY-down.y,r=typeof canvas.getBoundingClientRect==="function"?canvas.getBoundingClientRect():{left:0,top:0};
    if(dx*dx+dy*dy<36&&Date.now()-down.t<500)pending={x:e.clientX-r.left,y:e.clientY-r.top};down=null;});}
  if(doc&&typeof doc.addEventListener==="function")doc.addEventListener("keydown",function(e){
   var t=e&&e.target,tag=t&&t.tagName?String(t.tagName).toUpperCase():"";if(tag==="INPUT"||tag==="SELECT"||tag==="TEXTAREA")return;
   if(e.key===" "){if(speed>0){prevSpeed=speed;setSpeed(0);}else setSpeed(prevSpeed||4);if(typeof e.preventDefault==="function")e.preventDefault();}
   else if(KEYSPEED[e.key]!==undefined)setSpeed(KEYSPEED[e.key]);else return;
   if(L&&L.hud)L.hud.refresh();});}
 function attach(target){api=target||api;if(!api||typeof api.onTick!=="function"||typeof api.onFrame!=="function")return false;
  api.onTick("lots",function(dt){tick(dt);});api.onFrame("lots",function(c){draw(c);});return true;}
 L={version:"2.1",sim:Sim,scale:scale,center:center,state:function(){return Sim.state();},toWorld:toWorld,linear:linear,posOf:posOf,setRegions:function(r){regs=r||null;if(regs)rects=[];return !!regs;},regions:function(){return regs;},stamp:stamp,stamped:function(){return rects.length;},newGame:newGame,
  tick:tick,pace:function(){return {steps:pSteps,ms:Math.round(pMs*100)/100,throttled:slow,budgetMs:budget};},draw:draw,drawWorld:drawWorld,drawFigures:drawFigures,agent:agent,role:role,walk:walk,attach:attach,setSpeed:setSpeed,getSpeed:function(){return speed;},
  select:select,selected:function(){return sel;},flyToSim:flyToSim,flyToQuarter:flyToQuarter,diag:diag,report:report,bindInput:bindInput,
  setFollow:function(b){follow=!!b;return follow;},getFollow:function(){return follow;},labelsShown:function(){return boxes.slice();},hud:null};
 return L;}
function createHud(layer,doc,stage){
 var Sm=layer.sim,sel=layer.selected(),open=true,tgt=null,ref={},simBtns={},spBtns=[],body=mk(doc,"div","padding:6px 8px");
 var panel=mk(doc,"div",CSS.panel),head=btn(doc,"",function(){open=!open;body.style.display=open?"block":"none";head.textContent=headText();},CSS.head);
 function headText(){return "Lots life sim \u00b7 simulation "+(open?"\u25be":"\u25b8");}
 head.textContent=headText();panel.appendChild(head);panel.appendChild(body);
 body.appendChild(mk(doc,"div",CSS.small,"A simulation. Codex cash is a game score, not money. Figures are illustrations, not running agents. Click a figure in the city, Space pauses, 1-4 set speed."));
 var clock=mk(doc,"div","font-weight:700;margin-top:4px"),crown=mk(doc,"div",CSS.small),diagEl=mk(doc,"div",CSS.small),speedRow=mk(doc,"div",CSS.row),simsBox=mk(doc,"div","margin:4px 0"),
  detail=mk(doc,"div","border-top:1px solid #e3e9f4;margin-top:4px;padding-top:2px"),feed=mk(doc,"div",CSS.feed);
 body.appendChild(clock);body.appendChild(crown);body.appendChild(diagEl);body.appendChild(speedRow);
 SPEEDS.forEach(function(p){var b=btn(doc,p[0],function(){layer.setSpeed(p[1]);refresh();});spBtns.push([b,p[1]]);speedRow.appendChild(b);});
 speedRow.appendChild(btn(doc,"Fly to quarter",function(){layer.flyToQuarter();}));
 body.appendChild(simsBox);body.appendChild(detail);body.appendChild(mk(doc,"div",CSS.title,"Recent events"));body.appendChild(feed);
 Sm.state().sims.forEach(function(s){var b=btn(doc,"",function(){choose(s.id);},CSS.sim);simBtns[s.id]=b;simsBox.appendChild(b);});
 function cur(){return Sm.simBy(sel);}
 function say(t){if(ref.status)ref.status.textContent=t;}
 function doAct(aid){var s=cur();if(!s)return;var S=Sm.state(),best=null,bd=1e9,why=null;
  S.objs.forEach(function(o){if(o.h!==null&&o.h!==s.h)return;if(Sm.OBJ[o.type].acts.indexOf(aid)<0)return;var r=Sm.reason(s,aid,o);if(r){why=why||r;return;}
   var d=Math.abs(o.x-s.px)+Math.abs(o.y-s.py);if(d<bd){bd=d;best=o;}});
  if(!best){say("Can't "+Sm.ACT[aid].l.toLowerCase()+": "+(why||"nothing available"));return;}
  Sm.queueAct(s.id,{id:aid,obj:best.id},true);say(Sm.nm(s)+": "+Sm.ACT[aid].l);refresh();}
 function doSocial(key){var s=cur();if(!s||!tgt)return;var t=Sm.simBy(tgt);if(!t||t.id===s.id){say("Pick someone else.");return;}
  if(Sm.busy(t)){say(Sm.nm(t)+" is busy.");return;}
  Sm.queueAct(s.id,{id:"social",soc:key,target:t.id},true);say(Sm.nm(s)+": "+Sm.SOC[key].l+" with "+Sm.nm(t));refresh();}
 function doBuy(type){var s=cur();if(!s)return;var P=Sm.HPOS[s.h],x,y,d=Sm.OBJ[type],S=Sm.state();
  for(y=P[1];y<P[1]+6;y++)for(x=P[0];x<P[0]+7;x++)if(Sm.canPlace(s.id,type,x,y)){Sm.place(s.id,type,x,y);say("Bought a "+d.n+" for "+d.cost);refresh();return;}
  say(S.houses[s.h].funds<d.cost?"Not enough cash for a "+d.n:"No free tile in the home");}
 function choose(id){sel=id;layer.select(id);tgt=null;build();refresh();}
 function build(){
  clear(detail);ref={bars:{}};var s=cur(),S=Sm.state(),others=S.sims.filter(function(q){return q.id!==sel;});if(!s)return;
  tgt=others.length?others[0].id:null;
  detail.appendChild(mk(doc,"div",CSS.title,Sm.nm(s)+" \u00b7 "+Sm.CAST[s.h].n));
  ref.sub=mk(doc,"div",CSS.small);ref.mood=mk(doc,"div","font-weight:600;margin:2px 0");detail.appendChild(ref.sub);detail.appendChild(ref.mood);
  Sm.NK.forEach(function(k){var row=mk(doc,"div",CSS.barRow),out=mk(doc,"div",CSS.barOut),bar=mk(doc,"div",CSS.bar);
   row.appendChild(mk(doc,"span","width:52px",Sm.NL[k]));out.appendChild(bar);row.appendChild(out);detail.appendChild(row);ref.bars[k]=bar;});
  ref.act=mk(doc,"div","margin:3px 0;font-weight:600");ref.skills=mk(doc,"div",CSS.small);ref.wants=mk(doc,"div",CSS.small);ref.funds=mk(doc,"div",CSS.small);
  detail.appendChild(ref.act);detail.appendChild(ref.skills);detail.appendChild(ref.wants);detail.appendChild(ref.funds);
  detail.appendChild(mk(doc,"div",CSS.title,"Do something"));
  var ar=mk(doc,"div",CSS.row);ACTS.forEach(function(aid){ar.appendChild(btn(doc,aid==="work"?"Go to work":Sm.ACT[aid].l,function(){doAct(aid);}));});detail.appendChild(ar);
  ref.free=btn(doc,"",function(){var q=cur();if(q){q.free=!q.free;refresh();}});detail.appendChild(ref.free);
  ref.follow=btn(doc,"",function(){layer.setFollow(!layer.getFollow());if(layer.getFollow())layer.flyToSim(sel);refresh();});detail.appendChild(ref.follow);
  detail.appendChild(btn(doc,"Fly to sim",function(){layer.flyToSim(sel);}));
  detail.appendChild(mk(doc,"div",CSS.title,"Socialize with"));
  var pick=mk(doc,"select","font:11px system-ui,sans-serif;margin:2px 0;max-width:100%");others.forEach(function(q){var op=mk(doc,"option",null,Sm.nm(q));op.value=q.id;pick.appendChild(op);});
  pick.value=tgt;pick.addEventListener("change",function(){tgt=pick.value;});detail.appendChild(pick);
  var sr=mk(doc,"div",CSS.row);Object.keys(Sm.SOC).forEach(function(k){sr.appendChild(btn(doc,Sm.SOC[k].l,function(){doSocial(k);}));});detail.appendChild(sr);
  detail.appendChild(mk(doc,"div",CSS.title,"Buy for this home"));
  var br=mk(doc,"div",CSS.row);BUY.forEach(function(t){br.appendChild(btn(doc,Sm.OBJ[t].n+" ($"+Sm.OBJ[t].cost+")",function(){doBuy(t);}));});detail.appendChild(br);
  ref.status=mk(doc,"div","margin-top:6px;font-weight:600;color:#5b3fa0");detail.appendChild(ref.status);}
 function refresh(){
  var S=Sm.state(),d=layer.diag();
  clock.textContent=Sm.fmtT(S.min);
  crown.textContent="Crown: "+(S.crown.house===null?"none yet":S.houses[S.crown.house].n)+" \u00b7 week "+S.season;
  diagEl.textContent="Render: "+d.frames+" frames \u00b7 "+d.fps+" fps \u00b7 "+d.verts+" vertices \u00b7 hook errors "+d.errors;
  diagEl.style.color=d.errors>0?"#c0504d":"#5c6a82";
  feed.textContent=S.log.slice(0,5).map(function(e){return Sm.fmtT(e.m)+" "+e.t;}).join("\n");
  spBtns.forEach(function(p){p[0].style.fontWeight=layer.getSpeed()===p[1]?"700":"400";p[0].style.background=layer.getSpeed()===p[1]?"#e9defa":"#fff";});
  S.sims.forEach(function(s){var b=simBtns[s.id],t=Sm.nm(s)+" \u00b7 "+actLabel(s)+" \u00b7 "+Math.round(s.mood);if(b.textContent!==t)b.textContent=t;b.style.background=s.id===sel?"#e9defa":"#fff";});
  var s=cur();if(!s||!ref.mood)return;
  var cc=Sm.CAREER[s.career.type];
  ref.sub.textContent=cc.n+" \u00b7 "+cc.t[s.career.level-1]+" \u00b7 performance "+Math.round(s.career.perf)+" \u00b7 "+s.traits.map(function(t){return Sm.TRAITS[t];}).join(", ");
  ref.mood.textContent="Mood: "+Sm.moodWord(s.mood)+" ("+Math.round(s.mood)+")";
  Sm.NK.forEach(function(k){var v=Math.round(s.needs[k]),b=ref.bars[k];b.style.width=v+"%";b.style.background=v<25?"#c0504d":v<50?"#e9a820":"#5fb04a";});
  ref.act.textContent="Now: "+actLabel(s)+(s.queue.length?" (+"+s.queue.length+" queued)":"");
  ref.skills.textContent="Skills: "+Sm.SK.map(function(k){return k+" "+s.skill[k].toFixed(1);}).join(" \u00b7 ");
  ref.wants.textContent="Wishes: "+(s.wants.length?s.wants.map(function(w){return w.x;}).join("; "):"none");
  ref.funds.textContent="Household cash (game score): "+Math.round(S.houses[s.h].funds);
  ref.free.textContent="Free will: "+(s.free?"on":"off");
  ref.follow.textContent="Follow: "+(layer.getFollow()?"on":"off");}
 stage.appendChild(panel);
 choose(sel);
 return {panel:panel,refresh:refresh,select:choose};}
function install(root){
 root=root||(typeof window!=="undefined"?window:typeof self!=="undefined"?self:this);
 var search=(root.location&&root.location.search)||"";
 if(!/[?&]game=on\b/.test(search))return null;
 var api=root.CityAPI;
 if(!api||typeof api.onTick!=="function"||typeof api.onFrame!=="function")return null;
 var layer=create({api:api,center:plotFrom(search),declutter:true,budgetMs:10});
 if(!layer.attach(api))return null;
 try{if(root.WorldLayout&&typeof root.NODES!=="undefined"&&root.NODES){var lay=root.WorldLayout.layout(root.NODES);
  if(lay&&lay.placed&&lay.placed.length)layer.stamp(lay.placed);}}catch(e){}
 try{var doc=root.document,st=doc&&doc.getElementById&&doc.getElementById("stage");if(st)layer.hud=createHud(layer,doc,st);if(doc)layer.bindInput(doc);}catch(e){}
 try{if(root.console&&root.console.info)root.console.info("lots layer installed: quarter at x="+layer.center[0]+", z="+layer.center[1]+"; panel "+(layer.hud?"on":"off"));}catch(e){}
 root.LotsCity=layer;return layer;}
return {create:create,install:install,createHud:createHud,plotFrom:plotFrom};
});
