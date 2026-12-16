/* world/game/ledger.js: the action ledger. One book for what a simulation agent does in a season, so the ten verbs (verbs.js) and the conflict actions (actions.js: campaign, rival, truce, fight) are no longer separate score books.
   BUDGET: every living simulation agent has two slots a season: one VERB slot and one CONFLICT slot. The verb slot is the verb that verbs.js chooses (when that verb is "compete" it also uses the conflict slot).
   After the verbs have run, an agent whose conflict slot is still free may take one conflict action (campaign, rival, truce or fight) chosen from the same scores, cooldowns and repeat penalty that actions.js uses (cool and used in its store).
   So in one season an agent can both build or trade AND campaign or fight; it can never take two verbs or two conflict actions. Every action is written to the ledger (season, tick, agent, id, slot, source, ok, text) and also to the actions.js log and counts, so the Agent actions panel shows it.
   canAct(ks, agentId, slot) tells any other code (the HUD) whether a slot is still free; record(ks, row) lets manual actions use the same book.
   WHAT IT DOES NOT DO: it never declares or settles a war, certifies an item or edits canon, and it respects steward freezes because it resolves through actions.js. It writes no kernel field of its own; it keeps a hidden store (ks.__ledger) and does not replay in saves.
   WIRING: loads only with ?game=on&agents=on&verbs=on&ledger=on (agents-wire.js loads it, see tools/world_game/patch_ledger_loader.js). It waits for verbs.js to take over WorldGameActions.run, then wraps that function.
   Loads as window.WorldGameLedger and with require() in Node. No network, eval, storage or innerHTML. Simulation only; Codex cash is a game score, not money. Tests: node --test tools/world_game/ledger.test.js */
