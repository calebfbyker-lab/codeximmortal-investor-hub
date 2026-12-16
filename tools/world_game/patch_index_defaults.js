/* tools/world_game/patch_index_defaults.js: anchored patch that makes the full feature set the default for the game page (docs/index.html).
   WHY: every feature (agents, government, verbs, errands, the Lots-kernel bridge) was opt-in by address, and the "Play the game" link only sets game=on, so a player who pressed Play got none of them.
   WHAT IT CHANGES (two anchored edits, each anchor must appear exactly once):
     1. a small script placed first in the head: when the address has game=on, it adds agents=on, gov=on, verbs=on, errands=on and bridge=on for every one of those that is missing, with history.replaceState, before any other script reads the address.
        A flag the address already sets (for example agents=off) is left alone, and flags=manual turns the whole thing off. Nothing changes without game=on.
     2. the "Leave game preview" link also drops those five flags.
   A marker (LOTS-DEFAULT-FLAGS) makes a second run do nothing. Usage: node tools/world_game/patch_index_defaults.js [path]   (default docs/index.html; --check only reports). Tests: node --test tools/world_game/index-defaults-patch.test.js */
"use strict";
var fs=require("node:fs"),path=require("node:path");
var MARK="/* LOTS-DEFAULT-FLAGS */";
var BODY=MARK+'(function(){var q=location.search;if(!/[?&]game=on\\b/.test(q)||/[?&]flags=manual\\b/.test(q))return;var u=new URLSearchParams(q),ch=false;["agents","gov","verbs","errands","bridge"].forEach(function(k){if(!u.has(k)){u.set(k,"on");ch=true;}});if(!ch)return;try{history.replaceState(null,"",location.pathname+"?"+u.toString()+location.hash);}catch(e){}})();';
var EDITS=[
 {name:"default flags script",
  find:'<script>window.__lotsPerf=1;',
  put:'<script>'+BODY+'</script>\n<script>window.__lotsPerf=1;'},
 {name:"leave link drops the default flags",
  find:'if(on){u.delete("game");u.delete("world");}else{u.set("game","on");}',
  put:'if(on){u.delete("game");u.delete("world");["agents","gov","verbs","errands","bridge"].forEach(function(k){u.delete(k);});}else{u.set("game","on");}'}];
function count(src,s){var n=0,i=src.indexOf(s);while(i>=0){n++;i=src.indexOf(s,i+s.length);}return n;}
function apply(src){var out=src,i,n,e;
 if(src.indexOf(MARK)>=0)return {ok:true,changed:false,text:src,reason:"already applied"};
 for(i=0;i<EDITS.length;i++){e=EDITS[i];n=count(out,e.find);
  if(n===0)return {ok:false,changed:false,text:src,reason:"anchor not found: "+e.name};
  if(n>1)return {ok:false,changed:false,text:src,reason:"anchor found "+n+" times: "+e.name};
  out=out.replace(e.find,function(){return e.put;});}
 try{new Function(BODY);}catch(err){return {ok:false,changed:false,text:src,reason:"the script does not parse: "+err.message};}
 return {ok:true,changed:true,text:out,reason:"applied"};}
if(require.main===module){
 var args=process.argv.slice(2),check=args.indexOf("--check")>=0,file=args.filter(function(a){return a!=="--check";})[0]||path.join(__dirname,"..","..","docs","index.html");
 var src=fs.readFileSync(file,"utf8"),r=apply(src);
 if(!r.ok){console.error("index patch refused: "+r.reason);process.exit(1);}
 if(r.changed&&!check)fs.writeFileSync(file,r.text);
 console.log("index patch: "+(r.changed?(check?"would apply":"applied"):r.reason)+" ("+file+")");}
module.exports={apply:apply,EDITS:EDITS,MARK:MARK,BODY:BODY};
