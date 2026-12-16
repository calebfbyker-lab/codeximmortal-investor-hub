/* tools/world_game/patch_travel_busy.js: anchored patch (run after patch_regions_wiring.js) for two things seen in the first browser run with &regions=on.
   1. A sim on the road showed "Chatting" (the layer shows that for any busy marker). It now shows "Travelling".
   2. A city action on a sim that was travelling answered "Busy", and every sim sets off for work at 08:00, so almost every click did. The errand walker now asks the transit walker to stop the trip first (transit.cancel puts the sim at the door it is nearer to),
      and transit.js itself stops a trip when a new immediate order reaches Sim.queueAct (every HUD click on a life action).
   Edits (each anchor exactly once; all files checked before anything is written; marker LOTS-TRAVEL-FREE makes a second run do nothing):
     layer.js: the activity label. errands.js: a free option, the busy check, and install passing free.
   Usage: node tools/world_game/patch_travel_busy.js   (--check only reports). Tests: node --test tools/world_game/travel-busy-patch.test.js */
"use strict";
var fs=require("node:fs"),path=require("node:path");
var MARK="/* LOTS-TRAVEL-FREE */";
var ROOT=path.join(__dirname,"..","..","docs");
var FILES=[
 {file:"world/lots/layer.js",edits:[
  {name:"travelling label",find:'if(s.chat)return s.errand?"On a city errand":"Chatting";',put:MARK+'if(s.chat)return s.errand?"On a city errand":(s.chat.transit?"Travelling":"Chatting");'}]},
 {file:"world/lots/errands.js",edits:[
  {name:"free option",find:'exitFn=typeof o.exit==="function"?o.exit:null,',put:MARK+'exitFn=typeof o.exit==="function"?o.exit:null,freeFn=typeof o.free==="function"?o.free:null,'},
  {name:"busy check can free a travelling sim",find:'if(s.chat)return {ok:false,reason:"Busy"};',put:'if(s.chat&&!(freeFn&&freeFn(s)))return {ok:false,reason:"Busy"};'},
  {name:"install passes free",find:'exit:function(s){var T=root.LotsTransitInstance;return T&&T.active()?T.exitFor(s):null;},',put:'exit:function(s){var T=root.LotsTransitInstance;return T&&T.active()?T.exitFor(s):null;},free:function(s){var T=root.LotsTransitInstance;return !!(s.chat&&s.chat.transit&&T&&T.active()&&T.cancel(s));},'}]}];
function count(src,s){var n=0,i=src.indexOf(s);while(i>=0){n++;i=src.indexOf(s,i+s.length);}return n;}
function applyOne(spec,src){var out=src,i,e,n;
 if(src.indexOf("LOTS-TRAVEL-FREE")>=0)return {ok:true,changed:false,text:src,reason:"already applied"};
 for(i=0;i<spec.edits.length;i++){e=spec.edits[i];n=count(out,e.find);
  if(n===0)return {ok:false,text:src,reason:spec.file+": anchor not found: "+e.name+(spec.file==="world/lots/errands.js"?" (run patch_regions_wiring.js first)":"")};
  if(n>1)return {ok:false,text:src,reason:spec.file+": anchor found "+n+" times: "+e.name};
  out=out.split(e.find).join(e.put);}
 return {ok:true,changed:true,text:out,reason:"applied"};}
function apply(texts){var res={},i,r;
 for(i=0;i<FILES.length;i++){r=applyOne(FILES[i],texts[FILES[i].file]);if(!r.ok)return {ok:false,reason:r.reason};res[FILES[i].file]=r;}
 for(i=0;i<FILES.length;i++){try{new Function(res[FILES[i].file].text);}catch(err){return {ok:false,reason:FILES[i].file+": patched text does not parse: "+err.message};}}
 return {ok:true,files:res};}
if(require.main===module){
 var check=process.argv.indexOf("--check")>=0,texts={},r2,k;
 FILES.forEach(function(f){texts[f.file]=fs.readFileSync(path.join(ROOT,f.file),"utf8");});
 r2=apply(texts);
 if(!r2.ok){console.error("travel patch refused: "+r2.reason);process.exit(1);}
 for(k in r2.files){if(r2.files[k].changed&&!check)fs.writeFileSync(path.join(ROOT,k),r2.files[k].text);console.log("travel patch: "+(r2.files[k].changed?(check?"would apply":"applied"):r2.files[k].reason)+" ("+k+")");}}
module.exports={apply:apply,applyOne:applyOne,FILES:FILES,MARK:MARK};
