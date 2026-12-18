/* world/lots/errands.js: city errands for the Lots sims. Pure logic: no DOM, no WebGL, no network, no storage, no randomness (choices come from a hash of the seed, the half hour and the sim).
   WHY: the Lots sim (sim.js) paths on its own 48x42 tile grid and never leaves it. city-link.js (layer.city) joins the quarter's south gate to the city road graph and lists the places a sim can visit (Marketplace, Council hall,
   War memorial, Workshop Yard and the old Lots venues). This controller sends a sim there and back.
   HOW A SIM LEAVES: go(simId, venueId, then) ends the sim's current action, marks the sim busy (sim.chat = {with:null,errand:true}, which sim.js already treats as "busy": no auto actions, no work, nobody starts a chat with it) and
   walks it itself: a tile path on the quarter grid to the gate tile, the gate road, then the road graph to the venue door (LotsNav.route). The walk is one polyline in world units; sim.px and sim.py are set from it every tick
   (layer.toWorld is linear, so a position outside the grid draws in the right place in the city). Speed is the sim's own walking speed, 0.6 tiles per sim minute. At the door the venue's effects apply for its duration
   (needs, skill, mood moodlet, the cost from the household), then the sim walks the same polyline back to where it started. sim.js is not edited: needs, mood, wishes and the clock keep running while a sim is away.
   STATE: everything about an errand lives on the sim as plain JSON (sim.errand), so Sim.serialize and Sim.restore keep a sim mid-errand. A busy marker without an errand (an old save) is cleared and the sim is put back inside the quarter.
   ARRIVAL HOOK: on(kind, fn) registers a handler; go(..., {kind:"city", id:"campaign"}) calls fn(sim, then, controller) once when the sim reaches the door and may return {stay: minutes}. The HUD uses this for the city actions (VENUE_FOR maps each action to its place; the ten ids of the verb catalog v2, world/game/verbs.js, are listed after the ten original ones).
   AUTONOMY: with opts.auto, once per game half hour each free sim may take an errand: only 09:00 to 21:00, never in weekday work hours (08:00 to 17:00), only when no need is below 35, at most 3 sims away at once, 4 sim hours between errands,
   the place chosen by what it would fix, its skill and the length of the road. Workplaces (venue.work) are not errand stops yet. A sim that gets a need under 8 on the road, or finds the place closed or too dear on arrival, turns round.
   Known limit: decisions are taken at the first frame after each half hour, so a replay at another speed can differ by a few sim minutes. Not browser-tested.
   API: create({Sim, Nav, layer, getV, getCity, auto, maxOut}) -> {go, recall, status, venues, on, tick, away}; install(root) wires it when the address has ?game=on&errands=on. Loads as window.LotsErrands and with require() in Node.
   Tests: node --test tools/world_game/lots-errands.test.js */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.LotsErrands=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var SPEED=0.6,CHUNK=2.5,MAX_OUT=3,COOLDOWN=240,CRIT=8,MIN_NEED=35,CHANCE=35,MIN_SCORE=0.12;
var VENUE_FOR={campaign:"council",rival:"war",truce:"war",fight:"war",buildLab:"workshop",buildMesh:"workshop",propose:"workshop",sell:"market",buy:"market",barter:"market",
 gather:"market",invest:"market",train:"council",build:"workshop",renovate:"workshop",create:"workshop",ally:"council",trade:"market",compete:"war",report:"council"};
