/* world/lots/transit.js: the transit walker. It lets the Lots sims live in the whole city instead of one fenced quarter.
   Pure logic apart from install(): no DOM, no WebGL, no network, no storage, no randomness. Loads as window.LotsTransit and with require() in Node.
   WHY: sim.js paths on one 48x42 tile grid. regions.js gives each of the 14 regions (seven homes, seven zones) its own place in the city, so a home stands beside its kernel house and the Cafe, Gym, Library,
   Research Lab, Studio and Market stand beside city venues. The grid stays the sim's abstract map; this module is what makes a sim cross from one region to another.
   HOW: with activate(), every tile outside a region is blocked (a sim walks only inside the region it is in), and every tile of a region that touches a region of lower number is blocked too, so two regions that touch on
   the grid (Research Lab, Studio, Market) cannot be walked across. sim.js then fails to path to an object in another region and asks the router hook, which is route(sim, spec, tile) here:
   the sim walks to the door of its region (a grid path), along the city road graph (LotsNav.route) to the door of the target region, steps into it, and the action it wanted is queued again and starts there.
   A new order for a travelling sim (Sim.queueAct with now=true, which the HUD uses for every click) stops the trip first: the sim is put at the door it is nearer to (cancel), so no click ends in "busy".
   STAGGER: a work order from the sim's own schedule (not a click) at 08:00 is held at home for a per-sim time of 0 to 59 minutes (a hash of the sim id), so the city does not empty at one instant.
   MEETUPS: every half hour between 09:00 and 21:00, at most 3 at a time, a free sim with social under 50 may set off for the region of another sim that is not busy (the better friend and a hash decide), and a social action with that sim starts on arrival.
   So work, the cafe, the gym, the library and every other action in another region become a visible trip, for the sim's own free will and for a click alike. sim.js is not edited.
   DOORS: the door tile of a region is regions.doorTile. Its road end is the nearest vertex of the road graph, or a short road laid to it with LotsNav.road (as city-link.js lays the gate road); laid once and kept.
   STATE: a trip lives on the sim as plain JSON (sim.tr = {w, spec, to, name, at, from, last, hold, eta}; sim.xw = [x, z] is the world position while on the road; sim.chat = {with:null, transit:true} marks the sim busy, as errands do),
   so Sim.serialize and Sim.restore keep a sim mid-trip. A busy marker without a trip (an old save, or the module off) is cleared and the sim is put at its home door.
   API: create({Sim, Nav, Reg, getV}) -> {activate, deactivate, active, route, go, etaOf, cancel, exitFor, doorOf, tick, status, away}; install(root) wires it when the address has ?game=on&regions=on.
   Speed is the sim's own walking speed, 0.6 tiles per sim minute. Not browser-tested. Tests: node --test tools/world_game/lots-transit.test.js tools/world_game/lots-transit-interrupt.test.js tools/world_game/lots-transit-social.test.js */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.LotsTransit=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var SPEED=0.6,CHUNK=2.5,STAGGER=60,SOC_MAX=3,SOC_COOL=180,SOC_BELOW=50;
