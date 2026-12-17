/* tools/world_game/patch_index_regions.js: anchored patch for docs/index.html. It makes a plain ?game=on visit start the whole game: regions, the action ledger, and the trip trails, on top of the flags the page already defaults (agents, gov, verbs, errands, bridge).
   TWO EDITS (each anchor must be found the stated number of times; the marker LOTS-REGIONS-DEFAULT makes a second run do nothing):
     1. the flag list ["agents","gov","verbs","errands","bridge"] (it appears twice: the default-flags script in the head and the "Leave game preview" link) gains "regions" and "ledger", so the head script adds regions=on and ledger=on when the address does not already set them, and the leave link drops them again.
     2. one loader line after the line that installs LotsTransit: it loads world/lots/trails.js and installs LotsTrails.
   OPT OUT: an address that sets regions=off (or ledger=off, or trails=off) keeps it off; flags=manual turns all defaults off. Nothing changes without game=on.
   Usage: node tools/world_game/patch_index_regions.js [path]   (default docs/index.html; --check only reports). Tests: node --test tools/world_game/index-regions-patch.test.js */
"use strict";
var fs=require("node:fs"),path=require("node:path");
var MARK="LOTS-REGIONS-DEFAULT";
var OLD='["agents","gov","verbs","errands","bridge"]',NEW='["agents","gov","verbs","errands","bridge","regions","ledger"]';
var ANCHOR="document.write('<script>try{window.LotsTransit&&LotsTransit.install(window);}catch(e){}<\\/script>');";
var PUT=ANCHOR+"/*"+MARK+"*/document.write('<script src=\"world/lots/trails.js\"><\\/script>');document.write('<script>try{window.LotsTrails&&LotsTrails.install(window);}catch(e){}<\\/script>');";
function count(src,s){var n=0,i=src.indexOf(s);while(i>=0){n++;i=src.indexOf(s,i+s.length);}return n;}
function apply(src){var n,out;
 if(src.indexOf(MARK)>=0)return {ok:true,changed:false,text:src,reason:"already applied"};
 n=count(src,OLD);if(n!==2)return {ok:false,changed:false,text:src,reason:"the flag list was found "+n+" times, expected 2 (run patch_index_defaults.js first)"};
 n=count(src,ANCHOR);if(n===0)return {ok:false,changed:false,text:src,reason:"anchor not found: the line that installs LotsTransit"};if(n>1)return {ok:false,changed:false,text:src,reason:"anchor found "+n+" times: the line that installs LotsTransit"};
 out=src.split(OLD).join(NEW).split(ANCHOR).join(PUT);
 return {ok:true,changed:true,text:out,reason:"applied"};}
if(require.main===module){var args=process.argv.slice(2),check=args.indexOf("--check")>=0,file=args.filter(function(a){return a!=="--check";})[0]||path.join(__dirname,"..","..","docs","index.html");
 var src=fs.readFileSync(file,"utf8"),r=apply(src);if(!r.ok){console.error("index regions patch refused: "+r.reason);process.exit(1);}
 if(r.changed&&!check)fs.writeFileSync(file,r.text);console.log("index regions patch: "+(r.changed?(check?"would apply":"applied"):r.reason)+" ("+file+")");}
module.exports={apply:apply,MARK:MARK,OLD:OLD,NEW:NEW,ANCHOR:ANCHOR,PUT:PUT};
