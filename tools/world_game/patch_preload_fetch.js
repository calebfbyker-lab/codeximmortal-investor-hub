/* tools/world_game/patch_preload_fetch.js: stops city.js being downloaded twice.
   WHY: the head preload list (patch_preload_more.js) asks for city.js as a script, but city-upgrade.js and the layers before it load it with a fetch call that rewrites the text, so the browser cannot reuse a script preload and downloads the file a second time.
   WHAT: two exact, single-match text edits inside the head preload script of docs/index.html. city.js leaves the script list, and one extra hint asks for it in the form the page really uses (as fetch, same-origin credentials).
   Everything else, including the order scripts run in, is unchanged. A missing or repeated anchor refuses the whole patch and writes nothing. The marker LOTS-PRELOAD-FETCH makes a second run do nothing.
   Usage from the repository root: node tools/world_game/patch_preload_fetch.js   (add --check to write nothing). Tests: node --test tools/world_game/preload-fetch.test.js */
"use strict";
const fs=require("fs"),path=require("path");
const MARK="/*LOTS-PRELOAD-FETCH*/";
const EDITS=[
 {name:"base list drops city",find:'"visual/visual","city"],W=[',put:'"visual/visual"],W=['},
 {name:"extra hint for city.js in the form the page uses",find:'l.href=n+".js";document.head.appendChild(l);});',
  put:'l.href=n+".js";document.head.appendChild(l);});'+MARK+'var f=document.createElement("link");f.rel="preload";f.as="fetch";f.href="city.js";f.crossOrigin="anonymous";document.head.appendChild(f);'}];
function count(t,s){let n=0,i=-1;while((i=t.indexOf(s,i+1))>=0)n++;return n;}
function patch(html){
 if(html.indexOf(MARK)>=0)return {html:html,error:null,changed:false};
 if(html.indexOf("__lotsPerf")<0)return {html:html,error:"the head preload script is missing (run tools/world_game/patch_perf.js first)",changed:false};
 let out=html;
 for(const e of EDITS){const n=count(out,e.find);
  if(n===0)return {html:html,error:e.name+": anchor found 0 times"+(e===EDITS[0]?" (run tools/world_game/patch_preload_more.js first)":""),changed:false};
  if(n!==1)return {html:html,error:e.name+": anchor found "+n+" times, expected 1",changed:false};
  out=out.replace(e.find,function(){return e.put;});}
 return {html:out,error:null,changed:true};}
function run(root,check){
 const file=path.join(root,"docs","index.html");if(!fs.existsSync(file))return {ok:false,reason:"docs/index.html not found"};
 const src=fs.readFileSync(file,"utf8"),r=patch(src);if(r.error)return {ok:false,reason:r.error};
 if(r.changed&&!check)fs.writeFileSync(file,r.html);return {ok:true,changed:r.changed,wrote:r.changed&&!check};}
if(require.main===module){
 const res=run(path.join(__dirname,"..",".."),process.argv.indexOf("--check")>=0);
 if(!res.ok){console.error("not patched: "+res.reason);process.exit(1);}
 console.log(!res.changed?"already patched, nothing to do":res.wrote?"patched docs/index.html (city.js is preloaded once, in the form the page uses)":"would patch docs/index.html (check only, nothing written)");}
module.exports={patch,run,EDITS,MARK};
