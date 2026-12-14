/* world/game/roadjoin.js: joins the game's road network (world/game/roads.js) into the city's road graph V, the vertex array that world/lots/nav.js works on, so the violet game roads
   are roads the Lots sims and the registry figures can actually walk, and the picture (city3d.js) and the walkable graph are the same roads. Pure code: no DOM, no network, no storage, no randomness.
   join(V,Nav,segments,opt): segments are the {a:[x,z],b:[x,z]} pieces from WorldRoads.build(). Each piece is laid as a chain of vertices about opt.step (4) apart. A chain point that lands within opt.snap (2)
   of an existing vertex reuses it, which makes the junctions where a game road meets a city road. Pieces of the new network that do not touch the city graph are tied to it with the shortest straight link
   between the pieces, at most opt.maxBridge (8) long. All or nothing: on any failure V is cut back to its original length and every link the join made, even one between two city vertices, is taken out again.
   Returns {ok, reason, added, segments, bridges, components}. A second call on the same V returns the first result without adding vertices (a hidden, non-enumerable marker on V).
   Nothing here edits canon. It only appends vertices and links to the shared walking graph. Simulation. Loads as window.WorldRoadJoin and with require() in Node. Tests: node --test tools/world_game/roadjoin.test.js */
(function(root,factory){var a=factory();if(typeof module==="object"&&module.exports)module.exports=a;else root.WorldRoadJoin=a;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var SNAP=2,STEP=4,BRIDGE=8;
function fail(r){return {ok:false,reason:r,added:0,segments:0,bridges:0,components:0};}
function fin(v){return typeof v==="number"&&isFinite(v);}
function undo(V,n,log){var k;V.length=n;V.forEach(function(q){q.a=q.a.filter(function(e){return e[0]<n;});});
 for(k=0;k<log.length;k++){drop(V,log[k][0],log[k][1]);drop(V,log[k][1],log[k][0]);}
 try{delete V.__roadJoin;}catch(e){}}
function drop(V,i,j){var a,k;if(!V[i])return;a=V[i].a;for(k=a.length-1;k>=0;k--)if(a[k][0]===j)a.splice(k,1);}
function ln(V,Nav,i,j,log){if(Nav.link(V,i,j))log.push([i,j]);}
function labels(V){var lab=new Int32Array(V.length).fill(-1),c=0,i,st,u,k,ed;
 for(i=0;i<V.length;i++){if(lab[i]>=0)continue;lab[i]=c;st=[i];
  while(st.length){u=st.pop();ed=V[u].a;for(k=0;k<ed.length;k++)if(lab[ed[k][0]]<0){lab[ed[k][0]]=c;st.push(ed[k][0]);}}c++;}
 return {lab:lab,count:c};}
function vertexAt(V,Nav,x,z,snap){var i=Nav.nearest(V,x,z);if(i>=0&&Nav.dist(V[i].x,V[i].z,x,z)<=snap)return i;return Nav.addVertex(V,x,z);}
function lay(V,Nav,s,step,snap,log){var ax=s.a[0],az=s.a[1],bx=s.b[0],bz=s.b[1],len=Nav.dist(ax,az,bx,bz),n=Math.max(1,Math.ceil(len/step)),prev=vertexAt(V,Nav,ax,az,snap),k,id,t;
 for(k=1;k<=n;k++){t=k/n;id=vertexAt(V,Nav,ax+(bx-ax)*t,az+(bz-az)*t,snap);if(id!==prev)ln(V,Nav,prev,id,log);prev=id;}}
function bridge(V,Nav,before,maxd,log){var made=0,L,i,j,bi,bj,bd,d,main;
 for(;;){L=labels(V);if(L.count===1)return {ok:true,made:made};
  main=L.lab[0];bi=-1;bj=-1;bd=Infinity;
  for(i=before;i<V.length;i++){if(L.lab[i]===main)continue;
   for(j=0;j<V.length;j++){if(L.lab[j]!==main)continue;d=Nav.dist(V[i].x,V[i].z,V[j].x,V[j].z);if(d<bd-1e-9){bd=d;bi=i;bj=j;}}}
  if(bi<0||bd>maxd)return {ok:false,made:made};
  ln(V,Nav,bi,bj,log);made++;}}
function join(V,Nav,segs,o){o=o||{};
 var step=o.step>0?o.step:STEP,snap=o.snap>=0?o.snap:SNAP,maxb=o.maxBridge>0?o.maxBridge:BRIDGE,before,i,s,br,res,log=[];
 if(!Nav||typeof Nav.nearest!=="function"||typeof Nav.addVertex!=="function"||typeof Nav.link!=="function"||typeof Nav.components!=="function"||typeof Nav.dist!=="function")return fail("no nav module");
 if(!Array.isArray(V)||V.length<8)return fail("road graph missing or too small");
 if(V.__roadJoin)return V.__roadJoin;
 if(!Array.isArray(segs)||!segs.length)return fail("no road segments");
 if(Nav.components(V)!==1)return fail("road graph is not connected");
 for(i=0;i<segs.length;i++){s=segs[i];if(!s||!Array.isArray(s.a)||!Array.isArray(s.b)||!fin(s.a[0])||!fin(s.a[1])||!fin(s.b[0])||!fin(s.b[1]))return fail("bad segment "+i);}
 before=V.length;
 for(i=0;i<segs.length;i++)lay(V,Nav,segs[i],step,snap,log);
 br=bridge(V,Nav,before,maxb,log);
 if(!br.ok){undo(V,before,log);return fail("the game roads could not be joined to the city roads");}
 res={ok:true,reason:"",added:V.length-before,segments:segs.length,bridges:br.made,components:1};
 Object.defineProperty(V,"__roadJoin",{value:res,enumerable:false,configurable:true});return res;}
return {SNAP:SNAP,STEP:STEP,BRIDGE:BRIDGE,join:join,labels:labels};
});
