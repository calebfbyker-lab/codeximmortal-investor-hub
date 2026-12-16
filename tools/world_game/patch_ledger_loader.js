/* tools/world_game/patch_ledger_loader.js: anchored patch that lets agents-wire.js load the action ledger (world/game/ledger.js) when the address has &ledger=on (with game, agents and verbs on).
   One edit in docs/world/game/agents-wire.js: after the line that loads verbs.js, a line that loads ledger.js. The anchor must be found exactly once; the marker LOTS-LEDGER-LOADER makes a second run do nothing.
   Usage: node tools/world_game/patch_ledger_loader.js   (--check only reports). Tests: node --test tools/world_game/ledger-loader-patch.test.js */
"use strict";
var fs=require("node:fs"),path=require("node:path");
var FILE=path.join(__dirname,"..","..","docs","world","game","agents-wire.js");
var ANCHOR='var vb=doc.createElement("script");vb.src="world/game/verbs.js";doc.body.appendChild(vb);}';
var PUT=ANCHOR+'\n /* LOTS-LEDGER-LOADER */if(/[?&]ledger=on\\b/.test(search)&&/[?&]verbs=on\\b/.test(search)&&doc&&doc.body&&typeof doc.createElement==="function"&&!root.WorldGameLedger){var lg=doc.createElement("script");lg.src="world/game/ledger.js";doc.body.appendChild(lg);}';
function count(src,s){var n=0,i=src.indexOf(s);while(i>=0){n++;i=src.indexOf(s,i+s.length);}return n;}
function apply(src){var n,out;
 if(src.indexOf("LOTS-LEDGER-LOADER")>=0)return {ok:true,changed:false,text:src,reason:"already applied"};
 n=count(src,ANCHOR);if(n===0)return {ok:false,text:src,reason:"anchor not found (the line that loads verbs.js)"};if(n>1)return {ok:false,text:src,reason:"anchor found "+n+" times"};
 out=src.split(ANCHOR).join(PUT);try{new Function(out);}catch(e){return {ok:false,text:src,reason:"patched text does not parse: "+e.message};}
 return {ok:true,changed:true,text:out,reason:"applied"};}
if(require.main===module){var check=process.argv.indexOf("--check")>=0,src=fs.readFileSync(FILE,"utf8"),r=apply(src);
 if(!r.ok){console.error("ledger loader patch refused: "+r.reason);process.exit(1);}
 if(r.changed&&!check)fs.writeFileSync(FILE,r.text);console.log("ledger loader patch: "+(r.changed?(check?"would apply":"applied"):r.reason)+" ("+FILE+")");}
module.exports={apply:apply,ANCHOR:ANCHOR,PUT:PUT};
