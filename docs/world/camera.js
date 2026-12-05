/* world/camera.js: the orbit camera of city.js and named views with an eased fly-to. Pure code (no DOM, no GL).
   State and eye position are the same as city.js: target (tx,ty,tz), yaw, pitch, dist, fov. The default state is the one city.js starts with.
   NEW here, not in city.js: clamp (keeps the orbit bounded), views (city, district, building) and tween (an eased step between two states, used for fly-to).
   Near and far planes are guesses (0.5 and 600): the part of city.js that sets them was not read. Loads as window.WorldCamera and with require() in Node. */
(function(root,factory){
 var cjs=(typeof module==="object"&&module.exports),M=cjs?require("./math.js"):root.WorldMath;
 var api=factory(M);if(cjs)module.exports=api;else root.WorldCamera=api;})(typeof self!=="undefined"?self:this,function(M){
"use strict";
var NEAR=.5,FAR=600;
function create(){return {tx:0,ty:8,tz:0,yaw:.65,pitch:.4,dist:96,fov:.82};}
function eye(c){var cp=Math.cos(c.pitch);return [c.tx+c.dist*cp*Math.sin(c.yaw),c.ty+c.dist*Math.sin(c.pitch),c.tz+c.dist*cp*Math.cos(c.yaw)];}
function matrices(c,aspect){var vp,v=M.lookAt(eye(c),[c.tx,c.ty,c.tz],[0,1,0]),p=M.persp(c.fov,aspect,NEAR,FAR);vp=M.m4mul(p,v);return {vp:vp,ivp:M.inv4(vp),eye:eye(c)};}
function clamp(c){var o={};for(var k in c)o[k]=c[k];
 o.pitch=Math.max(.12,Math.min(1.35,c.pitch));o.dist=Math.max(14,Math.min(170,c.dist));
 o.tx=Math.max(-90,Math.min(90,c.tx));o.tz=Math.max(-90,Math.min(90,c.tz));o.ty=Math.max(0,Math.min(40,c.ty));return o;}
var views={
 city:function(){return create();},
 district:function(lot){var h=Math.max(lot.half[0],lot.half[1]);return clamp({tx:lot.c[0],ty:6,tz:lot.c[1],yaw:.65,pitch:.5,dist:h*3.2,fov:.82});},
 building:function(o){return clamp({tx:o.x,ty:Math.max(4,o.topY*.45),tz:o.z,yaw:.65,pitch:.38,dist:Math.max(26,Math.max(o.w,o.d)*4+o.topY*.8),fov:.82});}};
function ease(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);}
function tween(a,b,t){var e=ease(t),o={},k;for(k in a){if(typeof b[k]!=="number")continue;o[k]=a[k]+(b[k]-a[k])*e;}
 var dy=b.yaw-a.yaw;while(dy>Math.PI)dy-=2*Math.PI;while(dy<-Math.PI)dy+=2*Math.PI;o.yaw=a.yaw+dy*e;return o;}
return {NEAR:NEAR,FAR:FAR,create:create,eye:eye,matrices:matrices,clamp:clamp,views:views,tween:tween};
});
