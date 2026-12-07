/* world/game/autopilot.js: the automatic steward for the game, and the numbers it can change (docs/GAME-DESIGN.md). Pure code: no DOM, no network, no storage, no randomness.
   It acts only through the kernel's own act() calls, so every kernel rule still applies to it: war still needs a delegation, items are still certified through the ledger,
   mesh cards still only say "watch more", and tuning ranges and rule checks (problems()) are unchanged. It cannot edit rules, labels or tuning; it only decides what the steward would decide.
   Policy numbers (THETA) are searched by tools/world_game/loop.js. Predictions come from learn.js: at every season boundary a model estimates each house's chance of holding the crown at the next boundary,
   from twelve features that include whether the house is the king now, for how many seasons, and how many agents it has.
   What it does each tick: certify a tested item whose test fitness is at least certFit and refuse the rest; clear containment faults; authorize a purge when the mesh raises one; hold every other card;
   grant a war delegation (wars, one season, restrictive or measured) only when the most likely crown holder has at least warOdds; and at each season boundary lower the arsenal cap of any house whose predicted
   odds reach capOdds to capValue (a catch-up lever against snowballing). Everything here is simulation. Loads as window.WorldGameAutopilot and with require() in Node. Tests: node --test "tools/world_game/*.test.js" */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.WorldGameAutopilot=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
/* key: [default, min, max, integer?] */
var SPEC={certFit:[0.35,0.2,0.9,0],wars:[2,0,4,1],profile:[0,0,1,1],warOdds:[0.3,0.1,0.95,0],capOdds:[0.5,0.1,0.95,0],capValue:[6,1,12,1]},
 PROFILES=["restrictive","measured"],
 FEATURES=["K","K_vs_median","log_treasury","lab","mesh","trust","certified_items","war_balance","links","is_king","seasons_as_king","alive_agents"];
function clamp(v,lo,hi){return v<lo?lo:v>hi?hi:v;}
function defaults(){var o={},k;for(k in SPEC)o[k]=SPEC[k][0];return o;}
function resolve(over){var o=defaults(),k,v,s;over=over||{};
 for(k in SPEC)if(Object.prototype.hasOwnProperty.call(over,k)){v=Number(over[k]);if(!isFinite(v))continue;s=SPEC[k];v=clamp(v,s[1],s[2]);if(s[3])v=Math.round(v);o[k]=v;}
 return o;}
function features(s,h){var c=0,n=0,i,it,k=s.king.house===h.id;for(i=0;i<s.items.length;i++){it=s.items[i];if(it.house===h.id&&it.status==="certified"&&it.dur>0)c++;}
 for(i=0;i<s.agents.length;i++)if(s.agents[i].house===h.id&&s.agents[i].alive)n++;
 return [h.K,h.K-s.med,Math.log(1+Math.max(0,h.treasury)),h.lab,h.mesh?1:0,h.trust/100,c,h.wins-h.losses,h.links,k?1:0,k?s.season-s.king.since:0,n];}
function oddsOf(model,s,L){var o={},tot=0,i,p;
 for(i=0;i<s.houses.length;i++){p=model?L.predict(model,features(s,s.houses[i])):1;o[s.houses[i].id]=p;tot+=p;}
 for(i=0;i<s.houses.length;i++)o[s.houses[i].id]=tot>0?o[s.houses[i].id]/tot:1/s.houses.length;return o;}
function capOf(s,h){return s.caps[h.id]!==undefined?s.caps[h.id]:s.tune.arsenalCap;}
function make(theta,model,G,L){var th=resolve(theta),odds=null;
 return function(s){var i,it,k,h,best=0,want,id;
  for(i=0;i<s.items.length;i++){it=s.items[i];if(it.status==="tested")G.act(s,it.test&&it.test.fit>=th.certFit?{type:"certify",id:it.id}:{type:"refuse",id:it.id});}
  for(i=0;i<s.houses.length;i++)if(s.houses[i].fault)G.act(s,{type:"clearFault",house:s.houses[i].id});
  for(i=0;i<s.cards.length;i++){k=s.cards[i];if(k.status!=="pending")continue;
   if(k.kind==="purge"&&k.tag!==null&&k.tag in s.feeds){G.act(s,{type:"purge",feed:k.tag});G.act(s,{type:"resolveCard",id:k.id,choice:"approve"});}
   else G.act(s,{type:"resolveCard",id:k.id,choice:"hold"});}
  if(s.tick%s.tune.seasonTicks===0){odds=oddsOf(model,s,L);
   for(i=0;i<s.houses.length;i++){h=s.houses[i];want=odds[h.id]>=th.capOdds?Math.min(th.capValue,s.tune.arsenalCap):s.tune.arsenalCap;if(capOf(s,h)!==want)G.act(s,{type:"setCap",house:h.id,cap:want});}}
  if(th.wars>0&&!s.delegation&&!s.pending){if(!odds)odds=oddsOf(model,s,L);for(id in odds)if(odds[id]>best)best=odds[id];
   if(best>=th.warOdds)G.act(s,{type:"grantWar",wars:th.wars,seasons:1,profile:PROFILES[th.profile]});}
  return s;};}
return {SPEC:SPEC,PROFILES:PROFILES,FEATURES:FEATURES,defaults:defaults,resolve:resolve,features:features,oddsOf:oddsOf,make:make};
});
