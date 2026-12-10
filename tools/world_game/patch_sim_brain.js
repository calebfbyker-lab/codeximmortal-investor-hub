/* tools/world_game/patch_sim_brain.js: adds three small hooks to docs/world/lots/sim.js so a trained brain can choose a sim's next object action. Safe to run twice. Keeps line endings.
   Run from the repository root:  node tools/world_game/patch_sim_brain.js
   1. Sim.setBrain(fn): fn(sim, candidates) returns one candidate or null (idle). With no brain set the game plays exactly as before.
   2. Sim.candidates(sim): the legal object actions the built-in AI would consider (same filters, work excluded).
   3. Sim.score(sim, actionId, object): the built-in AI's own score, used as the teacher when training.
   No other part of sim.js changes. Simulation only. */
"use strict";
const fs=require("fs"),path=require("path");
const HOOK_FN="var brainFn=null;function candidates(s){var out=[];S.objs.forEach(function(o){if(o.h!==null&&o.h!==s.h)return;if(o.user&&o.user!==s.id)return;OBJ[o.type].acts.forEach(function(aid){if(aid===\"work\"||reason(s,aid,o))return;out.push({id:aid,obj:o.id,o:o});});});return out;} ";
const HOOK_USE="if(brainFn){var bcands=candidates(s),bpick=brainFn(s,bcands);return bpick?{id:bpick.id,obj:bpick.obj}:null;} ";
const HOOK_API="setBrain:function(f){brainFn=f||null;},candidates:candidates,score:function(s,aid,o){return scoreAct(s,aid,o);},";
const ANCHORS=[[/function chooseAuto\(s\)\{/g,"chooseAuto"],[/for\(i=0;i<S\.objs\.length;i\+\+\)\{var o=S\.objs\[i\];if\(o\.h!==null&&o\.h!==s\.h\)continue;/g,"candidate loop in chooseAuto"],[/simBy:simBy,/g,"exported API object"]];
function patch(src){
 if(src.indexOf("brainFn")>=0)return {text:src,ok:true,changed:false,why:""};
 for(const a of ANCHORS){const c=(src.match(a[0])||[]).length;if(c!==1)return {text:src,ok:false,changed:false,why:a[1]+" anchor found "+c+" times, expected exactly once"};}
 const out=src.replace(ANCHORS[0][0],m=>HOOK_FN+m).replace(ANCHORS[1][0],m=>HOOK_USE+m).replace(ANCHORS[2][0],m=>HOOK_API+m);
 try{new Function(out);}catch(e){return {text:src,ok:false,changed:false,why:"patched text does not parse: "+e.message};}
 return {text:out,ok:true,changed:true,why:""};}
if(require.main===module){
 const file=path.join(__dirname,"..","..","docs","world","lots","sim.js"),r=patch(fs.readFileSync(file,"utf8"));
 if(!r.ok){console.error("not patched: "+r.why);process.exit(1);}
 if(!r.changed)console.log("already patched, nothing to do");else{fs.writeFileSync(file,r.text);console.log("patched docs/world/lots/sim.js");}}
module.exports={patch,HOOK_FN,HOOK_USE,HOOK_API};
