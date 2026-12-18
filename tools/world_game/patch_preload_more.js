/* tools/world_game/patch_preload_more.js: completes the preload hints in the head of docs/index.html so the browser starts downloading every script at once.
   Run from the repository root:  node tools/world_game/patch_preload_more.js        (add --check to see what it would do and write nothing)
   The head script that tools/world_game/patch_perf.js added lists the files to preload, but it misses the biggest base file (city.js, which the page adds last), the daynight module, and the Lots, regions, transit, trails, gateway and HUD scripts of game mode.
   Scripts still run in the same order; only the downloads start earlier. Three exact, single-match text edits inside that one line; a missing or repeated anchor refuses the whole patch and writes nothing. Safe to run twice. No network, eval or storage. */
"use strict";
const fs=require("fs"),path=require("path");
const EDITS=[
 {name:"base list gets city.js",find:'"city-sim3d","visual/visual"]',put:'"city-sim3d","visual/visual","city"]'},
 {name:"world list gets daynight",find:'"world/renderer","world/cityapi","world/boot"]',put:'"world/renderer","world/cityapi","world/boot","world/lots/daynight"]'},
 {name:"game list gets the Lots scripts",find:'"world/lots/sim","world/lots/layer"]',put:'"world/lots/sim","world/lots/layer","world/lots/nav","world/lots/city-link","world/lots/errands","world/lots/regions","world/lots/transit","world/lots/trails","world/net/gateway","world/lots/ui/ui-core","world/lots/ui/icons","world/lots/ui/hud"]'}];
const MARK='"world/lots/ui/hud"]';
const ADDED=["city","world/lots/daynight","world/lots/nav","world/lots/city-link","world/lots/errands","world/lots/regions","world/lots/transit","world/lots/trails","world/net/gateway","world/lots/ui/ui-core","world/lots/ui/icons","world/lots/ui/hud"];
function count(t,s){let n=0,i=-1;while((i=t.indexOf(s,i+1))>=0)n++;return n;}
function patch(html){
 if(html.indexOf(MARK)>=0)return {html:html,error:null,changed:false};
 if(html.indexOf("__lotsPerf")<0)return {html:html,error:"the head preload script is missing (run tools/world_game/patch_perf.js first)",changed:false};
 let out=html;
 for(const e of EDITS){const n=count(out,e.find);if(n!==1)return {html:html,error:e.name+": anchor found "+n+" times, expected 1",changed:false};out=out.replace(e.find,function(){return e.put;});}
 return {html:out,error:null,changed:true};}
function run(root,check){
 const file=path.join(root,"docs","index.html");if(!fs.existsSync(file))return {ok:false,reason:"docs/index.html not found"};
 const src=fs.readFileSync(file,"utf8"),r=patch(src);if(r.error)return {ok:false,reason:r.error};
 if(r.changed&&!check)fs.writeFileSync(file,r.html);return {ok:true,changed:r.changed,wrote:r.changed&&!check};}
if(require.main===module){
 const res=run(path.join(__dirname,"..",".."),process.argv.indexOf("--check")>=0);
 if(!res.ok){console.error("not patched: "+res.reason);process.exit(1);}
 console.log(!res.changed?"already patched, nothing to do":res.wrote?"patched docs/index.html (preload list completed)":"would patch docs/index.html (check only, nothing written)");}
module.exports={patch,run,EDITS,ADDED,MARK};
