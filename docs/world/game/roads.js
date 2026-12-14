/* world/game/roads.js: new roads for the game layer, on top of the roads the classic city already has. Pure code: no DOM, no WebGL, no storage, no network.
   WHAT THE CITY ALREADY HAS (read from docs/city.js): a ring road of radius 12 to 16 around the ziggurat, and one 4-wide spoke from the ring (radius 16) to the near edge of each district.
   WHAT WAS MISSING: nothing reaches the far side of a district where the game houses stand, nothing joins one district to the next, and nothing touches the Game quarter.
   WHAT THIS ADDS (all drawn by the game layer and marked simulation, none of it canon):
   belt   one road around the city that passes a gate just outside the far edge of every district, so any district can be reached from any other without crossing a building.
   link   up to eight roads, at most one per 45 degree sector of the ring, from a point on the ring (radius 16) to the belt: the shortest straight one that is clear, or if a district is in the way a routed one around it.
          A link never ends within 6 units of another and never enters the plaza (radius 15.5).
          A sector with no room is listed in skippedGaps; build fails if fewer than 3 links fit.
   stub   a short piece from each gate to the edge of its district.
   spur   a road from the gate of a house's district to the edge of that house's pad.
   quarter a short road from the nearest gate to the edge of the Game quarter pad.
   build(opts) takes the districts, the house positions and the quarter, and returns {segments, gates, error}. A segment is {a:[x,z], b:[x,z], kind, layer:"simulation", game}.
   game is true for spur and quarter roads (drawn violet) and false for belt, link and stub roads (drawn dark with a violet edge line).
   Every road keeps its centre line at least 1.7 from every district, house pad and the Game quarter, so a 3-wide road never touches a building, except at the one building a stub, spur or quarter road ends on. The routing is deterministic: no random numbers, no clock.
   If a road cannot be routed it returns error and no segments, so a caller never draws half a network. Not yet seen in a browser. Loads as window.WorldRoads and with require() in Node. */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.WorldRoads=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var ROAD_HALF=1.5,CLEAR=1.7,GATE=1.85,PAD_HALF=4,RING_OUT=16,PLAZA=15.5,BOUND=118,
 QUARTER={x:0,z:-59,hw:8.5,hd:3.5},
 LOTS={x:0,z:-92,hw:28.8,hd:25.2};
function rect(c,h,m){return {x0:c[0]-h[0]-m,x1:c[0]+h[0]+m,z0:c[1]-h[1]-m,z1:c[1]+h[1]+m};}
function hits(a,b,r){var dx=b[0]-a[0],dz=b[1]-a[1],t0=0,t1=1,p=[-dx,dx,-dz,dz],q=[a[0]-r.x0,r.x1-a[0],a[1]-r.z0,r.z1-a[1]],i,t;
 for(i=0;i<4;i++){if(p[i]===0){if(q[i]<=0)return false;}else{t=q[i]/p[i];if(p[i]<0){if(t>t1)return false;if(t>t0)t0=t;}else{if(t<t0)return false;if(t<t1)t1=t;}}}
 return t1-t0>1e-9;}
function inside(p,r){return p[0]>r.x0&&p[0]<r.x1&&p[1]>r.z0&&p[1]<r.z1;}
function clearOf(a,b,rs){var i;for(i=0;i<rs.length;i++)if(hits(a,b,rs[i]))return false;return true;}
function cutsPlaza(a,b){var dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=l<1e-12?0:Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dz)/l));return Math.hypot(a[0]+dx*t,a[1]+dz*t)<PLAZA;}
function vis(a,b,rs){return clearOf(a,b,rs)&&!cutsPlaza(a,b);}
function dRect(p,r){var dx=Math.max(r.x0-p[0],0,p[0]-r.x1),dz=Math.max(r.z0-p[1],0,p[1]-r.z1);return Math.hypot(dx,dz);}
function room(a,b,rs){var m=1e9,i,k,t,p;for(i=0;i<=24;i++){t=i/24;p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];for(k=0;k<rs.length;k++)m=Math.min(m,dRect(p,rs[k]));}return m;}
function reach(u,hx,hz){var a=Math.abs(u[0]),b=Math.abs(u[1]),t=1e9;if(a>1e-6)t=Math.min(t,hx/a);if(b>1e-6)t=Math.min(t,hz/b);return t;}
function corners(rs){var out=[],e=.06;rs.forEach(function(r){[[r.x0-e,r.z0-e],[r.x1+e,r.z0-e],[r.x1+e,r.z1+e],[r.x0-e,r.z1+e]].forEach(function(p){
  if(Math.abs(p[0])>BOUND||Math.abs(p[1])>BOUND)return;if(rs.some(function(r2){return inside(p,r2);}))return;out.push(p);});});return out;}
