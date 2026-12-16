/* tools/world_game/patch_travel_label.js: anchored patch (run after patch_travel_busy.js) that makes the label of a travelling sim say where it is going and how long is left.
   "Offer Architect . Travelling to Research Lab . 12 min . simulation", or "Leaving for Research Lab . 23 min" while a sim waits at home for its own start time (the staggered 08:00 commute).
   The words come from sim.tr.name, sim.tr.hold and sim.tr.eta, which transit.js keeps up to date; a trip without them still reads "Travelling".
   Edits (each anchor exactly once; marker LOTS-TRAVEL-LABEL makes a second run do nothing): docs/world/lots/layer.js only.
   Usage: node tools/world_game/patch_travel_label.js   (--check only reports). Tests: node --test tools/world_game/travel-label-patch.test.js */
"use strict";
var fs=require("node:fs"),path=require("node:path");
var MARK="/* LOTS-TRAVEL-LABEL */";
var FILE=path.join(__dirname,"..","..","docs","world","lots","layer.js");
var FN=MARK+'function travelText(s){var t=s.tr;if(!t)return "Travelling";return (t.hold>0?"Leaving for ":"Travelling to ")+(t.name||"the city")+(t.eta>=0?" \\u00b7 "+Math.max(1,Math.ceil(t.eta))+" min":"");}\n';
var EDITS=[
 {name:"travel text function",find:'function actLabel(s){',put:FN+'function actLabel(s){'},
 {name:"label uses it",find:'(s.chat.transit?"Travelling":"Chatting")',put:'(s.chat.transit?travelText(s):"Chatting")'}];
function count(src,s){var n=0,i=src.indexOf(s);while(i>=0){n++;i=src.indexOf(s,i+s.length);}return n;}
function apply(src){var out=src,i,e,n;
 if(src.indexOf("LOTS-TRAVEL-LABEL")>=0)return {ok:true,changed:false,text:src,reason:"already applied"};
 for(i=0;i<EDITS.length;i++){e=EDITS[i];n=count(out,e.find);
  if(n===0)return {ok:false,text:src,reason:"anchor not found: "+e.name+(i===1?" (run patch_travel_busy.js first)":"")};
  if(n>1)return {ok:false,text:src,reason:"anchor found "+n+" times: "+e.name};
  out=out.split(e.find).join(e.put);}
 try{new Function(out);}catch(err){return {ok:false,text:src,reason:"patched text does not parse: "+err.message};}
 return {ok:true,changed:true,text:out,reason:"applied"};}
if(require.main===module){
 var check=process.argv.indexOf("--check")>=0,src=fs.readFileSync(FILE,"utf8"),r=apply(src);
 if(!r.ok){console.error("travel label patch refused: "+r.reason);process.exit(1);}
 if(r.changed&&!check)fs.writeFileSync(FILE,r.text);
 console.log("travel label patch: "+(r.changed?(check?"would apply":"applied"):r.reason)+" ("+FILE+")");}
module.exports={apply:apply,EDITS:EDITS,MARK:MARK};
