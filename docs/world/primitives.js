/* world/primitives.js: the geometry helpers of the city, moved out of docs/city.js without changing what they produce.
   Pure code: no DOM and no WebGL. Every function writes into a plain array of floats. One vertex is STRIDE (13) floats:
   position (3), normal (3), color (3), then four material numbers m = [material id, seed, lit amount, fade].
   The functions are copies of the ones in city.js (Vt, quad, box, prism, pyramid, boxT, lineBox, lineSeg and the small math helpers); city.js does not use this file yet.
   Loads in the browser as window.WorldGeo and in Node with require(). */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.WorldGeo=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var STRIDE=13;
function hash(s){var h=7;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h;}
function rnd(seed){var s=seed>>>0;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function hex(h){var n=parseInt(h.slice(1),16);return [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];}
function mix(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];}
function sc(a,s){return [a[0]*s,a[1]*s,a[2]*s];}
function Vt(a,p,n,c,m){a.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],m[0],m[1],m[2],m[3]);}
function quad(a,p0,p1,p2,p3,n,c,m){Vt(a,p0,n,c,m);Vt(a,p1,n,c,m);Vt(a,p2,n,c,m);Vt(a,p0,n,c,m);Vt(a,p2,n,c,m);Vt(a,p3,n,c,m);}
function box(a,cx,y,cz,w,h,d,c,m){
 var x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2,y1=y+h;
 quad(a,[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0],c,m);
 quad(a,[x0,y,z1],[x1,y,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],c,m);
 quad(a,[x1,y,z1],[x1,y,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0],c,m);
 quad(a,[x1,y,z0],[x0,y,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],c,m);
 quad(a,[x0,y,z0],[x0,y,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],c,m);}
function prism(a,cx,cz,r,y,h,n,c,m){
 var i,y1=y+h;
 for(i=0;i<n;i++){
  var a0=i/n*6.2832+.3927,a1=(i+1)/n*6.2832+.3927,am=(a0+a1)/2,nn=[Math.cos(am),0,Math.sin(am)];
  var p0=[cx+Math.cos(a0)*r,y,cz+Math.sin(a0)*r],p1=[cx+Math.cos(a1)*r,y,cz+Math.sin(a1)*r];
  quad(a,p0,p1,[p1[0],y1,p1[2]],[p0[0],y1,p0[2]],nn,c,m);
  Vt(a,[cx,y1,cz],[0,1,0],c,m);Vt(a,[p1[0],y1,p1[2]],[0,1,0],c,m);Vt(a,[p0[0],y1,p0[2]],[0,1,0],c,m);}}
function pyramid(a,cx,cz,w,d,y,h,c,m){
 var x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2,ap=[cx,y+h,cz],k=h/(w/2),kd=h/(d/2);
 function tri(p,q,n){var l=Math.hypot(n[0],n[1],n[2]);n=[n[0]/l,n[1]/l,n[2]/l];Vt(a,p,n,c,m);Vt(a,q,n,c,m);Vt(a,ap,n,c,m);}
 tri([x0,y,z1],[x1,y,z1],[0,kd*.5,1]);tri([x1,y,z1],[x1,y,z0],[1,k*.5,0]);
 tri([x1,y,z0],[x0,y,z0],[0,kd*.5,-1]);tri([x0,y,z0],[x0,y,z1],[-1,k*.5,0]);}
function boxT(a,cx,cy,cz,sx,sy,sz,c,m,yaw,pitch,px,py,pz){
 var hx=sx/2,hy=sy/2,hz=sz/2;
 var f=[[[0,1,0],[-hx,hy,hz],[hx,hy,hz],[hx,hy,-hz],[-hx,hy,-hz]],[[0,0,1],[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]],[[1,0,0],[hx,-hy,hz],[hx,-hy,-hz],[hx,hy,-hz],[hx,hy,hz]],
  [[0,0,-1],[hx,-hy,-hz],[-hx,-hy,-hz],[-hx,hy,-hz],[hx,hy,-hz]],[[-1,0,0],[-hx,-hy,-hz],[-hx,-hy,hz],[-hx,hy,hz],[-hx,hy,-hz]]];
 var cp=Math.cos(pitch),sp=Math.sin(pitch),cyw=Math.cos(yaw),syw=Math.sin(yaw);
 function T(v,isN){
  var x=v[0]+(isN?0:cx),y=v[1]+(isN?0:cy),z=v[2]+(isN?0:cz);
  var y2=y*cp-z*sp,z2=y*sp+z*cp;y=y2;z=z2;
  var x3=x*cyw+z*syw,z3=-x*syw+z*cyw;
  return isN?[x3,y,z3]:[x3+px,y+py,z3+pz];}
 f.forEach(function(q){var n=T(q[0],true);quad(a,T(q[1]),T(q[2]),T(q[3]),T(q[4]),n,c,m);});}
function lineSeg(L,a,b,c){L.push(a[0],a[1],a[2],c[0],c[1],c[2],b[0],b[1],b[2],c[0],c[1],c[2]);}
function lineBox(L,cx,y,cz,w,h,d,c){
 var x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2,y1=y+h;
 var P=[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]];
 [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].forEach(function(e){lineSeg(L,P[e[0]],P[e[1]],c);});}
return {STRIDE:STRIDE,hash:hash,rnd:rnd,hex:hex,mix:mix,sc:sc,Vt:Vt,quad:quad,box:box,prism:prism,pyramid:pyramid,boxT:boxT,lineSeg:lineSeg,lineBox:lineBox};
});