function hs(str){var h=2166136261,i;for(i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function urg(v){var u=Math.pow((100-v)/100,2)*1.4;return v<25?u+1.2:u;}
function create(o){
 o=o||{};
 var Sim=o.Sim,Nav=o.Nav,layer=o.layer,getV=o.getV,/* LOTS-TRAVEL-FREE */exitFn=typeof o.exit==="function"?o.exit:null,freeFn=typeof o.free==="function"?o.free:null,auto=!!o.auto,maxOut=o.maxOut>0?o.maxOut:MAX_OUT,handlers={},lens={},ctl;
 var getCity=o.getCity||function(){return layer&&layer.city;};
 if(!Sim||!Nav||!layer||typeof layer.toWorld!=="function"||typeof getV!=="function"||typeof Sim.grids!=="function"||typeof Sim.state!=="function")return null;
 var o0=layer.toWorld(0,0),sc=layer.toWorld(1,0)[0]-o0[0];
 if(!(sc>0))return null;
 function toTile(x,z){return [(x-o0[0])/sc,(z-o0[1])/sc];}
 function toW(tx,ty){return layer.toWorld(tx,ty);}
 function say(t){var S=Sim.state();S.log.unshift({m:S.min,t:t,toast:false});if(S.log.length>80)S.log.pop();}
 function nameOf(s){return Sim.nm?Sim.nm(s):s.id;}
 function nearestFree(tx,ty){var r,dx,dy;for(r=0;r<=12;r++)for(dy=-r;dy<=r;dy++)for(dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;if(Sim.free(tx+dx,ty+dy))return [tx+dx,ty+dy];}return [tx,ty];}
 function gridPath(sx,sy,tx,ty){var W=Sim.W,H=Sim.H,blk=Sim.grids().blk,from=new Int32Array(W*H).fill(-2),q=[],head=0,cur,cx,cy,dx,dy,nx,ny,i,p,c;
  sx=clamp(Math.floor(sx),0,W-1);sy=clamp(Math.floor(sy),0,H-1);if(tx<0||ty<0||tx>=W||ty>=H)return null;
  from[sy*W+sx]=-1;q.push(sy*W+sx);
  while(head<q.length){cur=q[head++];if(cur===ty*W+tx)break;cx=cur%W;cy=(cur-cx)/W;
   for(dy=-1;dy<=1;dy++)for(dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;nx=cx+dx;ny=cy+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;if(blk[ny*W+nx])continue;
    if(dx&&dy&&(blk[cy*W+nx]||blk[ny*W+cx]))continue;i=ny*W+nx;if(from[i]!==-2)continue;from[i]=cur;q.push(i);}}
  if(from[ty*W+tx]===-2)return null;p=[];c=ty*W+tx;while(c!==-1){p.unshift([c%W,(c-c%W)/W]);c=from[c];}return p;}
 function venueOf(c,id){var i;for(i=0;c&&c.venues&&i<c.venues.length;i++)if(c.venues[i].id===id)return c.venues[i];return null;}
 function gateTile(c){var t=c.gate.tile;return Sim.free(t[0],t[1])?t:nearestFree(t[0],t[1]);}
 function outPath(s,c,v){var V=getV(),g=c.gate,gt,gp,pts=[],r,rp,i,ex=exitFn?exitFn(s):null;if(ex)g={x:ex.x,z:ex.z,vertex:ex.vertex,tile:ex.tile};
  if(!V||!V[g.vertex]||!V[v.vertex])return {err:"No route"};
  gt=ex?ex.tile:gateTile(c);gp=gridPath(s.px,s.py,gt[0],gt[1]);if(!gp)return {err:"Cannot reach the gate"};
  pts.push(toW(s.px,s.py));for(i=1;i<gp.length;i++)pts.push(toW(gp[i][0]+.5,gp[i][1]+.5));pts.push([g.x,g.z]);
  r=Nav.route(V,g.vertex,v.vertex);if(!r)return {err:"No route"};rp=Nav.points(V,r);for(i=0;i<rp.length;i++)pts.push(rp[i]);
  return {pts:pts};}
 function roadLen(c,v){var V=getV(),r;if(lens[v.id]!==undefined)return lens[v.id];if(!V)return null;r=Nav.route(V,c.gate.vertex,v.vertex);lens[v.id]=r?Nav.length(Nav.points(V,r)):null;return lens[v.id];}
 function closedWhy(s,v,eta){var h=(eta%1440)/60,d=Math.floor(eta/1440)%7;
  if(v.work)return "Workplaces are not errand stops yet";
  if(v.open&&!(h>=v.open[0]&&h<v.open[1]))return "Closed when "+nameOf(s)+" would arrive";
  if(v.weekdays&&d>=5)return "Closed at the weekend";
  if(v.cost&&Sim.state().houses[s.h].funds<v.cost)return "Not enough cash";
  return null;}
 function mult(s,k){var m=1;if(k==="logic"&&Sim.has(s,"genius"))m=1.5;if(k==="creativity"&&Sim.has(s,"creative"))m=1.5;if(k==="fitness"){if(Sim.has(s,"active"))m=1.5;if(Sim.has(s,"lazy"))m=.7;}return m;}
 /* LOTS-REGIONS-WIRING */
 function setPos(s,x,z,prev){var t=toTile(x,z);s.xw=[x,z];if(prev&&Math.abs(x-prev[0])>1e-9)s.face=x>prev[0]?1:-1;s.px=t[0];s.py=t[1];}
 function go(id,vid,then){var S=Sim.state(),s=Sim.simBy(id),c=getCity(),V=getV(),v,p,len,eta,why;
  if(!s)return {ok:false,reason:"No such sim"};
  if(!c||!c.ok||!c.gate||!V)return {ok:false,reason:"The city is not linked yet"};
  if(s.errand)return {ok:false,reason:"Already on an errand"};
  if(s.chat&&!(freeFn&&freeFn(s)))return {ok:false,reason:"Busy"};
  if(s.act&&s.act.id==="sleep"&&s.act.phase==="do")return {ok:false,reason:"Asleep"};
  v=venueOf(c,vid);if(!v)return {ok:false,reason:"No such place"};
  p=outPath(s,c,v);if(p.err)return {ok:false,reason:p.err};
  len=Nav.length(p.pts);eta=S.min+len/(SPEED*sc);why=closedWhy(s,v,eta);if(why)return {ok:false,reason:why};
  Sim.abortAct(s);s.chat={with:null,errand:true};s.path=[[0,0]];s.vx=null;s.vy=null;
  s.errand={phase:"out",venue:vid,then:then||null,out:p.pts,w:Nav.walker(p.pts),from:[s.px,s.py],t0:S.min,last:S.min,until:0,eta:Math.round(eta)};
  say(nameOf(s)+" set off for the "+v.name);
  return {ok:true,eta:Math.round(eta),minutes:Math.round(len/(SPEED*sc))};}
 function turnAround(e){var tr=e.w.pts.slice(0,e.w.i+1).concat([[e.w.x,e.w.z]]);e.w=Nav.walker(tr.reverse());e.phase="back";}
 function finish(s,S,e){var tx=Math.floor(e.from[0]),ty=Math.floor(e.from[1]),f;
  if(Sim.free(tx,ty)){s.px=e.from[0];s.py=e.from[1];}else{f=nearestFree(tx,ty);s.px=f[0]+.5;s.py=f[1]+.5;}
  s.chat=null;s.path=[];delete s.errand;delete s.xw;s.errandNext=S.min+COOLDOWN;say(nameOf(s)+" came back from the city");}
 function arrive(s,S,e){var c=getCity(),v=venueOf(c,e.venue),h=handlers[e.then&&e.then.kind],r,why;
  if(!v){turnAround(e);return;}
  why=closedWhy(s,v,S.min);if(why){say(nameOf(s)+" found the "+v.name+" unavailable ("+why.toLowerCase()+")");e.w=Nav.walker(e.out.slice().reverse());e.phase="back";return;}
  if(v.cost)S.houses[s.h].funds-=v.cost;
  e.phase="stay";e.until=S.min+(v.dur||30);
  say(nameOf(s)+" reached the "+v.name);
  if(h){try{r=h(s,e.then,ctl);}catch(err){r=null;}if(r&&r.stay>=0)e.until=S.min+r.stay;if(r&&r.text)say(r.text);}}
 function stay(s,S,e,d){var c=getCity(),v=venueOf(c,e.venue),k,t,j,q,r;
  if(v){for(k in (v.fx||{}))s.needs[k]=clamp(s.needs[k]+v.fx[k]*d,0,100);
   if(v.skill&&s.skill[v.skill]!==undefined)s.skill[v.skill]=Math.min(10,s.skill[v.skill]+.011*d*mult(s,v.skill));
   for(j=0;j<S.sims.length;j++){q=S.sims[j];if(q.id>s.id&&q.errand&&q.errand.phase==="stay"&&q.errand.venue===e.venue){r=Sim.rel(s.id,q.id);if(r.f<60)r.f=Math.min(60,r.f+.02*d);}}}
  if(S.min>=e.until){
   if(v&&v.mood){t=v.mood;for(j=0;j<s.moodlets.length;j++)if(s.moodlets[j].t===t[0]){s.moodlets[j].left=t[2];t=null;break;}if(t)s.moodlets.push({t:t[0],v:t[1],left:t[2]});}
   e.w=Nav.walker(e.out.slice().reverse());e.phase="back";}}
 function advance(s,S,e,d){var k,crit=false,prev;
  if(e.phase!=="back"){for(k in s.needs)if(s.needs[k]<CRIT)crit=true;if(crit){say(nameOf(s)+" turned back: too worn out");if(e.phase==="out")turnAround(e);else{e.w=Nav.walker(e.out.slice().reverse());e.phase="back";}}}
  if(e.phase==="out"||e.phase==="back"){prev=[e.w.x,e.w.z];Nav.step(e.w,d*SPEED*sc);setPos(s,e.w.x,e.w.z,prev);
   if(e.w.done){if(e.phase==="out")arrive(s,S,e);else finish(s,S,e);}}
  else if(e.phase==="stay")stay(s,S,e,d);}
 function step(s,S){var e=s.errand,dm=S.min-e.last,d;e.last=S.min;if(!(dm>0))return;
  while(dm>1e-9&&s.errand){d=Math.min(CHUNK,dm);dm-=d;advance(s,S,s.errand,d);}}
 function recover(s,S){var W=Sim.W,H=Sim.H,f;s.chat=null;s.path=[];
  if(s.px<0||s.py<0||s.px>=W||s.py>=H){f=nearestFree(Math.floor(clamp(s.px,0,W-1)),Math.floor(clamp(s.py,0,W-1)));s.px=f[0]+.5;s.py=f[1]+.5;}}
 function away(S){var n=0,i;S=S||Sim.state();for(i=0;i<S.sims.length;i++)if(S.sims[i].errand)n++;return n;}
 function pick(s,S,c){var best=null,bs=MIN_SCORE,i,v,len,sc2,k,gain,eta,b=Math.floor(S.min/30);
  for(i=0;i<c.venues.length;i++){v=c.venues[i];if(v.work)continue;len=roadLen(c,v);if(len===null)continue;eta=S.min+len/(SPEED*sc);if(closedWhy(s,v,eta))continue;
   if(v.cost&&S.houses[s.h].funds<v.cost+25)continue;
   sc2=0;for(k in (v.fx||{})){gain=Math.min(v.fx[k]*(v.dur||30),100-s.needs[k]);if(gain>0)sc2+=gain/100*urg(s.needs[k]);}
   if(v.skill&&s.skill[v.skill]!==undefined)sc2+=.1*(10-s.skill[v.skill])/10;
   sc2+=(hs(S.seed+":"+b+":"+s.id+":"+v.id)%100)/1000-len/6000;
   if(sc2>bs){bs=sc2;best=v;}}
  return best;}
 function autoTick(S){var b=Math.floor(S.min/30),c=getCity(),h=(S.min%1440)/60,wd=S.day%7<5,i,s,k,ok,v,n;
  if(!(b>(S.errandBucket||0)))return;S.errandBucket=b;
  if(!c||!c.ok||!getV()||h<9||h>=21||(wd&&h>=8&&h<17))return;
  n=away(S);
  for(i=0;i<S.sims.length&&n<maxOut;i++){s=S.sims[i];
   if(!s.free||s.chat||s.errand||S.min<(s.errandNext||0)||s.queue.length||(s.act&&!s.act.auto))continue;
   ok=true;for(k in s.needs)if(s.needs[k]<MIN_NEED)ok=false;if(!ok)continue;
   if(hs(S.seed+":"+b+":"+s.id)%100>=CHANCE)continue;
   v=pick(s,S,c);if(!v)continue;
   if(go(s.id,v.id,{kind:"auto"}).ok)n++;}}
 function tick(){var S=Sim.state(),i,s;if(!S)return;
  for(i=0;i<S.sims.length;i++){s=S.sims[i];
   if(s.chat&&s.chat.errand&&!s.errand){recover(s,S);continue;}
   if(s.errand)step(s,S);}
  if(auto)autoTick(S);}
 function recall(id){var s=Sim.simBy(id),e=s&&s.errand;if(!e||e.phase==="back")return {ok:false,reason:"Not away"};
  if(e.phase==="out")turnAround(e);else{e.w=Nav.walker(e.out.slice().reverse());e.phase="back";}say(nameOf(s)+" was called home");return {ok:true};}
 function status(id){var s=Sim.simBy(id),e=s&&s.errand;return e?{phase:e.phase,venue:e.venue,eta:e.eta,until:e.until,then:e.then}:null;}
 function venues(){var c=getCity();return c&&c.ok?c.venues.map(function(v){return {id:v.id,name:v.name,open:v.open||null,cost:v.cost||0,dur:v.dur||30,work:!!v.work};}):[];}
 function on(kind,fn){if(typeof fn==="function")handlers[kind]=fn;else delete handlers[kind];}
 ctl={go:go,recall:recall,status:status,venues:venues,on:on,tick:tick,away:away};
 return ctl;}
function install(root){root=root||(typeof window!=="undefined"?window:typeof self!=="undefined"?self:this);
 var search=(root.location&&root.location.search)||"",api=root.CityAPI,layer=root.LotsCity,V=null,ctl;
 function warn(t){try{root.console.warn("errands: "+t);}catch(e){}}
 if(!/[?&]game=on\b/.test(search)||!/[?&]errands=on\b/.test(search))return null;
 if(!api||typeof api.onTick!=="function"||typeof api.onFrame!=="function"||!layer||!root.LotsNav||!root.LotsSim){warn("needs the city API, the Lots layer, nav.js and sim.js; errands off");return null;}
 ctl=create({Sim:root.LotsSim,Nav:root.LotsNav,layer:layer,getV:function(){return V;},exit:function(s){var T=root.LotsTransitInstance;return T&&T.active()?T.exitFor(s):null;},free:function(s){var T=root.LotsTransitInstance;return !!(s.chat&&s.chat.transit&&T&&T.active()&&T.cancel(s));},auto:true});
 if(!ctl){warn("could not start; errands off");return null;}
 api.onFrame("lots-errands",function(c){if(c&&c.V&&c.V.length)V=c.V;});
 api.onTick("lots-errands",function(){try{ctl.tick();}catch(e){warn(e&&e.message?e.message:String(e));}});
 root.LotsErrandsInstance=ctl;try{root.console.info("errands: on; sims may leave the quarter by the south gate");}catch(e){}
 return ctl;}
return {create:create,install:install,VENUE_FOR:VENUE_FOR};
});
