"use strict";
/* patch_brain_page.js: adds the opt-in brain loader to docs/index.html with one exact, anchored edit, so the rest of the page is never rewritten.
   It inserts a loader line (?brain=on loads world/lots/brain.js and brain-loader.js, then LotsBrainLoader.install) just before the city-dpr.js script, after the Lots game scripts.
   It writes nothing unless the anchor is found exactly once (or the edit is already present), so it can be run twice safely.
   Run from the repo root: node tools/world_game/patch_brain_page.js   (optional argument: path to another index.html) */
const fs=require("fs"),path=require("path");
const BRAIN=String.raw`<script>if(/[?&]brain=on\b/.test(location.search)){document.write('<script src="world/lots/brain.js"><\/script>');document.write('<script src="world/lots/brain-loader.js"><\/script>');document.write('<script>try{window.LotsBrainLoader&&LotsBrainLoader.install(window);}catch(e){}<\/script>');}</script>`;
const BEFORE='<script src="city-dpr.js"></script>';
function count(s,t){return s.split(t).length-1;}
function patch(html){
 const r={html:html,changed:false,error:null},eol=html.indexOf("\r\n")>=0?"\r\n":"\n";
 if(html.indexOf("world/lots/brain-loader.js")>=0)return r;
 const n=count(html,BEFORE);if(n!==1){r.error="anchor '"+BEFORE+"' found "+n+" times, expected 1";return r;}
 r.html=html.replace(BEFORE,function(){return BRAIN+eol+BEFORE;});r.changed=true;return r;}
module.exports={patch:patch,BRAIN:BRAIN,BEFORE:BEFORE};
if(require.main===module){
 const file=process.argv[2]||path.join(__dirname,"..","..","docs","index.html"),r=patch(fs.readFileSync(file,"utf8"));
 if(r.error){console.error("patch_brain_page: "+r.error+". Nothing was written.");process.exit(1);}
 if(!r.changed){console.log("patch_brain_page: already patched, nothing to do.");process.exit(0);}
 fs.writeFileSync(file,r.html);console.log("patch_brain_page: added the ?brain=on loader ("+file+")");}
