/* world/game/agents-wire.js: connects simulation agent actions (actions.js) and house rivalries (rivalry.js) to the running game. It does nothing unless the address has ?game=on&agents=on.
   WHAT IT DOES: it waits for window.__game (the steward panel), then every half second checks whether a new kernel season has begun; when one has, every living simulation agent takes its one action for the season (WorldGameActions.run),
   and the panel is redrawn. It adds one panel section, "Agent actions", under the renovation proposals (or under the game panel): the counts of each action so far, the rivalries between houses with their intensity, and the latest actions in plain words.
   It registers one CityAPI frame hook that draws each rivalry as a pair of red-orange lines between the two houses (lines only, nothing solid; hotter rivalries arch higher). window.__agents exposes active(), run(), summary(). With &gov=on it also loads world/game/government.js (the elected government); with &verbs=on it loads world/game/verbs.js (the verb catalog v2, which replaces the agent action chooser; build, trade and compete still resolve through actions.js).
   WHAT IT DOES NOT DO: it never declares or settles a war, certifies an item or edits canon (those stay with the steward); it does not move the Lots sims (the friendship pull in rivalry.js and the war-target weights are not connected yet).
   SAVES: the game panel's browser save replays only the steward's actions, so a game saved with agent actions on reloads without them. Treat an agents-on game as a session and use Restart to begin again.
   Everything is simulation; Codex cash is a game score, not money. No network, eval, storage or innerHTML. Loads as window.WorldGameAgents and with require() in Node. Tests: node --test tools/world_game/agents-wire.test.js */
(function(root,factory){var a=factory();if(typeof module==="object"&&module.exports)module.exports=a;else{root.WorldGameAgents=a;a.boot(root);}})(typeof self!=="undefined"?self:this,function(){
"use strict";
var POLL=500,SHOW=10;
function enabled(search){var s=String(search||"");return /[?&]game=on\b/.test(s)&&/[?&]agents=on\b/.test(s);}
function houseName(k,id){var i;for(i=0;i<(k.houses||[]).length;i++)if(k.houses[i].id===id)return k.houses[i].name;return String(id);}
function houseIndex(k){var m={},i;for(i=0;i<(k.houses||[]).length;i++)m[k.houses[i].id]=i;return m;}
function summary(A,RV,k){var c=A.counts(k),n=0,key;for(key in c)n+=c[key];
 return {counts:c,total:n,rivals:RV.list(k).map(function(r){return {a:houseName(k,r.a),b:houseName(k,r.b),intensity:r.intensity};}),
  log:A.log(k).slice(0,SHOW).map(function(l){return {season:l.season,text:l.text};})};}
function para(doc,text,css){var p=doc.createElement("p");p.style.cssText=css||"margin:2px 0;font-size:12px";p.textContent=text;return p;}
function renderBox(doc,box,sum){var keys=Object.keys(sum.counts).sort(),i;
 while(box.firstChild)box.removeChild(box.firstChild);
 box.appendChild(para(doc,sum.total?sum.total+" actions so far: "+keys.map(function(k){return k+" "+sum.counts[k];}).join(", ")+".":"No agent has acted yet. Agents act once per season."));
 box.appendChild(para(doc,sum.rivals.length?"Rivalries: "+sum.rivals.map(function(r){return r.a+" and "+r.b+" (intensity "+r.intensity+")";}).join("; ")+".":"No rivalries."));
 for(i=0;i<sum.log.length;i++)box.appendChild(para(doc,"season "+sum.log[i].season+": "+sum.log[i].text,"font-size:11px;color:#5b3fa0"));}
function boot(root){var search=(root.location&&root.location.search)||"",doc=root.document,api=root.CityAPI,sec=null,box=null,last="",warned=false;
 if(!/[?&]game=on\b/.test(search))return null;
 if(!enabled(search)){root.__agents={active:function(){return false;},reason:"needs &agents=on"};return root.__agents;}
 function warn(m){if(warned)return;warned=true;try{console.warn("game agents: "+m);}catch(e){}}
 function ks(){return root.__game&&typeof root.__game.state==="function"?root.__game.state():null;}
 function mods(){return root.WorldGameActions&&root.WorldGameRivalry?{A:root.WorldGameActions,RV:root.WorldGameRivalry}:null;}
 root.__agents={active:function(){return true;},
  run:function(){var k=ks(),m=mods();return k&&m?m.A.run(k):[];},
  summary:function(){var k=ks(),m=mods();return k&&m?summary(m.A,m.RV,k):null;}};
 if(/[?&]gov=on\b/.test(search)&&doc&&doc.body&&typeof doc.createElement==="function"&&!root.WorldGameGovernment){var gv=doc.createElement("script");gv.src="world/game/government.js";doc.body.appendChild(gv);}
 if(/[?&]verbs=on\b/.test(search)&&doc&&doc.body&&typeof doc.createElement==="function"&&!root.WorldGameVerbs){var vb=doc.createElement("script");vb.src="world/game/verbs.js";doc.body.appendChild(vb);}
 if(api&&typeof api.onFrame==="function")api.onFrame("game-agents",function(c){var k=ks(),m=mods(),g3=root.__game3d,pos;
  if(!k||!m||!g3||typeof g3.layout!=="function")return;pos=g3.layout();if(!Array.isArray(pos)||!pos.length)return;m.RV.draw(c,k,pos,houseIndex(k));});
 if(typeof root.setInterval==="function")root.setInterval(function(){var k,m,res=[],anchor,host,h,bd,ex,sum,sig;
  if(doc&&doc.hidden)return;k=ks();m=mods();if(!k||!m)return;
  try{res=m.A.run(k);}catch(e){warn(e&&e.message?e.message:String(e));}
  if(res.length&&root.__game&&typeof root.__game.render==="function"){try{root.__game.render();}catch(e){warn(e&&e.message?e.message:String(e));}}
  if(!doc||typeof doc.createElement!=="function")return;
  if(!sec){anchor=doc.getElementById&&(doc.getElementById("game-proposals")||doc.getElementById("game-panel"));host=anchor&&anchor.parentNode;if(!host)return;
   sec=doc.createElement("section");sec.id="game-agents";sec.setAttribute("aria-label","Agent actions, simulation");
   sec.style.cssText="margin-top:12px;padding:12px;border:1px solid #5b3fa0;border-radius:8px;background:#faf8ff;color:#241f18";
   h=doc.createElement("h2");h.style.cssText="margin:0 0 4px;font-size:16px";h.textContent="Agent actions";
   bd=doc.createElement("span");bd.textContent="simulation";bd.style.cssText="background:#5b3fa0;color:#fff;border-radius:3px;padding:0 5px;margin-left:6px;font-size:11px";h.appendChild(bd);sec.appendChild(h);
   ex=para(doc,"Once per season every living simulation agent takes one action: campaign for the crown, name or fight a rival house, ask for a truce, build the lab or mesh, sell, buy or barter an item, or propose a building change. War, certification and canon stay with the steward. A game with agent actions on is not restored exactly by the browser save, so use Restart to begin again.","margin:0 0 6px;font-size:13px");
   sec.appendChild(ex);box=doc.createElement("div");sec.appendChild(box);host.insertBefore(sec,anchor.nextSibling);}
  sum=summary(m.A,m.RV,k);sig=JSON.stringify(sum);if(sig!==last){last=sig;renderBox(doc,box,sum);}},POLL);
 return root.__agents;}
return {POLL:POLL,enabled:enabled,summary:summary,renderBox:renderBox,houseIndex:houseIndex,boot:boot};
});
