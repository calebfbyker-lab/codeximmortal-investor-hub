/* world/lots/nav.js: road-graph navigation for the Lots sims' city errands. Pure logic: no DOM, no WebGL, no network, no storage, no randomness.
   It works on the same vertex array the city already builds (city-agents.js, `V`): each vertex is {x,z,a:[[neighbourIndex,length],...]} in world units, links are symmetric and weighted by straight-line length.
   It never owns that array: road() and link() append to it in place, so the registry figures and the sims share one road network.
   API: nearest(V,x,z), addVertex(V,x,z), link(V,i,j), road(V,anchor,end,opt), route(V,a,b), points(V,ids), length(pts), walker(pts), step(w,d), components(V), reachable(V,a,b).
   A walker is plain data (JSON-safe), so a sim in the middle of an errand can be saved and restored. Same graph + same inputs give the same route (ties break on the lower vertex index).
   Loads as window.LotsNav and with require() in Node. Tests: node --test tools/world_game/lots-nav.test.js */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.LotsNav=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
function dist(ax,az,bx,bz){return Math.sqrt((ax-bx)*(ax-bx)+(az-bz)*(az-bz));}
function nearest(V,x,z){var b=-1,bd=Infinity,i,d;for(i=0;i<V.length;i++){d=(V[i].x-x)*(V[i].x-x)+(V[i].z-z)*(V[i].z-z);if(d<bd){bd=d;b=i;}}return b;}
function addVertex(V,x,z){V.push({x:x,z:z,a:[]});return V.length-1;}
function hasEdge(V,i,j){var a=V[i].a,k;for(k=0;k<a.length;k++)if(a[k][0]===j)return true;return false;}
function link(V,i,j){if(i===j||!V[i]||!V[j]||hasEdge(V,i,j))return false;var d=dist(V[i].x,V[i].z,V[j].x,V[j].z);V[i].a.push([j,d]);V[j].a.push([i,d]);return true;}
/* road: lay a straight chain of vertices from an existing vertex (anchor: index, or {x,z} to snap to the nearest vertex) to the point `end`, spaced about opt.step units (default 4).
   The first new vertex links to the anchor. opt.maxSnap (default 40) refuses to snap to a vertex that is farther than that from a point anchor. Returns {ids:[new vertex indices], anchor:index} or null. */
function road(V,anchor,end,opt){opt=opt||{};var step=opt.step>0?opt.step:4,a=typeof anchor==="number"?anchor:nearest(V,anchor.x,anchor.z);
 if(a<0||!V[a])return null;if(typeof anchor!=="number"&&dist(V[a].x,V[a].z,anchor.x,anchor.z)>(opt.maxSnap===undefined?40:opt.maxSnap))return null;
 var sx=V[a].x,sz=V[a].z,len=dist(sx,sz,end.x,end.z),n=Math.max(1,Math.round(len/step)),ids=[],prev=a,k,id;
 for(k=1;k<=n;k++){var t=k/n;id=addVertex(V,sx+(end.x-sx)*t,sz+(end.z-sz)*t);link(V,prev,id);ids.push(id);prev=id;}
 return {ids:ids,anchor:a};}
/* binary min-heap of [priority, vertex]; ties break on the lower vertex so routes do not depend on insertion order */
function heap(){var h=[];function lt(a,b){return a[0]<b[0]||(a[0]===b[0]&&a[1]<b[1]);}
 return {size:function(){return h.length;},push:function(x){h.push(x);var i=h.length-1,p;while(i>0){p=(i-1)>>1;if(!lt(h[i],h[p]))break;var t=h[i];h[i]=h[p];h[p]=t;i=p;}},
  pop:function(){var top=h[0],last=h.pop();if(h.length){h[0]=last;var i=0,n=h.length;for(;;){var l=2*i+1,r=l+1,m=i;if(l<n&&lt(h[l],h[m]))m=l;if(r<n&&lt(h[r],h[m]))m=r;if(m===i)break;var t=h[i];h[i]=h[m];h[m]=t;i=m;}}return top;}};}
/* route: A* over V from vertex a to vertex b with a straight-line heuristic (admissible because every link is weighted by its straight-line length). Returns vertex indices from a to b, or null when b cannot be reached. */
function route(V,a,b){if(!V[a]||!V[b])return null;if(a===b)return [a];var g={},from={},closed={},H=heap(),tx=V[b].x,tz=V[b].z;
 function hf(i){return dist(V[i].x,V[i].z,tx,tz);}
 g[a]=0;H.push([hf(a),a]);
 while(H.size()){var top=H.pop(),u=top[1];if(closed[u])continue;if(u===b){var p=[u];while(from[p[0]]!==undefined)p.unshift(from[p[0]]);return p;}
  closed[u]=1;var ed=V[u].a,k;for(k=0;k<ed.length;k++){var v=ed[k][0],w=g[u]+ed[k][1];if(closed[v])continue;if(g[v]===undefined||w<g[v]-1e-12){g[v]=w;from[v]=u;H.push([w+hf(v),v]);}}}
 return null;}
function points(V,ids){return ids.map(function(i){return [V[i].x,V[i].z];});}
function length(pts){var s=0,i;for(i=1;i<pts.length;i++)s+=dist(pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1]);return s;}
/* components: number of connected pieces (1 means every vertex can reach every other) */
function components(V){var seen=new Uint8Array(V.length),c=0,i;for(i=0;i<V.length;i++){if(seen[i])continue;c++;var st=[i];seen[i]=1;while(st.length){var u=st.pop(),ed=V[u].a,k;for(k=0;k<ed.length;k++)if(!seen[ed[k][0]]){seen[ed[k][0]]=1;st.push(ed[k][0]);}}}return c;}
function reachable(V,a,b){return route(V,a,b)!==null;}
/* walker: plain data that moves along a polyline at a given distance per step. step(w,d) advances by d world units, sets x, z, yaw (atan2(dx,dz), the city's convention) and done. */
function walker(pts){var seg=[],tot=0,i;for(i=1;i<pts.length;i++){var l=dist(pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1]);seg.push(l);tot+=l;}
 return {pts:pts,seg:seg,i:0,off:0,total:tot,done:pts.length<2,x:pts.length?pts[0][0]:0,z:pts.length?pts[0][1]:0,yaw:0};}
function step(w,d){if(w.done||!(d>0))return w;
 while(d>0&&w.i<w.seg.length){var rem=w.seg[w.i]-w.off;if(d>=rem){d-=rem;w.i++;w.off=0;}else{w.off+=d;d=0;}}
 if(w.i>=w.seg.length){var e=w.pts[w.pts.length-1];w.x=e[0];w.z=e[1];w.done=true;return w;}
 var p=w.pts[w.i],q=w.pts[w.i+1],l=w.seg[w.i],t=l>0?w.off/l:1;w.x=p[0]+(q[0]-p[0])*t;w.z=p[1]+(q[1]-p[1])*t;
 if(l>0)w.yaw=Math.atan2(q[0]-p[0],q[1]-p[1]);return w;}
return {dist:dist,nearest:nearest,addVertex:addVertex,link:link,road:road,route:route,points:points,length:length,components:components,reachable:reachable,walker:walker,step:step};
});