function hs(str){var h=2166136261,i;str=String(str);for(i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function create(o){
 o=o||{};
 var Sim=o.Sim,Nav=o.Nav,R=o.Reg,getV=o.getV,stubs={},on=false,edge=null,ctl,sc;
 if(!Sim||!Nav||!R||typeof getV!=="function"||typeof Sim.grids!=="function"||typeof Sim.state!=="function"||!R.regions||typeof R.regionAt!=="function"||typeof R.doorTile!=="function")return null;
 sc=R.scale;
 function say(t){var S=Sim.state();S.log.unshift({m:S.min,t:t,toast:false});if(S.log.length>80)S.log.pop();}
 function nameOf(s){return Sim.nm?Sim.nm(s):s.id;}
 function buildEdge(){var W=Sim.W,H=Sim.H,x,y,dx,dy,a,b,ia;edge=new Uint8Array(W*H);
  for(y=0;y<H;y++)for(x=0;x<W;x++){a=R.regionAt(x,y);if(!a)continue;ia=R.regions.indexOf(a);
   for(dy=-1;dy<=1;dy++)for(dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;b=R.regionAt(x+dx,y+dy);if(b&&b!==a&&R.regions.indexOf(b)<ia)edge[y*W+x]=1;}}}
 function blocker(blk,W,H){var m=R.mask(),x,y;if(!edge)buildEdge();for(y=0;y<H;y++)for(x=0;x<W;x++)if(m(x,y)||edge[y*W+x])blk[y*W+x]=1;}
 function gridPath(sx,sy,tx,ty){var W=Sim.W,H=Sim.H,blk=Sim.grids().blk,from=new Int32Array(W*H).fill(-2),q=[],head=0,cur,cx,cy,dx,dy,nx,ny,i,p,c;
  sx=Math.max(0,Math.min(W-1,Math.floor(sx)));sy=Math.max(0,Math.min(H-1,Math.floor(sy)));if(tx<0||ty<0||tx>=W||ty>=H)return null;
  from[sy*W+sx]=-1;q.push(sy*W+sx);
  while(head<q.length){cur=q[head++];if(cur===ty*W+tx)break;cx=cur%W;cy=(cur-cx)/W;
   for(dy=-1;dy<=1;dy++)for(dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;nx=cx+dx;ny=cy+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;if(blk[ny*W+nx])continue;
    if(dx&&dy&&(blk[cy*W+nx]||blk[ny*W+cx]))continue;i=ny*W+nx;if(from[i]!==-2)continue;from[i]=cur;q.push(i);}}
  if(from[ty*W+tx]===-2)return null;p=[];c=ty*W+tx;while(c!==-1){p.unshift([c%W,(c-c%W)/W]);c=from[c];}return p;}
 function doorOf(id){var V=getV(),t,w,near,v,d,r;
  if(stubs[id]&&stubs[id].V===V)return stubs[id];
  if(!V||!V.length)return null;
  t=R.doorTile(id,Sim.free);if(!t)return null;
  w=R.toWorld(t[0]+.5,t[1]+.5);near=Nav.nearest(V,w[0],w[1]);if(near<0)return null;
  v=near;d=Nav.dist(V[near].x,V[near].z,w[0],w[1]);
  if(d>1.5){r=Nav.road(V,near,{x:w[0],z:w[1]},{step:3});if(!r||!r.ids.length)return null;v=r.ids[r.ids.length-1];}
  stubs[id]={V:V,tile:t,x:w[0],z:w[1],vertex:v,region:id};return stubs[id];}
 function exitFor(s){var A=R.regionAt(s.px,s.py);return A?doorOf(A.id):null;}
 function label(g){return g.kind==="home"?"home of the "+g.name+" house":g.name;}
 function etaOf(t){var w=t.w,done=0,i;for(i=0;i<w.i;i++)done+=w.seg[i];done+=w.off;return Math.max(0,(w.total-done)/(SPEED*sc))+Math.max(0,t.hold||0);}
 function go(s,sp,B){var S=Sim.state(),V=getV(),A,ea,eb,gp,r,rp,pts,i,hold=0,now,off;
  if(!on||!R.placed()||!V||!B||s.tr||s.errand||s.chat)return false;
  A=R.regionAt(s.px,s.py);if(!A||A.id===B.id)return false;
  ea=doorOf(A.id);eb=doorOf(B.id);if(!ea||!eb)return false;
  gp=gridPath(s.px,s.py,ea.tile[0],ea.tile[1]);if(!gp)return false;
  r=Nav.route(V,ea.vertex,eb.vertex);if(!r)return false;rp=Nav.points(V,r);
  pts=[R.toWorld(s.px,s.py)];
  for(i=1;i<gp.length;i++)pts.push(R.toWorld(gp[i][0]+.5,gp[i][1]+.5));
  pts.push([ea.x,ea.z]);for(i=0;i<rp.length;i++)pts.push(rp[i]);pts.push([eb.x,eb.z]);
  if(sp&&sp.id==="work"&&!sp.manual){now=S.min%1440;off=hs(s.id)%STAGGER;if(now>=480&&now<480+off)hold=480+off-now;}
  Sim.abortAct(s);s.chat={with:null,transit:true};s.path=[[0,0]];s.vx=null;s.vy=null;
  s.xw=[pts[0][0],pts[0][1]];s.tr={w:Nav.walker(pts),spec:sp,to:B.id,name:label(B),at:eb.tile,from:ea.tile,last:S.min,hold:hold,eta:0};
  s.tr.eta=etaOf(s.tr);
  say(nameOf(s)+(hold>0?" will leave for the ":" set off for the ")+label(B));return true;}
 function route(s,sp,u){return go(s,sp,u?R.regionAt(u[0],u[1]):null);}
 function arrive(s){var t=s.tr,sp=t.spec,B=null,k;
  for(k=0;k<R.regions.length;k++)if(R.regions[k].id===t.to)B=R.regions[k];
  s.px=t.at[0]+.5;s.py=t.at[1]+.5;delete s.xw;delete s.tr;s.chat=null;s.path=[];
  say(nameOf(s)+" arrived at the "+(B?label(B):"destination"));
  Sim.queueAct(s,sp,false);}
 function stepOne(s,d){var t=s.tr,px=t.w.x;Nav.step(t.w,d*SPEED*sc);s.xw=[t.w.x,t.w.z];if(t.w.x>px+1e-9)s.face=1;else if(t.w.x<px-1e-9)s.face=-1;if(t.w.done)arrive(s);}
 function recover(s){var t=R.placed()?R.doorTile("home"+s.h,Sim.free):null;s.chat=null;s.path=[];delete s.xw;if(t){s.px=t[0]+.5;s.py=t[1]+.5;}}
 function busyT(q){return q.chat||q.tr||q.errand||(q.act&&(q.act.id==="sleep"||q.act.id==="work"||q.act.id==="social"));}
 function socialTick(S){var b=Math.floor(S.min/30),h=(S.min%1440)/60,i,j,s,q,best,bs,v,n=0,A,B;
  if(!(b>(S.tsoc||0)))return;S.tsoc=b;if(h<9||h>=21)return;
  for(i=0;i<S.sims.length;i++)if(S.sims[i].tr)n++;
  for(i=0;i<S.sims.length&&n<SOC_MAX;i++){s=S.sims[i];
   if(!s.free||s.chat||s.tr||s.errand||(s.queue&&s.queue.length)||!s.needs||s.needs.social>=SOC_BELOW||S.min<(s.tnext||0))continue;
   if(s.act&&!(s.act.auto&&s.act.id!=="sleep"&&s.act.id!=="social"&&s.act.id!=="work"))continue;
   A=R.regionAt(s.px,s.py);if(!A)continue;best=null;bs=-1;
   for(j=0;j<S.sims.length;j++){q=S.sims[j];if(q.id===s.id||busyT(q))continue;B=R.regionAt(q.px,q.py);if(!B||B.id===A.id)continue;
    v=(Sim.rel?Sim.rel(s.id,q.id).f:0)/100+(hs((S.seed||0)+":"+b+":"+s.id+":"+q.id)%100)/300;if(v>bs){bs=v;best=q;}}
   if(best&&go(s,{id:"social",soc:"chat",target:best.id},R.regionAt(best.px,best.py))){n++;s.tnext=S.min+SOC_COOL;}}}
 function tick(){var S=Sim.state(),i,s,t,dm,d,h;if(!S)return;
  for(i=0;i<S.sims.length;i++){s=S.sims[i];
   if(s.chat&&s.chat.transit&&!s.tr){recover(s);continue;}
   if(!s.tr)continue;
   t=s.tr;dm=S.min-t.last;t.last=S.min;if(!(dm>0))continue;
   if(t.hold>0){h=Math.min(t.hold,dm);t.hold-=h;dm-=h;}
   while(dm>1e-9&&s.tr){d=Math.min(CHUNK,dm);dm-=d;stepOne(s,d);}
   if(s.tr)s.tr.eta=etaOf(s.tr);}
  if(on)socialTick(S);}
 function cancel(s){var t=s&&s.tr,w,done=0,i,at;if(!t)return false;
  w=t.w;for(i=0;i<w.i;i++)done+=w.seg[i];done+=w.off;at=done/(w.total||1)>0.5?t.at:(t.from||t.at);
  s.px=at[0]+.5;s.py=at[1]+.5;delete s.xw;delete s.tr;s.chat=null;s.path=[];
  say(nameOf(s)+" stopped travelling for a new order");return true;}
 function wrap(){var base=Sim.queueAct.__orig||Sim.queueAct;
  function q(s,sp,now){var sim=typeof s==="string"?Sim.simBy(s):s;if(now&&sp&&typeof sp==="object")sp.manual=true;if(now&&sim&&sim.tr)cancel(sim);return base.call(Sim,s,sp,now);}
  q.__orig=base;Sim.queueAct=q;}
 function unwrap(){if(Sim.queueAct&&Sim.queueAct.__orig)Sim.queueAct=Sim.queueAct.__orig;}
 function activate(){var S=Sim.state(),i,s,t;if(!R.placed())return false;on=true;edge=null;stubs={};
  Sim.setBlocker(blocker);Sim.setRouter(route);wrap();
  for(i=0;S&&i<S.sims.length;i++){s=S.sims[i];if(!s.tr&&!s.errand&&!R.inside(s.px,s.py)){t=R.doorTile("home"+s.h,Sim.free);if(t){s.px=t[0]+.5;s.py=t[1]+.5;s.path=[];}}}
  return true;}
 function deactivate(){on=false;unwrap();Sim.setBlocker(null);Sim.setRouter(null);}
 function status(id){var s=Sim.simBy(id);return s&&s.tr?{to:s.tr.to,at:s.tr.at}:null;}
 function away(){var S=Sim.state(),n=0,i;for(i=0;S&&i<S.sims.length;i++)if(S.sims[i].tr)n++;return n;}
 ctl={activate:activate,deactivate:deactivate,active:function(){return on&&R.placed();},route:route,go:go,etaOf:etaOf,cancel:cancel,exitFor:exitFor,doorOf:doorOf,tick:tick,status:status,away:away};
 return ctl;}
function install(root){root=root||(typeof window!=="undefined"?window:typeof self!=="undefined"?self:this);
 var search=(root.location&&root.location.search)||"",api=root.CityAPI,layer=root.LotsCity,Sim=root.LotsSim,Nav=root.LotsNav,Rg=root.LotsRegions,V=null,frames=0,done=false;
 function warn(t){try{root.console.warn("regions: "+t);}catch(e){}}
 if(!/[?&]game=on\b/.test(search)||!/[?&]regions=on\b/.test(search))return null;
 if(!api||typeof api.onFrame!=="function"||typeof api.onTick!=="function"||!layer||!Sim||!Nav||!Rg||typeof layer.setRegions!=="function"){warn("needs the city API, the Lots layer with regions support, sim.js, nav.js and regions.js; regions off");return null;}
 function finish(){done=true;if(typeof api.off==="function")api.off("lots-transit");}
 function start(){var G=root.WorldGame3D,houses=[],obstacles=[],venues={},A,Rn,rep,ctl;
  try{if(G&&typeof G.layout==="function")houses=G.layout(7,G.plotFrom(""))||[];}catch(e){}
  (layer.city.venues||[]).forEach(function(v){venues[v.id]={x:v.x,z:v.z};});
  A=Rg.anchorsFrom(Sim,houses,venues);if(A.missing.length){warn("off: no place to anchor "+A.missing.join(", "));return;}
  try{if(root.WorldLayout&&root.NODES){((root.WorldLayout.layout(root.NODES)||{}).placed||[]).forEach(function(q){obstacles.push({x:q.x,z:q.z,w:q.w||5,d:q.d3||q.w||5});});}}catch(e){}
  houses.forEach(function(h){obstacles.push({x:h.x,z:h.z,w:h.w||9,d:h.d||h.w||9});});
  try{if(G&&G.SITES)Object.keys(G.SITES).forEach(function(k){var q=G.SITES[k];if(q&&isFinite(q.x)&&isFinite(q.z))obstacles.push({x:q.x,z:q.z,w:2*(q.hw||3),d:2*(q.hd||3)});});}catch(e){}
  Rn=Rg.create({Sim:Sim,scale:layer.scale,legacy:layer.linear});if(!Rn){warn("off: the region table does not fit the Lots grid");return;}
  rep=Rn.place(A.anchors,obstacles,150);if(!rep.ok){warn("off: "+rep.reason);return;}
  ctl=create({Sim:Sim,Nav:Nav,Reg:Rn,getV:function(){return V;}});if(!ctl){warn("off: could not start");return;}
  layer.setRegions(Rn);ctl.activate();root.LotsTransitInstance=ctl;
  api.onTick("lots-transit",function(){try{ctl.tick();}catch(e){warn(e&&e.message?e.message:String(e));}});
  try{root.console.info("regions: on; "+rep.placed+" regions placed in the city, sims travel between them by the road graph");}catch(e){}}
 api.onFrame("lots-transit",function(c){
  if(done)return;frames++;if(c&&c.V&&c.V.length)V=c.V;
  if(layer.city&&layer.city.ok===false){warn("off: the city link did not join ("+layer.city.reason+")");finish();return;}
  if(!V||!layer.city){if(frames>1800){warn("off: the city link did not finish");finish();}return;}
  finish();try{start();}catch(e){warn("off: "+(e&&e.message?e.message:String(e)));}});
 return true;}
return {create:create,install:install};
});