function route(a,b,rs,cn){var N=[a,b].concat(cn),n=N.length,dist=[],prev=[],done=[],i,j,u,best,w;
 for(i=0;i<n;i++){dist.push(1e18);prev.push(-1);done.push(false);}dist[0]=0;
 for(;;){u=-1;best=1e18;for(i=0;i<n;i++)if(!done[i]&&dist[i]<best){best=dist[i];u=i;}
  if(u<0||u===1)break;done[u]=true;
  for(j=0;j<n;j++){if(done[j]||j===u)continue;w=Math.hypot(N[u][0]-N[j][0],N[u][1]-N[j][1]);if(dist[u]+w<dist[j]-1e-9&&vis(N[u],N[j],rs)){dist[j]=dist[u]+w;prev[j]=u;}}}
 if(dist[1]>=1e18)return null;var path=[],k=1;while(k>=0){path.push(N[k]);k=prev[k];}return path.reverse();}
function nearest(p,a,b){var dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=l<1e-12?0:Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l));return [a[0]+dx*t,a[1]+dz*t];}
function clampTo(p,c,h){return [Math.max(c[0]-h,Math.min(c[0]+h,p[0])),Math.max(c[1]-h,Math.min(c[1]+h,p[1]))];}
function seg(a,b,kind,game){return {a:[+a[0].toFixed(3),+a[1].toFixed(3)],b:[+b[0].toFixed(3),+b[1].toFixed(3)],kind:kind,layer:"simulation",game:!!game};}
function fail(msg){return {segments:[],gates:{},error:msg};}
function build(o){o=o||{};
 var dist=o.dist||{},half=o.half,houses=o.houses||[],q=o.quarter||QUARTER,keys=Object.keys(dist).sort(),segs=[],gates={},rs=[],edge={},i,k,d,u,len,hh,t,g,ang,order,belt=[],r,nrm,cn,links=0,skipped=[],taken=[];
 if(typeof half!=="function")return fail("build needs a half(key) function");
 if(!keys.length)return fail("build needs at least one district");
 keys.forEach(function(key){d=dist[key];hh=half(key);len=Math.hypot(d.c[0],d.c[1]);u=[d.c[0]/len,d.c[1]/len];t=reach(u,hh[0],hh[1]);
  edge[key]=[d.c[0]+u[0]*t,d.c[1]+u[1]*t];nrm=(Math.abs(u[0])>1e-6&&hh[0]/Math.abs(u[0])<=(Math.abs(u[1])>1e-6?hh[1]/Math.abs(u[1]):1e9))?[u[0]>0?1:-1,0]:[0,u[1]>0?1:-1];
  gates[key]=[edge[key][0]+nrm[0]*GATE,edge[key][1]+nrm[1]*GATE];rs.push(rect(d.c,hh,CLEAR));});
 rs.push(rect([q.x,q.z],[q.hw,q.hd],CLEAR));rs.push(rect([LOTS.x,LOTS.z],[LOTS.hw,LOTS.hd],CLEAR));
 houses.forEach(function(h){rs.push(rect([h.x,h.z],[PAD_HALF,PAD_HALF],CLEAR));});
 for(i=0;i<keys.length;i++)if(rs.some(function(r2){return inside(gates[keys[i]],r2);}))return fail("the gate of "+keys[i]+" falls inside a building");
 cn=corners(rs);order=keys.slice().sort(function(a,b){return Math.atan2(gates[a][1],gates[a][0])-Math.atan2(gates[b][1],gates[b][0]);});
 for(i=0;i<order.length;i++){r=route(gates[order[i]],gates[order[(i+1)%order.length]],rs,cn);
  if(!r)return fail("no belt route from "+order[i]+" to "+order[(i+1)%order.length]);
  belt=belt.length?belt.concat(r.slice(1)):r.slice();
  for(k=0;k+1<r.length;k++)segs.push(seg(r[k],r[k+1],"belt",false));}
 for(i=0;i<8;i++){var best=null,bl=0,deg,p0,p1,l2,via=null,vl=1e18,pl,m;
  for(deg=i*45;deg<i*45+45;deg+=3){ang=deg*Math.PI/180;p0=[Math.cos(ang)*RING_OUT,Math.sin(ang)*RING_OUT];
   for(k=0;k+1<belt.length;k++){p1=nearest(p0,belt[k],belt[k+1]);l2=Math.hypot(p1[0]-p0[0],p1[1]-p0[1]);if(l2<4||!vis(p0,p1,rs))continue;
    if(taken.some(function(q2){return Math.hypot(q2[0]-p1[0],q2[1]-p1[1])<6;}))continue;
    if(best===null||l2<bl-1e-9){bl=l2;best=[p0,p1];}}}
  if(best){segs.push(seg(best[0],best[1],"link",false));taken.push(best[1]);links++;continue;}
  ang=(i*45+22.5)*Math.PI/180;p0=[Math.cos(ang)*RING_OUT,Math.sin(ang)*RING_OUT];
  for(k=0;k<belt.length;k++){if(taken.some(function(q2){return Math.hypot(q2[0]-belt[k][0],q2[1]-belt[k][1])<6;}))continue;
   r=route(p0,belt[k],rs,cn);if(!r)continue;pl=0;for(m=0;m+1<r.length;m++)pl+=Math.hypot(r[m+1][0]-r[m][0],r[m+1][1]-r[m][1]);if(pl<vl){vl=pl;via=r;}}
  if(via&&vl<150){for(k=0;k+1<via.length;k++)segs.push(seg(via[k],via[k+1],"link",false));taken.push(via[via.length-1]);links++;}else skipped.push("sector "+i);}
 if(links<3)return fail("only "+links+" link roads fit between the ring and the belt, 3 are needed");
 keys.forEach(function(key){segs.push(seg(gates[key],edge[key],"stub",false));});
 for(i=0;i<houses.length;i++){var h=houses[i],gk=h.district,own=rect([h.x,h.z],[PAD_HALF,PAD_HALF],CLEAR),others;
  if(!gates[gk])return fail("house "+i+" is in an unknown district "+gk);
  g=gates[gk];var tip=clampTo(g,[h.x,h.z],PAD_HALF);others=rs.filter(function(r2){return r2.x0!==own.x0||r2.z0!==own.z0||r2.x1!==own.x1||r2.z1!==own.z1;});
  r=route(g,tip,others,corners(others));if(!r)return fail("the road to house "+i+" would cross a building");
  for(k=0;k+1<r.length;k++)segs.push(seg(r[k],r[k+1],"spur",true));}
 var near=null,nd=1e9;keys.forEach(function(key){var dd=Math.hypot(gates[key][0]-q.x,gates[key][1]-q.z);if(dd<nd){nd=dd;near=key;}});
 var qt=[Math.max(q.x-q.hw,Math.min(q.x+q.hw,gates[near][0])),Math.max(q.z-q.hd,Math.min(q.z+q.hd,gates[near][1]))];
 segs.push(seg(gates[near],qt,"quarter",true));
 return {segments:segs,gates:gates,quarterGate:near,skippedGaps:skipped,error:null};}
function spokeEnd(c,hh){var len=Math.hypot(c[0],c[1]),u=[c[0]/len,c[1]/len],mh=Math.min(hh[0],hh[1]);return [c[0]-u[0]*mh*.9,c[1]-u[1]*mh*.9];}
return {ROAD_HALF:ROAD_HALF,CLEAR:CLEAR,GATE:GATE,PAD_HALF:PAD_HALF,RING_OUT:RING_OUT,QUARTER:QUARTER,LOTS:LOTS,build:build,spokeEnd:spokeEnd,hits:hits,reach:reach};
});
