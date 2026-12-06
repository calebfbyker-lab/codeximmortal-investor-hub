/* world/game/tuning.js: every number the game uses, with its allowed range. Pure code: no DOM, no network, no storage.
   Loads as window.WorldGameTuning and with require() in Node. The defaults are the starting guesses in docs/GAME-DESIGN.md
   section 11 (plus a few the design left to the build). They have not been balance-tested against real play.
   Overrides come from the address as ?tune=key:value,key:value and are clamped to the ranges below. */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.WorldGameTuning=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
/* key: [default, min, max, integer?] */
var SPEC={
 startCash:[100,0,10000,0],startTreasury:[200,0,100000,0],seasonTicks:[100,10,1000,1],simPerHouse:[4,1,12,1],
 kingSeasons:[3,1,20,1],challengeSeasons:[2,1,10,1],noConfidence:[0.6,0.3,0.95,0],margin:[0.05,0,0.5,0],rubber:[0.5,0,0.9,0],
 wCap:[0.35,0,1,0],wLink:[0.2,0,1,0],wRes:[0.2,0,1,0],wEarn:[0.25,0,1,0],
 income:[1,0.1,20,0],upkeep:[0.7,0,5,0],tax:[0.1,0,0.5,0],capGain:[0.02,0,1,0],trainCost:[10,1,1000,0],
 hoardBleed:[0.02,0,0.5,0],hoardCap:[400,50,100000,0],agentHoard:[150,20,100000,0],protectSeasons:[1,0,10,1],
 marketFee:[0.05,0,0.5,0],band:[0.3,0.05,0.9,0],refBase:[8,1,100,0],buyChance:[0.3,0,1,0],blockRate:[0.02,0,0.5,0],arsenalCap:[6,0,20,1],
 labUpkeep:[1.5,0,50,0],labUpCost:[150,10,10000,0],meshUpkeep:[2,0,50,0],meshCost:[60,10,10000,0],itemUpkeepRate:[0.05,0,1,0],repairCost:[3,0,100,0],
 designCost:[20,1,1000,0],itemLife:[600,50,10000,1],buildTicks:[5,1,50,1],labSlots:[2,1,10,1],itemBudgetBase:[12,6,30,1],itemBudgetStep:[4,0,10,1],itemDepthCap:[5,1,10,1],variantsPerParent:[4,1,10,1],
 defectChance:[0.1,0,1,0],poisonChance:[0.03,0,1,0],testMin:[0.35,0,1,0],scrapRefund:[0.3,0,1,0],counterMult:[1.25,1,3,0],wear:[1,0,5,0],faultChance:[0.05,0,1,0],
 warRounds:[3,1,9,1],warsPerSeason:[2,0,10,1],warLead:[3,1,20,1],warTrust:[10,0,50,0],warLoot:[0.02,0,0.5,0],deathLoser:[0.06,0,1,0],deathWinner:[0.02,0,1,0],
 delegationWars:[2,1,10,1],delegationSeasons:[1,1,10,1],
 meshWindow:[3,1,20,1],meshRate:[0.1,0,1,0],spoofRate:[0.05,0,1,0],meshThreshold:[0.55,0,1,0],meshStage:[3,1,7,1],trustMin:[0.4,0,1,0],trustBeta:[0.9,0,1,0],
 wSensor:[0.35,0,1,0],wStage:[0.25,0,1,0],wOverlap:[0.25,0,1,0],wTrust:[0.15,0,1,0],drift:[0.5,0,2,0],overlapMin:[0.5,0,1,0],meshDefense:[1.1,1,2,0]
};
function defaults(){var o={},k;for(k in SPEC)o[k]=SPEC[k][0];return o;}
function resolve(over){var o=defaults(),k,v,s;over=over||{};
 for(k in SPEC)if(Object.prototype.hasOwnProperty.call(over,k)){v=Number(over[k]);if(!isFinite(v))continue;s=SPEC[k];v=Math.min(s[2],Math.max(s[1],v));if(s[3])v=Math.round(v);o[k]=v;}
 return o;}
function parse(q){var m=/[?&]tune=([^&]*)/.exec(String(q||"")),o={},parts,i,kv;if(!m)return o;parts=m[1].split(",");
 for(i=0;i<parts.length&&i<80;i++){kv=parts[i].split(":");if(kv.length===2&&Object.prototype.hasOwnProperty.call(SPEC,kv[0])&&/^-?\d{1,6}(\.\d{1,4})?$/.test(kv[1]))o[kv[0]]=Number(kv[1]);}
 return o;}
function toQuery(over){var r=resolve(over),d=defaults(),k,out=[];for(k in SPEC)if(r[k]!==d[k])out.push(k+":"+r[k]);return out.length?"tune="+out.join(","):"";}
return {SPEC:SPEC,defaults:defaults,resolve:resolve,parse:parse,toQuery:toQuery};
});
