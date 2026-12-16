/* world/lots/regions.js: splits the Lots grid into regions (seven homes and seven zones) and gives each region its own place in the city, so the Lots world is not one fenced quarter.
   Pure logic: no DOM, no network, no storage, no randomness. The same Sim tables, anchors and obstacles give the same placement. Loads as window.LotsRegions and with require() in Node.
   WHY: sim.js runs on one 48x42 tile grid and layer.js draws it with one linear tile-to-world map, so every home, the cafe, the gym and the workplaces stand together in one quarter far from the kernel houses.
   Here the grid stays as the sim's abstract map, but each region (a home, or a zone such as the Cafe or the Research Lab) gets its own world origin: a home beside its kernel house, a zone beside a city venue.
   REGIONS: home i covers its 7x6 floor plus the wall row and column and one door row on the south side. A zone covers its own rectangle plus one door row on the south side. No two regions overlap. Tiles outside every region are open ground that sims do not walk on.
   PLACE: place(anchors, obstacles, bounds) puts every region as close to its anchor as it can, on a ring search around the anchor, without overlapping an obstacle (a city building rectangle), another region, or the bounds. It is all or nothing: if one region cannot be placed nothing is placed, toWorld keeps the old linear map, and report().reason says which region failed.
   TILE <-> WORLD: toWorld(tx,ty) uses the region that owns the tile; a tile in no region (or before a successful place) uses opts.legacy, the old linear map. toTile(x,z) is the inverse and returns null where no region stands.
   API: create({Sim, scale, legacy}) -> {regions, regionAt, inside, mask, doorTile, place, placed, origin, toWorld, toTile, report}; anchorsFrom(Sim, houses, venues) builds the anchors; defs(Sim) lists the regions.
   Tests: node --test tools/world_game/lots-regions.test.js */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.LotsRegions=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var SCALE=1.2,MARGIN=1.5,STEP=3,RINGS=30,ANGLES=16;
var ZONE_VENUE={"Cafe":"market","Park":"plaza","Gym":"briefing","Library":"research","Research Lab":"research","Studio":"gallery","Market":"market"};
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function defs(Sim){var out=[];
 Sim.HPOS.forEach(function(p,i){out.push({id:"home"+i,kind:"home",index:i,name:Sim.CAST[i].n,tx:p[0]-1,ty:p[1]-1,tw:9,th:8});});
 Sim.ZONES.forEach(function(z,i){out.push({id:"zone"+i,kind:"zone",index:i,name:z.n,tx:z.x,ty:z.y,tw:z.w,th:z.h+1});});
 return out;}
function anchorsFrom(Sim,houses,venues){var a={},miss=[];
 Sim.HPOS.forEach(function(p,i){var h=houses&&houses[i];if(h&&isFinite(h.x)&&isFinite(h.z))a["home"+i]={x:h.x,z:h.z};else miss.push("home"+i);});
 Sim.ZONES.forEach(function(z,i){var v=venues&&venues[ZONE_VENUE[z.n]];if(v&&isFinite(v.x)&&isFinite(v.z))a["zone"+i]={x:v.x,z:v.z};else miss.push("zone"+i);});
 return {anchors:a,missing:miss};}