(function(root,factory){var l=factory();if(typeof module==="object"&&module.exports)module.exports=l;else{root.WorldGameLedger=l;l.boot(root);}})(typeof self!=="undefined"?self:this,function(){
"use strict";
var CONFLICT=["campaign","rival","truce","fight"],SLOTS={verb:1,conflict:1},MIN_SCORE=0.2,MAX_ROWS=240,MAX_LOG=60,KEEP=3;
function hs(s){var h=2166136261,i;for(i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function store(ks){if(!ks||typeof ks!=="object")return null;
 if(!ks.__ledger)Object.defineProperty(ks,"__ledger",{value:{lastSeason:0,rows:[],slots:{}},enumerable:false,writable:true,configurable:true});return ks.__ledger;}
function key(season,agent,slot){return season+":"+agent+":"+slot;}
function canAct(ks,agentId,slot){var S=store(ks);return !!S&&(S.slots[key(ks.season||0,agentId,slot)]||0)<(SLOTS[slot]||0);}
function record(ks,row){var S=store(ks),k;if(!S||!row||!SLOTS[row.slot])return false;
 S.rows.unshift({season:ks.season||0,tick:ks.tick||0,agent:row.agent,id:row.id,slot:row.slot,source:row.source||"manual",ok:!!row.ok,text:row.text||""});if(S.rows.length>MAX_ROWS)S.rows.pop();
 if(row.ok){k=key(ks.season||0,row.agent,row.slot);S.slots[k]=(S.slots[k]||0)+1;}return true;}
function prior(S,season){var k,p;for(k in S.slots){p=parseInt(k,10);if(season-p>=KEEP)delete S.slots[k];}}
function actors(ks){return ks.agents.filter(function(a){return a.kind==="sim"&&a.alive;});}
function pickConflict(ks,A,a){var sc=A.plan(ks,a),AS=A.store(ks),season=ks.season||0,best=null,bs=MIN_SCORE,i,id,v;
 for(i=0;i<CONFLICT.length;i++){id=CONFLICT[i];if((AS.cool[a.id+":"+id]||0)>season)continue;
  v=(sc[id]||0)+(hs(String(ks.seed)+":"+(ks.tick||0)+":"+a.id+":"+id)%1000)/1000*0.15-Math.min(0.3,0.06*(AS.used[a.id+":"+id]||0));if(v>bs){bs=v;best=id;}}
 return best;}
function say(ks,A,a,id,text){var AS=A.store(ks);if(!AS)return;AS.log.unshift({tick:ks.tick||0,season:ks.season||0,agent:a.id,action:id,text:text});if(AS.log.length>MAX_LOG)AS.log.pop();AS.count[id]=(AS.count[id]||0)+1;}
function conflictStep(ks,A,a){var id=pickConflict(ks,A,a),AS=A.store(ks),r;if(!id)return null;
 r=A.resolve(ks,a,id);AS.cool[a.id+":"+id]=(ks.season||0)+2;
 if(r.ok){AS.used[a.id+":"+id]=(AS.used[a.id+":"+id]||0)+1;say(ks,A,a,id,r.text);record(ks,{agent:a.id,id:id,slot:"conflict",source:"ledger",ok:true,text:r.text});}
 return {agent:a.id,action:id,ok:r.ok,text:r.text,slot:"conflict",source:"ledger"};}
function run(ks,deps){var S=store(ks),out=[],first,i,a,o,second=[];
 if(!S||!deps||typeof deps.first!=="function"||!deps.A||!(ks.season>S.lastSeason))return out;
 prior(S,ks.season);first=deps.first(ks)||[];S.lastSeason=ks.season;out=first.slice();
 for(i=0;i<first.length;i++){o=first[i];if(!o||o.action==="idle"||!o.ok)continue;record(ks,{agent:o.agent,id:o.action,slot:"verb",source:"verbs",ok:true,text:o.text});if(o.action==="compete")record(ks,{agent:o.agent,id:"compete",slot:"conflict",source:"verbs",ok:true,text:o.text});}
 actors(ks).forEach(function(x){if(!canAct(ks,x.id,"conflict"))return;var r=conflictStep(ks,deps.A,x);if(r)second.push(r);});
 return out.concat(second);}
function summary(ks){var S=store(ks),by={},n=0,i;if(!S)return {total:0,bySlot:{},rows:[]};
 for(i=0;i<S.rows.length;i++)if(S.rows[i].ok){by[S.rows[i].slot]=(by[S.rows[i].slot]||0)+1;n++;}
 return {total:n,bySlot:by,rows:S.rows.slice(0,20)};}
function enabled(s){s=String(s||"");return /[?&]game=on\b/.test(s)&&/[?&]agents=on\b/.test(s)&&/[?&]verbs=on\b/.test(s)&&/[?&]ledger=on\b/.test(s);}
function boot(root){var search=(root.location&&root.location.search)||"",tries=0,timer=null;
 if(!enabled(search)){root.__ledger={active:function(){return false;},reason:"needs ?game=on&agents=on&verbs=on&ledger=on"};return root.__ledger;}
 function ks(){return root.__game&&typeof root.__game.state==="function"?root.__game.state():null;}
 function wrap(){var A=root.WorldGameActions,prev;if(!A||typeof A.run!=="function"||A.verbs!==true||A.ledger===true)return false;
  prev=A.run;A.run=function(k){return run(k,{first:prev,A:A});};A.ledger=true;return true;}
 root.__ledger={active:function(){return !!(root.WorldGameActions&&root.WorldGameActions.ledger===true);},slots:SLOTS,summary:function(){var k=ks();return k?summary(k):null;},canAct:function(id,slot){var k=ks();return k?canAct(k,id,slot):false;}};
 if(!wrap()&&typeof root.setInterval==="function"){timer=root.setInterval(function(){tries++;if(wrap()||tries>=80){root.clearInterval(timer);if(!root.__ledger.active()){try{console.warn("ledger: verbs.js did not take over actions.run; the ledger is off");}catch(e){}}}},250);}
 return root.__ledger;}
return {CONFLICT:CONFLICT,SLOTS:SLOTS,store:store,canAct:canAct,record:record,run:run,summary:summary,pickConflict:pickConflict,enabled:enabled,boot:boot};
});
