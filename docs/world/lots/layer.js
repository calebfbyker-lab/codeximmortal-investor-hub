/* world/lots/layer.js: runs the Lots life sim inside the 3D city through the CityAPI, draws its world, and gives the player a panel.
   Nothing happens unless the address has ?game=on and window.CityAPI exists (world/cityapi.js installs it under ?world=on).
   WORLD: the Lots quarter is drawn as real geometry: ground slabs for the cafe, park, gym, library and the three workplaces, a floor and two walls for each of the
   seven homes (in the household color), every object as a block (prisms for trees, plants and the fountain) and the figures with a crown marker over the ruling house.
   PLACE: the quarter stands on open ground north of the warlab district, centered on x=0, z=-92 (override with ?lotsplot=X,Z, each within 150), at 1.2 world units per tile,
   so the sims no longer walk through the city's towers. Use the Fly button in the panel to go there.
   PANEL: a collapsible violet panel inside the stage: clock and speed (pause, 1x, 4x, 12x, 40x), the crown, one button per sim, and for the selected sim need bars, mood, traits,
   skills, wishes, career, action buttons (use the nearest free object), social actions on a chosen sim, a free-will switch, buy buttons that place furniture in the home, and Fly to sim.
   Everything is a simulation: labels say so and Codex cash is a game score, not money. Node-testable: create(opts) takes a fake api, draw(c) a fake ctx, createHud takes a fake document.
   No network, eval, storage or innerHTML. */
