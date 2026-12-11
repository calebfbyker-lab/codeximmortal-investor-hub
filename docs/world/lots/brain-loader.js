/* world/lots/brain-loader.js: loads the adopted Lots brain (world/lots/brain.json) into the game, only when the address has ?brain=on.
   Before use it checks version 1, adopt true, the same network config as brain.js, and the right number of finite weights. Any failed check leaves the built-in utility AI in charge.
   It fetches one same-origin static file (world/lots/brain.json) and nothing else. No eval, no storage, no other network. Simulation only. */
(function(root,factory){var a=factory();if(typeof module==="object"&&module.exports)module.exports=a;else root.LotsBrainLoader=a;})(typeof self!=="undefined"?self:this,function(){
"use strict";
function check(Brain,j){
 if(!j||typeof j!=="object")return "not an object";
 if(j.version!==1)return "unsupported version";
 if(j.adopt!==true)return "not adopted";
 if(JSON.stringify(j.cfg)!==JSON.stringify(Brain.CFG))return "config mismatch";
 var n=Brain.off(Brain.CFG).total,i;
 if(!Array.isArray(j.theta)||j.theta.length!==n)return "weight count mismatch";
 for(i=0;i<n;i++)if(typeof j.theta[i]!=="number"||!isFinite(j.theta[i]))return "bad weight at "+i;
 return null;}
function apply(Sim,Brain,j){
 if(!Sim||typeof Sim.setBrain!=="function"||typeof Sim.candidates!=="function")return {ok:false,why:"sim has no brain hooks"};
 var why=check(Brain,j);if(why)return {ok:false,why:why};
 var th=Float64Array.from(j.theta),cfg=Brain.CFG;
 Sim.setBrain(function(s,cs){return Brain.pick(cfg,th,Sim,s,cs);});
 return {ok:true,params:th.length,eval:j.eval||null};}
function wanted(search){return /[?&]brain=on\b/.test(String(search||""));}
function install(root,fetchFn){
 root=root||(typeof window!=="undefined"?window:self);
 if(!wanted(root.location&&root.location.search))return null;
 var Sim=root.LotsSim,Brain=root.LotsBrain,f=fetchFn||root.fetch;
 function say(m){try{if(root.console&&root.console.info)root.console.info("[lots brain] "+m);}catch(e){}}
 if(!Sim||!Brain||typeof f!=="function"){say("not started: missing sim, brain.js or fetch");return null;}
 var st={status:"loading",why:null};root.LotsBrainStatus=st;
 f("world/lots/brain.json",{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}).then(function(j){
  var r=apply(Sim,Brain,j);st.status=r.ok?"on":"off";st.why=r.ok?null:r.why;
  say(r.ok?"on: "+r.params+" weights, held-out "+(r.eval?r.eval.net+" vs utility "+r.eval.utility:"n/a"):"off ("+r.why+"); the built-in AI stays in charge");
 }).catch(function(e){st.status="off";st.why=String(e&&e.message||e);say("off ("+st.why+"); the built-in AI stays in charge");});
 return st;}
return {check:check,apply:apply,wanted:wanted,install:install};
});
