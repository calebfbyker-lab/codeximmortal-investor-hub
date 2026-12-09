"use strict";
/* patch_page.js: wires the Lots game layer into docs/index.html with three exact, anchored edits, so the rest of the page is never rewritten.
   1) inserts the world-module loader (?world=on or ?game=on) just before the city-dpr.js script,
   2) inserts the Lots loader (?game=on: sim.js, layer.js, then LotsLayer.install) right after it,
   3) makes the "Play the game" link set and clear world=on together with game=on.
   It writes nothing unless every anchor is found exactly once (or the edit is already present), so it can be run twice safely.
   Run from the repo root: node tools/world_game/patch_page.js   (optional argument: path to another index.html) */
const fs=require("fs"),path=require("path");
const WORLD=String.raw`<script>if(/[?&](world|game)=on\b/.test(location.search)){["primitives","math","shaders","layout","model","camera","recipes","renderer"].forEach(function(n){document.write('<script src="world/'+n+'.js"><\/script>');});document.write('<script src="world/cityapi.js"><\/script>');document.write('<script src="world/boot.js"><\/script>');}</script>`;
const LOTS=String.raw`<script>if(/[?&]game=on\b/.test(location.search)){document.write('<script src="world/lots/sim.js"><\/script>');document.write('<script src="world/lots/layer.js"><\/script>');document.write('<script>try{window.LotsLayer&&LotsLayer.install(window);}catch(e){}<\/script>');}</script>`;
const BEFORE='<script src="city-dpr.js"></script>';
const OLD_LAUNCH='if(on){u.delete("game");}else{u.set("game","on");}';
const NEW_LAUNCH='if(on){u.delete("game");u.delete("world");}else{u.set("game","on");u.set("world","on");}';
function count(s,t){return s.split(t).length-1;}
function patch(html){
 const r={html:html,changes:[],error:null},eol=html.indexOf("\r\n")>=0?"\r\n":"\n";let out=html,add=[];
 if(out.indexOf("(world|game)=on")<0)add.push(WORLD);
 if(out.indexOf("world/lots/layer.js")<0)add.push(LOTS);
 if(add.length){
  const n=count(out,BEFORE);if(n!==1){r.error="anchor '"+BEFORE+"' found "+n+" times, expected 1";return r;}
  out=out.replace(BEFORE,function(){return add.join(eol)+eol+BEFORE;});r.changes.push("inserted "+add.length+" loader line(s)");}
 if(out.indexOf(NEW_LAUNCH)<0){
  const n=count(out,OLD_LAUNCH);if(n!==1){r.error="launch-link anchor found "+n+" times, expected 1";return r;}
  out=out.replace(OLD_LAUNCH,function(){return NEW_LAUNCH;});r.changes.push("launch link now sets world=on");}
 r.html=out;return r;}
module.exports={patch:patch,WORLD:WORLD,LOTS:LOTS,BEFORE:BEFORE,OLD_LAUNCH:OLD_LAUNCH,NEW_LAUNCH:NEW_LAUNCH};
if(require.main===module){
 const file=process.argv[2]||path.join(__dirname,"..","..","docs","index.html"),src=fs.readFileSync(file,"utf8"),r=patch(src);
 if(r.error){console.error("patch_page: "+r.error+". Nothing was written.");process.exit(1);}
 if(!r.changes.length){console.log("patch_page: already patched, nothing to do.");process.exit(0);}
 fs.writeFileSync(file,r.html);console.log("patch_page: "+r.changes.join("; ")+" ("+file+")");}
