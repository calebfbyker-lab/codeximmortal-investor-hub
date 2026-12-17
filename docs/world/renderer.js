/* world/renderer.js: the WebGL drawing of the city: sky, the static scene, line overlays, translucent ghost buildings, a buffer for simulated buildings and a dynamic buffer that is refilled every frame.
   It uses the shaders of world/shaders.js with the vertex layout of world/primitives.js (13 floats per surface vertex, 6 per line vertex).
   Draw order is sky, opaque surfaces (static, sandbox, dynamic), lines (static, dynamic), then ghosts with blending and no depth writes. This order, the blend function and the uniform values below (fog color, sun direction,
   soft shadows on) are INFERRED from the shaders and from the camera setup that was read; the draw loop of city.js was not read, so they may differ from the live page.
   setDynamic(T,L) takes what the CityAPI hooks wrote this frame (world/cityapi.js); the dynamic geometry draws without shadows, like city-sim3d.js does today.
   It draws only what it is given: figures, cars and labels are not part of it. Fails soft: if WebGL or a shader is unavailable it returns {ok:false, reason}.
   Loads as window.WorldRenderer and with require() in Node (where it only reports ok:false unless given a canvas). */
(function(root,factory){
 var cjs=(typeof module==="object"&&module.exports),S=cjs?require("./shaders.js"):root.WorldShaders,C=cjs?require("./camera.js"):root.WorldCamera;
 var api=factory(S,C);if(cjs)module.exports=api;else root.WorldRenderer=api;})(typeof self!=="undefined"?self:this,function(S,C){
"use strict";
var SUN=[.55,.72,.42],FOG=[.78,.87,.96];
function create(canvas){
 var gl=null;try{gl=canvas.getContext("webgl",{antialias:true,alpha:false});}catch(e){gl=null;}
 if(!gl)return {ok:false,reason:"no webgl"};
 var pS,pL,pK;try{pS=S.compile(gl,S.VS_S,S.FS_S);pL=S.compile(gl,S.VS_L,S.FS_L);pK=S.compile(gl,S.VS_K,S.FS_K);}catch(e){return {ok:false,reason:"shader: "+e.message};}
 var uS={},uL={},uK={};
 ["uVP","uCam","uFog","uSun","uT","uSm","uBA","uBH"].forEach(function(n){uS[n]=gl.getUniformLocation(pS,n);});
 uL.uVP=gl.getUniformLocation(pL,"uVP");["uIV","uSun","uFog","uT"].forEach(function(n){uK[n]=gl.getUniformLocation(pK,n);});
 var bufs={tri:gl.createBuffer(),ghost:gl.createBuffer(),line:gl.createBuffer(),sand:gl.createBuffer(),sky:gl.createBuffer(),dyn:gl.createBuffer(),dynL:gl.createBuffer()},n={tri:0,ghost:0,line:0,sand:0,dyn:0,dynL:0},shadow=null;
 gl.bindBuffer(gl.ARRAY_BUFFER,bufs.sky);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 function up(b,arr,usage){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr,usage||gl.STATIC_DRAW);}
 function surf(b,count){var st=13*4;gl.bindBuffer(gl.ARRAY_BUFFER,b);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,st,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,st,12);
  gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,st,24);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.FLOAT,false,st,36);gl.drawArrays(gl.TRIANGLES,0,count);}
 function lines(b,count){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.LINES,0,count);}
 var R={ok:true,gl:gl,
  setStatic:function(built){up(bufs.tri,built.T);up(bufs.ghost,built.G);up(bufs.line,built.L);n.tri=built.T.length/13;n.ghost=built.G.length/13;n.line=built.L.length/6;shadow=built.shadow;},
  setSandbox:function(arr){up(bufs.sand,arr);n.sand=arr.length/13;},
  setDynamic:function(T,L){
   if(T&&T.length){up(bufs.dyn,T,gl.DYNAMIC_DRAW);n.dyn=Math.floor(T.length/13);}else n.dyn=0;
   if(L&&L.length){up(bufs.dynL,L,gl.DYNAMIC_DRAW);n.dynL=Math.floor(L.length/6);}else n.dynL=0;},
  resize:function(cssW,cssH,dpr){dpr=Math.min(dpr||1,2);canvas.width=Math.round(cssW*dpr);canvas.height=Math.round(cssH*dpr);gl.viewport(0,0,canvas.width,canvas.height);},
  stats:function(){return {tris:n.tri/3,ghostTris:n.ghost/3,lines:n.line/2,sandboxTris:n.sand/3,dynamicTris:n.dyn/3,dynamicLines:n.dynL/2,occluders:shadow?shadow.count():0};},
  draw:function(cam,t){
   var m=C.matrices(cam,canvas.width/canvas.height);
   var E=(typeof self!=="undefined"&&self.WorldLotsEnv)||null,sun=E&&E.sun&&E.sun.length===3?E.sun:SUN,fog=E&&E.fog&&E.fog.length===3?E.fog:FOG;/*LOTS-DAYNIGHT*/
   gl.clearColor(fog[0],fog[1],fog[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(pK);gl.uniformMatrix4fv(uK.uIV,false,m.ivp);gl.uniform3fv(uK.uSun,sun);gl.uniform3fv(uK.uFog,fog);gl.uniform1f(uK.uT,t||0);
   gl.bindBuffer(gl.ARRAY_BUFFER,bufs.sky);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);gl.disableVertexAttribArray(3);gl.drawArrays(gl.TRIANGLES,0,3);
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
   gl.useProgram(pS);gl.uniformMatrix4fv(uS.uVP,false,m.vp);gl.uniform3fv(uS.uCam,m.eye);gl.uniform3fv(uS.uFog,fog);gl.uniform3fv(uS.uSun,sun);gl.uniform1f(uS.uT,t||0);gl.uniform1f(uS.uSm,1);
   if(shadow){gl.uniform4fv(uS.uBA,shadow.boxes);gl.uniform1fv(uS.uBH,shadow.heights);}
   if(n.tri)surf(bufs.tri,n.tri);if(n.sand)surf(bufs.sand,n.sand);if(n.dyn)surf(bufs.dyn,n.dyn);
   if(n.line||n.dynL){gl.useProgram(pL);gl.uniformMatrix4fv(uL.uVP,false,m.vp);gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(3);
    if(n.line)lines(bufs.line,n.line);if(n.dynL)lines(bufs.dynL,n.dynL);}
   if(n.ghost){gl.useProgram(pS);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);surf(bufs.ghost,n.ghost);gl.depthMask(true);gl.disable(gl.BLEND);}
   return gl.getError();}};
 return R;}
return {create:create,SUN:SUN,FOG:FOG};
});
