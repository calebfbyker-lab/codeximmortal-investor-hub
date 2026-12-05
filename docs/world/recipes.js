/* world/recipes.js: how each kind of building, tree and piece of ground is built from boxes and prisms. These are the recipes of city.js (tree, palm, column, drape, fins, dentils, zig,
   buildNode and the buildStatic ground) moved out with the same geometry. Pure code: every recipe writes floats into arrays, so it can be tested in Node without WebGL.
   buildNode takes a scene-model object (world/model.js) instead of a graph node. buildSandbox draws a simulated building the way docs/city-sim3d.js does today, into its own array.
   Shadow occluders are collected by a small collector (up to NB boxes, in the order they are built), as city.js does with shadowBox.
   Loads as window.WorldRecipes and with require() in Node. city.js does not use this file yet; the output has not been compared vertex by vertex with city.js. */
(function(root,factory){
 var cjs=(typeof module==="object"&&module.exports),geo=cjs?require("./primitives.js"):root.WorldGeo,sh=cjs?require("./shaders.js"):root.WorldShaders;
 var api=factory(geo,sh);if(cjs)module.exports=api;else root.WorldRecipes=api;})(typeof self!=="undefined"?self:this,function(geo,sh){
"use strict";
var box=geo.box,prism=geo.prism,pyramid=geo.pyramid,boxT=geo.boxT,quad=geo.quad,lineBox=geo.lineBox,lineSeg=geo.lineSeg,mix=geo.mix,sc=geo.sc,rnd=geo.rnd,NB=sh.NB;
var GLASS=[.2,.3,.38],SAND=[.8,.7,.54],SAND2=[.74,.62,.46],FOL=[.14,.34,.12],GOLD=[.95,.72,.26],CONC=[.5,.5,.52],GRASS=[.2,.37,.15],PAVE=[.64,.6,.54],ROAD=[.16,.16,.18];
var VIO=[.42,.3,.62],CAP=[.3,.2,.5],BEACON=[.65,.45,1],PAD=[.74,.62,.46],POST=[.55,.55,.6];
function collector(){var A=new Float32Array(NB*4),H=new Float32Array(NB),n=0;
 return {add:function(x,z,hw,hd,h){if(n>=NB)return;A[n*4]=x;A[n*4+1]=z;A[n*4+2]=hw;A[n*4+3]=hd;H[n]=h;n++;},boxes:A,heights:H,count:function(){return n;}};}
function tree(T,x,y,z,s,fade,sd){var r=rnd(sd||7);box(T,x,y,z,.22*s,1.5*s,.22*s,[.3,.2,.12],[1,0,0,fade]);
 box(T,x,y+1.2*s,z,1.7*s,1.5*s,1.7*s,FOL,[9,r(),0,fade]);box(T,x+.1*s,y+2.3*s,z-.1*s,1.1*s,1.1*s,1.1*s,FOL,[9,r(),0,fade]);}
function palm(T,x,y,z,h,fade,sd){var r=rnd(sd||3),k;box(T,x,y,z,.28,h*.5,.28,[.45,.34,.2],[1,0,0,fade]);box(T,x+.05,y+h*.5,z,.24,h*.5,.24,[.42,.32,.2],[1,0,0,fade]);
 for(k=0;k<7;k++){boxT(T,0,0,1.3,.5,.06,2.6,[.12,.34,.1],[9,r(),0,fade],k*.9,.55,x,y+h,z);}}
function column(T,x,y,z,h,r,fade,sd){prism(T,x,z,r,y,.2,8,SAND2,[1,sd,0,fade]);prism(T,x,z,r*.8,y+.2,h-.6,8,SAND,[1,sd,0,fade]);box(T,x,y+h-.4,z,r*2.7,.4,r*2.7,SAND,[1,sd,0,fade]);}
function drape(T,cx,cz,w,d,ytop,fade,sd){var r=rnd(sd),sides=[[0,1,w],[0,-1,w],[1,0,d],[-1,0,d]],k;
 sides.forEach(function(s){var len=s[2],n=Math.max(3,Math.round(len/1.0)),seg=len/n;for(k=0;k<n;k++){var hh=.9+r()*2.0,off=-len/2+seg*(k+.5);
  var px=s[0]===0?cx+off:cx+s[0]*(w/2+.3),pz=s[0]===0?cz+s[1]*(d/2+.3):cz+off;
  box(T,px,ytop-hh,pz,s[0]===0?seg*.9:.34,hh,s[0]===0?.34:seg*.9,FOL,[9,r(),0,fade]);}});}
function fins(T,cx,cz,w,d,y,h,fade,sd){var k,n=Math.max(2,Math.round(w/2)),m=Math.max(2,Math.round(d/2)),M=[1,sd,0,fade];
 for(k=0;k<=n;k++){var o=-w/2+w*k/n;box(T,cx+o,y,cz+d/2+.07,.3,h,.16,SAND2,M);box(T,cx+o,y,cz-d/2-.07,.3,h,.16,SAND2,M);}
 for(k=0;k<=m;k++){var q=-d/2+d*k/m;box(T,cx+w/2+.07,y,cz+q,.16,h,.3,SAND2,M);box(T,cx-w/2-.07,y,cz+q,.16,h,.3,SAND2,M);}}
function dentils(T,cx,cz,w,d,y,fade,sd){var k,n=Math.max(3,Math.round(w/.9)),m=Math.max(3,Math.round(d/.9)),M=[1,sd,0,fade],hw=w/2+.2,hd=d/2+.2;
 for(k=0;k<n;k++){var o=-w/2+.45+(w-.9)*k/(n-1);box(T,cx+o,y,cz+hd,.3,.22,.3,SAND,M);box(T,cx+o,y,cz-hd,.3,.22,.3,SAND,M);}
 for(k=0;k<m;k++){var q=-d/2+.45+(d-.9)*k/(m-1);box(T,cx+hw,y,cz+q,.3,.22,.3,SAND,M);box(T,cx-hw,y,cz+q,.3,.22,.3,SAND,M);}}
function zig(n,tiers,o){
 var T=o.T,G=o.G,L=o.L,fade=o.fade,ev=n.ev,ghost=o.ghost,unv=o.unv,sim=ev==="simulation",y=o.y0||0,i,seed=n.seed,rgb=o.rgb;
 var col=unv?CONC:mix(GLASS,rgb,.18),litp=unv?0:(n.type==="product"?.85:.55),r=rnd(seed+1);
 for(i=0;i<tiers.length;i++){var t=tiers[i],x=n.x+(t.ox||0),z=n.z+(t.oz||0);
  if(ghost){var gc=mix([1,.8,.35],rgb,.2);box(G,x,y,z,t.w,t.h,t.d,gc,[4,0,0,fade]);lineBox(L,x,y,z,t.w,t.h,t.d,sc(gc,o.dim?.35:1));y+=t.h;continue;}
  var bm=unv?[11,seed,0,fade]:(t.k==="s"?[1,seed,0,fade]:[t.k==="G"?(sim?7:8):(sim?7:0),seed,litp,fade]);
  box(T,x,y,z,t.w,t.h,t.d,unv?CONC:(t.k==="s"?(i%2?SAND2:SAND):col),bm);
  if(!unv&&t.k!=="s"&&t.w>=2.4)fins(T,x,z,t.w,t.d,y,t.h,fade,seed+i);
  if(i===0)o.shadow.add(x,z,t.w/2,t.d/2,t.h+.5);
  if(i===1)o.shadow.add(x,z,t.w/2,t.d/2,o.total);
  y+=t.h;
  if(!unv)dentils(T,x,z,t.w,t.d,y-.22,fade,seed+i);
  box(T,x,y,z,t.w+.5,.28,t.d+.5,unv?CONC:SAND,unv?[11,seed,0,fade]:[1,seed,0,fade]);y+=.28;
  if(!unv){box(T,x,y,z,t.w+.3,.16,t.d+.3,FOL,[9,r(),0,fade]);y+=.16;drape(T,x,z,t.w,t.d,y-.28,fade,seed+i*13);
   if(t.trees){var q;for(q=0;q<t.trees;q++){tree(T,x+(q%2?1:-1)*(t.w/2-.2),y,z+(q<2?1:-1)*(t.d/2-.2),.7,fade,seed+q+i);}}}}
 return y;}
/* One canon building. obj is a scene-model object; ctx = {rgb: district color [r,g,b], dim: bool (filtered out), shadow: collector}; out = {T,G,L} float arrays. */
function buildNode(obj,out,ctx){
 var n={x:obj.x,z:obj.z,seed:obj.seed,H:obj.h,top:obj.topY,type:obj.kind,ev:obj.evidence,d:obj.district};
 var T=out.T,G=out.G,L=out.L,dim=!!ctx.dim,fade=dim?1:0,ev=n.ev,ghost=(ev==="specified"),unv=(ev==="unverified"),H=n.H;
 var o={T:T,G:G,L:L,fade:fade,ghost:ghost,unv:unv,dim:dim,rgb:ctx.rgb,shadow:ctx.shadow},acc=ctx.rgb,t=n.type,y,x=n.x,z=n.z;
 if(t==="repo"){o.total=n.H+8;
  y=zig(n,[{w:7.5,d:7.5,h:3.2,k:"s",trees:2},{w:6,d:6,h:H*.34,k:"g",trees:2},{w:4.6,d:4.6,h:H*.34,k:"g",trees:2},{w:3.2,d:3.2,h:H*.32,k:"g"}],o);
  if(!ghost){if(unv)box(T,x,y,z,2.4,1.4,2.4,CONC,[11,n.seed,0,fade]);else pyramid(T,x,z,3,3,y,2.6,GOLD,[10,0,0,fade]);
   var fz=z+3.75+.5;if(!unv){box(T,x-2,0,fz,1.3,5,1.1,SAND,[1,n.seed,0,fade]);box(T,x+2,0,fz,1.3,5,1.1,SAND,[1,n.seed,0,fade]);box(T,x-2,5,fz,1.6,.3,1.4,GOLD,[10,0,0,fade]);box(T,x+2,5,fz,1.6,.3,1.4,GOLD,[10,0,0,fade]);}}}
 else if(t==="module"){o.total=n.H+8;
  y=zig(n,[{w:4.4,d:4.4,h:2,k:"s"},{w:3.2,d:3.2,h:H*.45,k:"g",trees:1},{w:2.6,d:2.6,h:H*.3,k:"g"},{w:2,d:2,h:H*.25,k:"g"}],o);
  if(!ghost){if(unv)box(T,x,y,z,1.4,1.4,1.4,CONC,[11,n.seed,0,fade]);else{pyramid(T,x,z,2.1,2.1,y,3.4,GOLD,[10,0,0,fade]);column(T,x-2.1,0,z+2.7,4.6,.28,fade,n.seed);column(T,x+2.1,0,z+2.7,4.6,.28,fade,n.seed);}}}
 else if(t==="site"){o.total=n.top;var tt=[{w:4,d:4,h:1.2,k:"s"}],q;for(q=0;q<5;q++)tt.push({w:2.8-q*.2,d:2.8-q*.2,h:H/5,k:"g"});o.total=n.top;
  y=zig(n,tt,o);if(!ghost){if(unv)box(T,x,y,z,1.2,1.2,1.2,CONC,[11,n.seed,0,fade]);else pyramid(T,x,z,2,2,y,3.6,GOLD,[10,0,0,fade]);}}
 else if(t==="product"){o.total=11;
  y=zig(n,[{w:8.8,d:6.4,h:3.2,k:"G",trees:2},{w:6.4,d:4.6,h:3,k:"G",ox:.8,trees:1},{w:4,d:3.2,h:2.6,k:"s",ox:1.3}],o);
  if(!ghost){var fz2=z+3.2+.9,k;if(!unv)for(k=0;k<6;k++)column(T,x-4+k*1.6,0,fz2,3.4,.22,fade,n.seed+k);
   if(!unv){palm(T,x-5.3,0,z+4.2,4.4,fade,n.seed);palm(T,x+5.3,0,z+4.6,5,fade,n.seed+1);palm(T,x-5.6,0,z-3,4.6,fade,n.seed+2);palm(T,x+5.6,0,z-3.4,4.2,fade,n.seed+3);
    box(T,x,0,z+3.2+3.3,7.4,.14,3.4,SAND2,[1,n.seed,0,fade]);quad(T,[x-3,.18,z+6.8],[x+3,.18,z+6.8],[x+3,.18,z+5.4],[x-3,.18,z+5.4],[0,1,0],[1,1,1],[6,0,0,0]);
    box(T,x+1.3,y,z,1,.8,1,GOLD,[10,0,0,fade]);}}}
 else{
  var rs=[3.4,2.7,2,1.3],hs=3,yy=0.0,j;prism(T,x,z,3.9,0,.5,8,SAND2,[1,n.seed,0,fade]);yy=.5;
  for(j=0;j<3;j++){prism(T,x,z,rs[j],yy,hs,8,mix(GLASS,acc,.18),[0,n.seed,.6,fade]);yy+=hs;prism(T,x,z,rs[j]+.35,yy,.28,8,SAND,[1,n.seed,0,fade]);yy+=.28;
   prism(T,x,z,rs[j]+.2,yy,.18,8,FOL,[9,j,0,fade]);yy+=.18;
   var q2;for(q2=0;q2<6;q2++){var an=q2*1.0472+j*.5;tree(T,x+Math.cos(an)*(rs[j]-.1),yy,z+Math.sin(an)*(rs[j]-.1),.6,fade,n.seed+q2+j);}}
  ctx.shadow.add(x,z,3.4,3.4,2.5);ctx.shadow.add(x,z,2.4,2.4,10);
  box(T,x,yy,z,1.2,.5,1.2,SAND,[1,0,0,fade]);}
 if(ev==="tested"){var by=n.top+.5;box(T,x,by,z,1,1,1,[.2,1,.55],[2,0,0,0]);box(T,x,by+1,z,.14,5,.14,[.2,1,.55],[2,0,0,0]);}
 if(!ghost&&!unv){var top2=n.top-1.2;box(T,x,top2,z,.1,.1,.1,acc,[2,0,0,0]);}}
/* A simulated building as city-sim3d.js draws it: a pad, then a fenced block while it is built or renovated, or a violet block with a cap and a beacon once active. */
function buildSandbox(obj,D){
 var x=obj.x,z=obj.z,h=obj.h,w=obj.w,d=obj.d,k,sx,sz;
 box(D,x,0,z,w+1.2,.16,d+1.2,PAD,[1,0,0,0]);
 if(obj.phase==="building"||obj.phase==="renovating"){
  for(k=0;k<4;k++){sx=(k&1?1:-1)*w/2;sz=(k&2?1:-1)*d/2;box(D,x+sx,.16,z+sz,.24,h+.8,.24,POST,[1,0,0,0]);}
  box(D,x,.16+h+.8,z,w+.3,.16,d+.3,POST,[1,0,0,0]);
  box(D,x,.16,z,w*.78,h,d*.78,VIO,[1,obj.seed,0,0]);}
 else{
  box(D,x,.16,z,w,h,d,VIO,[7,obj.seed,.55,0]);
  box(D,x,.16+h,z,w+.5,.28,d+.5,CAP,[1,obj.seed,0,0]);
  box(D,x,.44+h,z,.5,1.2,.5,BEACON,[2,0,0,0]);}}
/* The ground, roads, district pads, lamps, trees and the central ziggurat. lots comes from world/layout.js; districts is [{id,rgb}]; filter is "all" or a district id. */
function buildGround(opt,out,shadow){
 var T=out.T,L=out.L,i,districts=opt.districts,lots=opt.lots,filter=opt.filter||"all";
 box(T,0,-.5,0,300,.5,300,GRASS,[3,0,0,0]);
 quad(T,[-11,.02,11],[11,.02,11],[11,.02,-11],[-11,.02,-11],[0,1,0],PAVE,[3,1,0,0]);
 var RN=64;for(i=0;i<RN;i++){var a0=i/RN*6.2832,a1=(i+1)/RN*6.2832,r0=12,r1=16;
  quad(T,[Math.cos(a0)*r0,.04,Math.sin(a0)*r0],[Math.cos(a1)*r0,.04,Math.sin(a1)*r0],[Math.cos(a1)*r1,.04,Math.sin(a1)*r1],[Math.cos(a0)*r1,.04,Math.sin(a0)*r1],[0,1,0],ROAD,[5,0,0,0]);
  if(i%2===0)lineSeg(L,[Math.cos(a0)*14,.09,Math.sin(a0)*14],[Math.cos(a1)*14,.09,Math.sin(a1)*14],[.95,.92,.7]);}
 districts.forEach(function(d){var Ld=lots[d.id];if(!Ld)return;var c=Ld.c,len=Math.hypot(c[0],c[1]),ux=c[0]/len,uz=c[1]/len,px=-uz*2,pz=ux*2,mh=Math.min(Ld.half[0],Ld.half[1]);
  var s0=[ux*16,uz*16],s1=[c[0]-ux*mh*.9,c[1]-uz*mh*.9];
  quad(T,[s0[0]-px,.04,s0[1]-pz],[s0[0]+px,.04,s0[1]+pz],[s1[0]+px,.04,s1[1]+pz],[s1[0]-px,.04,s1[1]-pz],[0,1,0],ROAD,[5,0,0,0]);
  lineSeg(L,[s0[0],.09,s0[1]],[s1[0],.09,s1[1]],[.95,.92,.7]);
  var dim=(filter!=="all"&&filter!==d.id),hx=Ld.half[0],hz=Ld.half[1];
  quad(T,[c[0]-hx,.03,c[1]+hz],[c[0]+hx,.03,c[1]+hz],[c[0]+hx,.03,c[1]-hz],[c[0]-hx,.03,c[1]-hz],[0,1,0],mix(PAVE,d.rgb,.2),[3,1,0,dim?1:0]);
  lineBox(L,c[0],.1,c[1],hx*2,.01,hz*2,sc(d.rgb,dim?.5:1));
  for(i=0;i<4;i++){var lx=c[0]+((i&1)?hx-1:-(hx-1)),lz=c[1]+((i&2)?hz-1:-(hz-1));
   box(T,lx,0,lz,.2,4,.2,[.25,.25,.3],[1,0,0,dim?1:0]);box(T,lx,4,lz,.8,.2,.5,[1,.95,.8],[2,0,0,0]);}});
 for(i=0;i<24;i++){var an=i/24*6.2832,lx2=Math.cos(an)*16.8,lz2=Math.sin(an)*16.8;box(T,lx2,0,lz2,.18,3.6,.18,[.25,.25,.3],[1,0,0,0]);box(T,lx2,3.6,lz2,.7,.18,.7,[1,.95,.8],[2,0,0,0]);}
 var rt=rnd(11),placed=0,guard=0;
 while(placed<70&&guard<600){guard++;var ang=rt()*6.2832,rad=20+rt()*55,tx=Math.cos(ang)*rad,tz=Math.sin(ang)*rad,ok=true;
  districts.forEach(function(d){var Ld=lots[d.id];if(!Ld)return;if(Math.abs(tx-Ld.c[0])<Ld.half[0]+3&&Math.abs(tz-Ld.c[1])<Ld.half[1]+3)ok=false;});
  if(ok&&Math.abs(Math.hypot(tx,tz)-14)>4){tree(T,tx,0,tz,.9+rt()*.6,0,placed+5);placed++;}}
 var tiersS=[[11,2.4],[9,2.4],[7,2.4],[5.2,2.4]],y=0,w,h;
 tiersS.forEach(function(s,k){w=s[0];h=s[1];box(T,0,y,0,w,h,w,k%2?SAND2:SAND,[1,k,0,0]);dentils(T,0,0,w,w,y+h-.22,0,k);y+=h;box(T,0,y,0,w+.5,.28,w+.5,SAND,[1,k,0,0]);y+=.28;box(T,0,y,0,w+.3,.16,w+.3,FOL,[9,k,0,0]);y+=.16;drape(T,0,0,w,w,y-.28,0,k*7+3);
  if(k<3){tree(T,w/2-.3,y,w/2-.3,.8,0,k);tree(T,-w/2+.3,y,w/2-.3,.8,0,k+9);}});
 shadow.add(0,0,5.5,5.5,2.9);shadow.add(0,0,2.6,2.6,11.5);
 box(T,0,y,0,3.2,28,3.2,mix(GLASS,[.3,.5,.7],.3),[0,5,.7,0]);fins(T,0,0,3.2,3.2,y,28,0,5);shadow.add(0,0,1.6,1.6,y+28);
 pyramid(T,0,0,3.6,3.6,y+28,5,GOLD,[10,0,0,0]);box(T,0,y+33,0,.18,3.2,.18,GOLD,[10,0,0,0]);box(T,0,y+36.2,0,.7,.7,.7,[1,.95,.7],[2,0,0,0]);
 [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(s,k){var ox=s[0]*7.3,oz=s[1]*7.3;box(T,ox,0,oz,1.6,.6,1.6,SAND2,[1,k,0,0]);box(T,ox,.6,oz,.9,9,.9,SAND,[1,k,0,0]);pyramid(T,ox,oz,.9,.9,9.6,1.2,GOLD,[10,0,0,0]);});
 box(T,0,.1,0,.2,.2,.2,[1,1,1],[2,0,0,0]);
 quad(T,[-8,.08,8],[8,.08,8],[8,.08,6.6],[-8,.08,6.6],[0,1,0],[1,1,1],[6,0,0,0]);}
/* The whole static scene from a scene model: ground first, then every canon building in model order. */
function buildStatic(model,opt){
 var out={T:[],G:[],L:[]},shadow=collector(),filter=opt.filter||"all",rgbOf={};
 opt.districts.forEach(function(d){rgbOf[d.id]=d.rgb;});
 buildGround({districts:opt.districts,lots:model.lots(),filter:filter},out,shadow);
 model.objects().forEach(function(o){if(o.layer!=="canon"||!rgbOf[o.district])return;
  buildNode(o,out,{rgb:rgbOf[o.district],dim:(filter!=="all"&&filter!==o.district),shadow:shadow});});
 return {T:new Float32Array(out.T),G:new Float32Array(out.G),L:new Float32Array(out.L),shadow:shadow};}
return {collector:collector,tree:tree,palm:palm,column:column,drape:drape,fins:fins,dentils:dentils,zig:zig,buildNode:buildNode,buildSandbox:buildSandbox,buildGround:buildGround,buildStatic:buildStatic,COLORS:{GLASS:GLASS,SAND:SAND,GOLD:GOLD,CONC:CONC,VIO:VIO}};
});