(function(root,factory){
 var cjs=(typeof module==="object"&&module.exports);
 var api=factory(cjs?require("./sim.js"):root.LotsSim);
 if(cjs)module.exports=api;else root.LotsLayer=api;
})(typeof self!=="undefined"?self:this,function(Sim){
"use strict";
if(!Sim||typeof Sim.newGame!=="function")return {create:function(){return null;},install:function(){return null;},createHud:function(){return null;}};
var M0=[1,0,0,0],MG=[2,0,0,0],VIO=[.6,.45,1],WALLC=[.88,.86,.82],TRUNK=[.4,.28,.16],WALLH=2.4;
var SPEEDS=[["Pause",0],["1x",1],["4x",4],["12x",12],["40x",40]];
var ACTS=["eat","sleep","nap","shower","toilet","tv","game","logic","paint","workout","read","relax","cafe","work"];
var BUY=["bed","fridge","tv","shower","toilet","computer","easel","treadmill","bookshelf","couch","plant"];
var CSS={panel:"position:absolute;left:10px;top:10px;z-index:8;width:290px;max-height:calc(100% - 52px);overflow:auto;background:rgba(255,255,255,.96);border:1px solid #5b3fa0;border-radius:8px;font:12px system-ui,sans-serif;color:#1b2437;box-shadow:0 1px 6px rgba(0,0,0,.25)",
 head:"display:block;width:100%;text-align:left;background:#5b3fa0;color:#fff;border:0;padding:6px 8px;font:600 12px system-ui,sans-serif;cursor:pointer",
 btn:"font:11px system-ui,sans-serif;padding:2px 6px;margin:1px;border:1px solid #b9a6e6;border-radius:6px;background:#fff;color:#1b2437;cursor:pointer",
 sim:"display:block;width:100%;text-align:left;font:11px system-ui,sans-serif;padding:2px 6px;margin:1px 0;border:1px solid #d9d0f0;border-radius:6px;color:#1b2437;cursor:pointer",
 small:"font-size:11px;color:#5c6a82;margin:2px 0",title:"font-weight:700;font-size:13px;margin:6px 0 2px",row:"display:flex;flex-wrap:wrap;gap:0;margin:2px 0",
 barRow:"display:flex;align-items:center;gap:6px;margin:1px 0;font-size:11px",barOut:"flex:1;height:8px;background:#e3e9f4;border-radius:4px;overflow:hidden",
 bar:"height:100%;width:0%;background:#5fb04a"};
function hex(h){var n=parseInt(String(h).replace("#",""),16);return [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];}
function mixc(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];}
function actLabel(s){if(s.chat)return "Chatting";if(!s.act)return "Idle";var a=Sim.ACT[s.act.id];return a?a.l:s.act.id;}
function mk(doc,tag,css,text){var e=doc.createElement(tag);if(css)e.style.cssText=css;if(text!==undefined)e.textContent=text;return e;}
function btn(doc,label,fn,css){var b=mk(doc,"button",css||CSS.btn,label);b.type="button";b.addEventListener("click",fn);return b;}
function clear(e){while(e.children&&e.children.length)e.removeChild(e.children[0]);}
function plotFrom(search){var m=/[?&]lotsplot=(-?\d{1,3}),(-?\d{1,3})(?:&|$)/.exec(String(search||"")),p=[0,-92];
 if(m){var x=parseInt(m[1],10),z=parseInt(m[2],10);if(Math.abs(x)<=150&&Math.abs(z)<=150)p=[x,z];}return p;}
function create(opts){
 opts=opts||{};
 var scale=opts.scale||1.2,center=opts.center||[0,-92],speed=opts.simMinutesPerSecond===undefined?4:opts.simMinutesPerSecond,api=opts.api||null;
 var ox=24-center[0]/scale,oz=21-center[1]/scale;
 var acc=0,rects=[],lastCrown=null,frames=0,sel="S0",L=null;
 Sim.newGame(opts.seed||7);
 function toWorld(tx,ty){return [(tx-ox)*scale,(ty-oz)*scale];}
 function applyStamps(){
  var g=Sim.grids(),W=Sim.W,H=Sim.H,blk=g.blk,flo=g.floorOf,tl=g.tile,i,x,y,r,k;
  for(i=0;i<rects.length;i++){r=rects[i];if(!r||typeof r.x!=="number"||typeof r.z!=="number")continue;
   var hw=(typeof r.w==="number"?r.w:5)/2,hd=(typeof r.d3==="number"?r.d3:(typeof r.w==="number"?r.w:5))/2;
   var x0=Math.floor((r.x-hw)/scale+ox),x1=Math.ceil((r.x+hw)/scale+ox),z0=Math.floor((r.z-hd)/scale+oz),z1=Math.ceil((r.z+hd)/scale+oz);
   for(y=Math.max(0,z0);y<=Math.min(H-1,z1);y++)for(x=Math.max(0,x0);x<=Math.min(W-1,x1);x++){k=y*W+x;if(flo[k]>=0)continue;if(tl[k]===1)continue;blk[k]=1;}}}
 function stamp(list){rects=rects.concat(list||[]);applyStamps();return rects.length;}
 function newGame(seed){Sim.newGame(seed||7);applyStamps();}
 function tick(dt){if(typeof dt!=="number"||!(dt>0)||!isFinite(dt)||!(speed>0))return;acc+=dt*speed;var steps=0;
  while(acc>=.25&&steps<40){Sim.update(.25);acc-=.25;steps++;}if(steps>=40)acc=0;}
 function setSpeed(n){n=Number(n);speed=isFinite(n)?Math.max(0,Math.min(60,n)):speed;return speed;}
 function find(id){var S=Sim.state(),i;for(i=0;i<S.sims.length;i++)if(S.sims[i].id===id)return S.sims[i];return null;}
 function select(id){if(find(id))sel=id;return sel;}
 function house(i){var P=Sim.HPOS[i],w=toWorld(P[0]+3.5,P[1]+3);return {x:w[0],z:w[1]};}
 function refreshLabels(){
  if(!api||typeof api.addLabel!=="function")return;
  var S=Sim.state(),i;
  for(i=0;i<S.sims.length;i++){var s=S.sims[i],w=toWorld(s.px,s.py);api.addLabel("lots-"+s.id,Sim.nm(s)+" \u00b7 "+actLabel(s)+" \u00b7 simulation",w[0],scale*2.2,w[1]);}
  if(S.crown.house!==null){var h=house(S.crown.house);api.addLabel("lots-crown","Crown \u00b7 "+S.houses[S.crown.house].n+" \u00b7 simulation",h.x,scale*7,h.z);}}
 function rect(c,tx,ty,tw,th,y,h,col,m){var w=toWorld(tx+tw/2,ty+th/2);c.box(c.D,w[0],y,w[1],tw*scale,h,th*scale,col,m||M0);}
 function drawWorld(c){
  if(!c||typeof c.box!=="function")return;
  var S=Sim.state(),D=c.D,hasPrism=typeof c.prism==="function";
  Sim.ZONES.forEach(function(z){rect(c,z.x,z.y,z.w,z.h,.08,.14,hex(z.c));});
  Sim.HPOS.forEach(function(p,hi){var hc=hex(Sim.CAST[hi].c),a,b;
   rect(c,p[0],p[1],7,6,.1,.16,mixc(hc,[1,1,1],.7));
   a=toWorld(p[0]+3,p[1]-.5);c.box(D,a[0],.1,a[1],8*scale,WALLH,.3*scale,WALLC,M0);c.box(D,a[0],.1+WALLH,a[1],8*scale,.25,.5*scale,hc,M0);
   b=toWorld(p[0]-.5,p[1]+2.5);c.box(D,b[0],.1,b[1],.3*scale,WALLH,7*scale,WALLC,M0);c.box(D,b[0],.1+WALLH,b[1],.5*scale,.25,7*scale,hc,M0);});
  S.objs.forEach(function(o){var d=Sim.OBJ[o.type]||{col:"#888888",h:20},col=hex(d.col),w=toWorld(o.x+.5,o.y+.5),hh=Math.max(.4,d.h/42*2);
   if(hasPrism&&o.type==="tree"){c.box(D,w[0],.1,w[1],.4,1.3,.4,TRUNK,M0);c.prism(D,w[0],w[1],1.2,1.4,2.1,6,col,M0);}
   else if(hasPrism&&o.type==="plant"){c.prism(D,w[0],w[1],.45,.1,.9,6,col,M0);}
   else if(hasPrism&&o.type==="fountain"){c.prism(D,w[0],w[1],1.1,.1,.7,10,col,M0);}
   else c.box(D,w[0],.1,w[1],scale*.8,hh,scale*.8,col,M0);});}
 function drawFigures(c){
  if(!c||typeof c.box!=="function")return;
  var S=Sim.state(),i,D=c.D,tm=typeof c.tm==="number"?c.tm:0;
  for(i=0;i<S.sims.length;i++){var s=S.sims[i],w=toWorld(s.px,s.py),X=w[0],Z=w[1];
   var walking=!!(s.path&&s.path.length)&&!c.reduced,bob=walking?Math.abs(Math.sin(tm*8+i*1.7))*.18:0,hc=hex(Sim.CAST[s.h].c);
   if(s.id===sel)c.box(D,X,.09,Z,scale*1.5,.06,scale*1.5,VIO,MG);
   c.box(D,X,.1+bob,Z,.6,1.15,.6,hc,[1,i*37+11,0,0]);
   c.box(D,X,1.25+bob,Z,.4,.4,.4,hex(s.skin),[1,i*37+12,0,0]);
   if(S.crown.house===s.h)c.box(D,X,1.8+bob,Z,.26,.24,.26,[1,.85,.25],MG);}}
 function draw(c){
  if(!c||typeof c.box!=="function")return;
  drawWorld(c);drawFigures(c);
  var S=Sim.state();
  frames++;
  if(frames%3===1)refreshLabels();
  if(S.crown.house!==null&&S.crown.house!==lastCrown){
   if(typeof c.fly==="function"){var h=house(S.crown.house);c.fly({id:"lots-crown",x:h.x,z:h.z,w:8*scale,d:7*scale,d3:7*scale,top:14,name:S.houses[S.crown.house].n});}
   lastCrown=S.crown.house;refreshLabels();}
  if(L&&L.hud&&frames%20===0)L.hud.refresh();}
 function flyToSim(id){var s=find(id);if(!s||!api||typeof api.flyTo!=="function")return false;var w=toWorld(s.px,s.py);
  api.flyTo({id:"lots-"+id,x:w[0],z:w[1],w:6,d:6,d3:6,top:8,name:Sim.nm(s)});return true;}
 function flyToQuarter(){if(!api||typeof api.flyTo!=="function")return false;api.flyTo({id:"lots-quarter",x:center[0],z:center[1],w:Sim.W*scale*.6,d:Sim.H*scale*.6,d3:Sim.H*scale*.6,top:22,name:"Lots quarter"});return true;}
 function agent(id){var s=find(id);if(!s)return null;var w=toWorld(s.px,s.py);
  return {id:s.id,name:Sim.nm(s),house:s.h,mood:Math.round(s.mood),action:actLabel(s),x:w[0],z:w[1]};}
 function role(id){var s=find(id);if(!s)return null;var cc=Sim.CAREER[s.career.type];
  return {id:s.id,house:s.h,career:cc.n,title:cc.t[s.career.level-1],level:s.career.level};}
 function walk(){var S=Sim.state(),out=[],i;
  for(i=0;i<S.sims.length;i++){var s=S.sims[i],w=toWorld(s.px,s.py);out.push({id:s.id,x:w[0],z:w[1],moving:!!(s.path&&s.path.length)});}return out;}
 function attach(target){api=target||api;if(!api||typeof api.onTick!=="function"||typeof api.onFrame!=="function")return false;
  api.onTick("lots",function(dt){tick(dt);});api.onFrame("lots",function(c){draw(c);});return true;}
 L={version:"2.0",sim:Sim,scale:scale,center:center,state:function(){return Sim.state();},toWorld:toWorld,stamp:stamp,stamped:function(){return rects.length;},newGame:newGame,
  tick:tick,draw:draw,drawWorld:drawWorld,drawFigures:drawFigures,agent:agent,role:role,walk:walk,attach:attach,setSpeed:setSpeed,getSpeed:function(){return speed;},
  select:select,selected:function(){return sel;},flyToSim:flyToSim,flyToQuarter:flyToQuarter,hud:null};
 return L;}
function createHud(layer,doc,stage){
 var Sm=layer.sim,sel=layer.selected(),open=true,tgt=null,ref={},simBtns={},spBtns=[],body=mk(doc,"div","padding:6px 8px");
 var panel=mk(doc,"div",CSS.panel),head=btn(doc,"",function(){open=!open;body.style.display=open?"block":"none";head.textContent=headText();},CSS.head);
 function headText(){return "Lots life sim \u00b7 simulation "+(open?"\u25be":"\u25b8");}
 head.textContent=headText();panel.appendChild(head);panel.appendChild(body);
 body.appendChild(mk(doc,"div",CSS.small,"A simulation. Codex cash is a game score, not money. Figures are illustrations, not running agents."));
 var clock=mk(doc,"div","font-weight:700;margin-top:4px"),crown=mk(doc,"div",CSS.small),speedRow=mk(doc,"div",CSS.row),simsBox=mk(doc,"div","margin:4px 0"),detail=mk(doc,"div","border-top:1px solid #e3e9f4;margin-top:4px;padding-top:2px");
 body.appendChild(clock);body.appendChild(crown);body.appendChild(speedRow);
 SPEEDS.forEach(function(p){var b=btn(doc,p[0],function(){layer.setSpeed(p[1]);refresh();});spBtns.push([b,p[1]]);speedRow.appendChild(b);});
 speedRow.appendChild(btn(doc,"Fly to quarter",function(){layer.flyToQuarter();}));
 body.appendChild(simsBox);body.appendChild(detail);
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
  detail.appendChild(btn(doc,"Fly to sim",function(){layer.flyToSim(sel);}));
  detail.appendChild(mk(doc,"div",CSS.title,"Socialize with"));
  var pick=mk(doc,"select","font:11px system-ui,sans-serif;margin:2px 0;max-width:100%");others.forEach(function(q){var op=mk(doc,"option",null,Sm.nm(q));op.value=q.id;pick.appendChild(op);});
  pick.value=tgt;pick.addEventListener("change",function(){tgt=pick.value;});detail.appendChild(pick);
  var sr=mk(doc,"div",CSS.row);Object.keys(Sm.SOC).forEach(function(k){sr.appendChild(btn(doc,Sm.SOC[k].l,function(){doSocial(k);}));});detail.appendChild(sr);
  detail.appendChild(mk(doc,"div",CSS.title,"Buy for this home"));
  var br=mk(doc,"div",CSS.row);BUY.forEach(function(t){br.appendChild(btn(doc,Sm.OBJ[t].n+" ($"+Sm.OBJ[t].cost+")",function(){doBuy(t);}));});detail.appendChild(br);
  ref.status=mk(doc,"div","margin-top:6px;font-weight:600;color:#5b3fa0");detail.appendChild(ref.status);}
 function refresh(){
  var S=Sm.state();
  clock.textContent=Sm.fmtT(S.min);
  crown.textContent="Crown: "+(S.crown.house===null?"none yet":S.houses[S.crown.house].n)+" \u00b7 week "+S.season;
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
  ref.free.textContent="Free will: "+(s.free?"on":"off");}
 stage.appendChild(panel);
 choose(sel);
 return {panel:panel,refresh:refresh,select:choose};}
function install(root){
 root=root||(typeof window!=="undefined"?window:typeof self!=="undefined"?self:this);
 var search=(root.location&&root.location.search)||"";
 if(!/[?&]game=on\b/.test(search))return null;
 var api=root.CityAPI;
 if(!api||typeof api.onTick!=="function"||typeof api.onFrame!=="function")return null;
 var layer=create({api:api,center:plotFrom(search)});
 if(!layer.attach(api))return null;
 try{if(root.WorldLayout&&typeof root.NODES!=="undefined"&&root.NODES){var lay=root.WorldLayout.layout(root.NODES);
  if(lay&&lay.placed&&lay.placed.length)layer.stamp(lay.placed);}}catch(e){}
 try{var doc=root.document,st=doc&&doc.getElementById&&doc.getElementById("stage");if(st)layer.hud=createHud(layer,doc,st);}catch(e){}
 root.LotsCity=layer;return layer;}
return {create:create,install:install,createHud:createHud,plotFrom:plotFrom};
});
