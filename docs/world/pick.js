/* world/pick.js: click-select for the World v2 preview. Pure code: no DOM, no WebGL, no network, eval or storage.
   WHY: world/boot.js hides the classic canvas, whose click handling is tied to the classic camera, and v2 had no selection of its own ("clicking a building does not select it yet").
   HOW: a tap on the v2 canvas becomes a ray from the v2 camera's eye through the tapped pixel (the inverse of the camera's view-projection matrix, from world/camera.js), and the nearest
   box of the scene model (model.pickBoxes(): canon buildings and sandbox sims) that the ray enters is the target. Tall roofs count, because a box runs from the ground to topY.
   Then tap() does, in this order: marks the target (setSel), tells the game's own click-select to clear its card (gameClear), flies the camera to the target (flyTo), and for a canon building
   opens the classic info panel for the same node (selectNode, which window.__crx offers once patch_v2_select.js is applied). A tap that hits nothing, or only a private building, selects nothing and
   is passed to the game's click-select (gameClick) so houses still work. Every callback is optional and a throwing one is ignored.
   isTap() decides whether a press-and-release was a tap rather than a drag: under maxMs and under maxPx of movement.
   Not done here: walking figures and cars are not boxes of the model, so they cannot be picked yet (they are not drawn on v2 yet either).
   Loads as window.WorldPick and with require() in Node. NOT yet run in a real browser. */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.WorldPick=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
function num(v){return typeof v==="number"&&isFinite(v);}
function unproject(M,ivp,nx,ny,nz){var p=M.xf(ivp,nx,ny,nz,1);return p&&p[3]?[p[0]/p[3],p[1]/p[3],p[2]/p[3]]:null;}
function ray(M,ivp,eye,nx,ny){
 if(!M||typeof M.xf!=="function"||!ivp||!eye||!num(nx)||!num(ny))return null;
 var f=unproject(M,ivp,nx,ny,1);if(!f||!f.every(num))return null;
 var d=[f[0]-eye[0],f[1]-eye[1],f[2]-eye[2]],l=Math.hypot(d[0],d[1],d[2]);
 if(!(l>0)||!isFinite(l))return null;
 return {o:[eye[0],eye[1],eye[2]],d:[d[0]/l,d[1]/l,d[2]/l]};}
function hitBox(r,b){
 var lo=[b.x0,b.y0,b.z0],hi=[b.x1,b.y1,b.z1],t0=0,t1=Infinity,i,o,d,a,c,t;
 for(i=0;i<3;i++){o=r.o[i];d=r.d[i];
  if(Math.abs(d)<1e-12){if(o<lo[i]||o>hi[i])return null;continue;}
  a=(lo[i]-o)/d;c=(hi[i]-o)/d;if(a>c){t=a;a=c;c=t;}
  if(a>t0)t0=a;if(c<t1)t1=c;if(t0>t1)return null;}
 return t0;}
function pick(boxes,r,maxT){
 if(!r||!Array.isArray(boxes))return null;
 var best=null,bt=num(maxT)?maxT:Infinity,i,t;
 for(i=0;i<boxes.length;i++){t=hitBox(r,boxes[i]);if(t!==null&&t<bt){bt=t;best={id:boxes[i].id,t:t};}}
 return best;}
function isTap(down,up,maxMs,maxPx){
 if(!down||!up)return false;
 return (up.t-down.t)<=(maxMs===undefined?500:maxMs)&&Math.hypot(up.x-down.x,up.y-down.y)<=(maxPx===undefined?6:maxPx);}
function call(f){if(typeof f!=="function")return;try{f.apply(null,Array.prototype.slice.call(arguments,1));}catch(e){}}
function tap(e){
 e=e||{};
 var r=ray(e.M,e.ivp,e.eye,e.px/e.w*2-1,1-e.py/e.h*2),hit=r?pick(e.boxes,r):null,o=hit&&typeof e.byId==="function"?e.byId(hit.id):null;
 if(!o||o.vis==="private"){call(e.setSel,null);call(e.gameClick,e.px,e.py);return {kind:"none",id:null};}
 call(e.setSel,o.id);call(e.gameClear);
 call(e.flyTo,{x:o.x,z:o.z,w:o.w,d3:o.d,top:o.topY});
 if(o.layer==="canon")call(e.selectNode,o.id);
 return {kind:o.layer==="canon"?"canon":"sandbox",id:o.id};}
return {ray:ray,hitBox:hitBox,pick:pick,isTap:isTap,tap:tap};
});
