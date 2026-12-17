/* tools/world_game/patch_daynight.js: anchored patch that gives the World v2 renderer a day/night cycle. Three files, each edit anchored to text that must appear exactly once; a marker per file makes a second run do nothing, and if any file refuses, nothing is written at all.
   1. docs/world/renderer.js (marker LOTS-DAYNIGHT): draw() resolves the sun and fog once per frame from window.WorldLotsEnv (set by world/lots/daynight.js each frame) and falls back to the module's own SUN and FOG when it is absent, so a page without daynight looks exactly as before. The sky program also gains a uFog uniform.
   2. docs/world/shaders.js (marker LOTS-DAYNIGHT-SKY): the sky shader's horizon and zenith mix toward the fog color when the sun is low (dl = smoothstep(-.12,.18,S.y)), so night has a dark sky and the horizon crossings are warm; at noon dl is 1 and the colors are the original ones exactly.
   3. docs/index.html (marker LOTS-DAYNIGHT-LOADER): one line inside the world block, after boot.js, that loads world/lots/daynight.js and installs it. It only runs with ?world=on (the World v2 preview), the same gate boot.js itself uses; daynight=off turns the cycle off.
   Usage: node tools/world_game/patch_daynight.js [--check] [repoRoot]   (default: two directories up). Tests: node --test tools/world_game/daynight-patch.test.js */
"use strict";
var fs=require("node:fs"),path=require("node:path");
var FILES=[
 {rel:path.join("docs","world","renderer.js"),marker:"LOTS-DAYNIGHT",edits:[
  {name:"resolve the env at the top of draw",
   find:"var m=C.matrices(cam,canvas.width/canvas.height);",
   put:"var m=C.matrices(cam,canvas.width/canvas.height);\n   var E=(typeof self!==\"undefined\"&&self.WorldLotsEnv)||null,sun=E&&E.sun&&E.sun.length===3?E.sun:SUN,fog=E&&E.fog&&E.fog.length===3?E.fog:FOG;/*LOTS-DAYNIGHT*/"},
  {name:"the sky program gets a fog uniform location",
   find:"[\"uIV\",\"uSun\",\"uT\"].forEach(function(n){uK[n]=gl.getUniformLocation(pK,n);});",
   put:"[\"uIV\",\"uSun\",\"uFog\",\"uT\"].forEach(function(n){uK[n]=gl.getUniformLocation(pK,n);});"},
  {name:"clear color follows the fog",
   find:"gl.clearColor(FOG[0],FOG[1],FOG[2],1);",
   put:"gl.clearColor(fog[0],fog[1],fog[2],1);"},
  {name:"sky sun and fog",
   find:"gl.uniform3fv(uK.uSun,SUN);",
   put:"gl.uniform3fv(uK.uSun,sun);gl.uniform3fv(uK.uFog,fog);"},
  {name:"surface fog",
   find:"gl.uniform3fv(uS.uFog,FOG);",
   put:"gl.uniform3fv(uS.uFog,fog);"},
  {name:"surface sun",
   find:"gl.uniform3fv(uS.uSun,SUN);",
   put:"gl.uniform3fv(uS.uSun,sun);"}]},
 {rel:path.join("docs","world","shaders.js"),marker:"LOTS-DAYNIGHT-SKY",edits:[
  {name:"the sky shader declares uFog",
   find:"uniform mat4 uIV;uniform vec3 uSun;uniform float uT;",
   put:"uniform mat4 uIV;uniform vec3 uSun,uFog;uniform float uT;/*LOTS-DAYNIGHT-SKY*/"},
  {name:"horizon and zenith follow the fog when the sun is low",
   find:"vec3 hor=vec3(.78,.87,.96),zen=vec3(.2,.45,.88);",
   put:"float dl=smoothstep(-.12,.18,S.y);vec3 hor=mix(uFog,vec3(.78,.87,.96),dl),zen=mix(uFog*.8,vec3(.2,.45,.88),dl);"}]},
 {rel:path.join("docs","index.html"),marker:"LOTS-DAYNIGHT-LOADER",edits:[
  {name:"load daynight inside the world block, after boot",
   find:"document.write('<script src=\"world/boot.js\"><\\/script>');",
   put:"document.write('<script src=\"world/boot.js\"><\\/script>');/*LOTS-DAYNIGHT-LOADER*/document.write('<script src=\"world/lots/daynight.js\"><\\/script>');document.write('<script>try{window.LotsDayNight&&LotsDayNight.install(window);}catch(e){}<\\/script>');"}]}];
function count(src,s){var n=0,i=src.indexOf(s);while(i>=0){n++;i=src.indexOf(s,i+s.length);}return n;}
function apply(src,file){var out=src,i,e,n;
 if(src.indexOf(file.marker)>=0)return {ok:true,changed:false,text:src,reason:"already applied"};
 for(i=0;i<file.edits.length;i++){e=file.edits[i];n=count(out,e.find);
  if(n===0)return {ok:false,changed:false,text:src,reason:file.rel+": anchor not found: "+e.name};
  if(n>1)return {ok:false,changed:false,text:src,reason:file.rel+": anchor found "+n+" times: "+e.name};
  out=out.replace(e.find,function(){return e.put;});}
 return {ok:true,changed:true,text:out,reason:"applied"};}
function applyAll(root){var results=[],i,r,src,file;
 for(i=0;i<FILES.length;i++){file=FILES[i];src=fs.readFileSync(path.join(root,file.rel),"utf8");r=apply(src,file);results.push({file:file,src:src,r:r});if(!r.ok)return {ok:false,wrote:false,results:results,reason:r.reason};}
 for(i=0;i<results.length;i++){r=results[i];if(r.r.changed)fs.writeFileSync(path.join(root,r.file.rel),r.r.text);}
 return {ok:true,wrote:results.some(function(x){return x.r.changed;}),results:results,reason:"applied"};}
if(require.main===module){
 var args=process.argv.slice(2),check=args.indexOf("--check")>=0,root=args.filter(function(a){return a!=="--check";})[0]||path.join(__dirname,"..","..");
 var res=applyAll(root);
 if(!res.ok){console.error("daynight patch refused: "+res.reason);process.exit(1);}
 console.log("daynight patch: "+(res.wrote?(check?"would apply":"applied"):"already applied")+" ("+root+")");}
module.exports={FILES:FILES,apply:apply,applyAll:applyAll};