function boxOf(w,d,cx,cz,m){return {x0:cx-w/2-m,x1:cx+w/2+m,z0:cz-d/2-m,z1:cz+d/2+m};}
function hit(a,b){return a.x0<b.x1&&b.x0<a.x1&&a.z0<b.z1&&b.z0<a.z1;}
function create(o){
 o=o||{};
 var Sim=o.Sim,S=o.scale>0?o.scale:SCALE,regs,W,H,lookup,i,x,y,r,pos=null,why="not placed yet",failed=[];
 if(!Sim||!Sim.HPOS||!Sim.ZONES||!Sim.CAST||!(Sim.W>0)||!(Sim.H>0))return null;
 W=Sim.W;H=Sim.H;regs=defs(Sim);lookup=new Int8Array(W*H).fill(-1);
 for(i=0;i<regs.length;i++){r=regs[i];
  for(y=r.ty;y<r.ty+r.th;y++)for(x=r.tx;x<r.tx+r.tw;x++){
   if(x<0||y<0||x>=W||y>=H)return null;
   if(lookup[y*W+x]!==-1)return null;
   lookup[y*W+x]=i;}}
 var legacy=typeof o.legacy==="function"?o.legacy:function(tx,ty){return [(tx-W/2)*S,(ty-H/2)*S];};
 function idx(tx,ty){var ix=Math.floor(tx),iy=Math.floor(ty);if(ix<0||iy<0||ix>=W||iy>=H)return -1;return lookup[iy*W+ix];}
 function regionAt(tx,ty){var k=idx(tx,ty);return k<0?null:regs[k];}
 function inside(tx,ty){return idx(tx,ty)>=0;}
 function mask(){return function(tx,ty){return idx(tx,ty)<0;};}
 function byId(id){var k;for(k=0;k<regs.length;k++)if(regs[k].id===id)return regs[k];return null;}
 function origin(id){return pos&&pos[id]?{x:pos[id].x,z:pos[id].z}:null;}
 function placed(){return !!pos;}
 function toWorld(tx,ty){var k=idx(tx,ty),p;if(!pos||k<0)return legacy(tx,ty);r=regs[k];p=pos[r.id];return [p.x+(tx-r.tx)*S,p.z+(ty-r.ty)*S];}
 function toTile(x,z){var k,p,w,d;if(!pos)return null;
  for(k=0;k<regs.length;k++){p=pos[regs[k].id];w=regs[k].tw*S;d=regs[k].th*S;
   if(x>=p.x&&x<p.x+w&&z>=p.z&&z<p.z+d)return [regs[k].tx+(x-p.x)/S,regs[k].ty+(z-p.z)/S];}
  return null;}
 function doorTile(id,free){var g=byId(id),row,c,dx,k,tx,ty,ok=typeof free==="function"?free:function(){return true;};
  if(!g)return null;
  for(row=g.ty+g.th-1;row>=g.ty;row--){c=g.tx+Math.floor(g.tw/2);
   for(k=0;k<g.tw;k++){dx=(k%2?1:-1)*Math.ceil(k/2);tx=c+dx;ty=row;if(tx<g.tx||tx>=g.tx+g.tw)continue;if(ok(tx,ty))return [tx,ty];}}
  return null;}
 function place(anchors,obstacles,bounds){var got={},taken=[],obs=[],lim=bounds>0?bounds:150,k,j,a,n,ang,cx,cz,b,ok,rg;failed=[];
  (obstacles||[]).forEach(function(q){if(q&&isFinite(q.x)&&isFinite(q.z)&&q.w>0&&q.d>0)obs.push(boxOf(q.w,q.d,q.x,q.z,0));});
  for(k=0;k<regs.length;k++){rg=regs[k];a=anchors&&anchors[rg.id];
   if(!a||!isFinite(a.x)||!isFinite(a.z)){failed.push(rg.id);continue;}
   ok=false;
   for(n=0;n<=RINGS&&!ok;n++){
    for(j=0;j<(n?ANGLES:1)&&!ok;j++){ang=n?2*Math.PI*j/ANGLES:0;cx=a.x+Math.cos(ang)*n*STEP;cz=a.z+Math.sin(ang)*n*STEP;
     if(Math.abs(cx)+rg.tw*S/2>lim||Math.abs(cz)+rg.th*S/2>lim)continue;
     b=boxOf(rg.tw*S,rg.th*S,cx,cz,MARGIN);
     if(obs.some(function(q){return hit(b,q);})||taken.some(function(q){return hit(b,q);}))continue;
     taken.push(b);got[rg.id]={x:cx-rg.tw*S/2,z:cz-rg.th*S/2};ok=true;}}
   if(!ok)failed.push(rg.id);}
  if(failed.length){pos=null;why="could not place: "+failed.join(", ");return report();}
  pos=got;why="";return report();}
 function report(){return {ok:!!pos,placed:pos?regs.length:0,regions:regs.length,reason:pos?"":why,failed:failed.slice()};}
 return {regions:regs,regionAt:regionAt,inside:inside,mask:mask,doorTile:doorTile,place:place,placed:placed,origin:origin,toWorld:toWorld,toTile:toTile,report:report,scale:S};}
return {SCALE:SCALE,ZONE_VENUE:ZONE_VENUE,defs:defs,create:create,anchorsFrom:anchorsFrom};
});
