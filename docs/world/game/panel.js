/* world/game/panel.js: the text-only steward panel for the game kernel (docs/GAME-DESIGN.md). It does nothing unless the address has ?game=on.
   It loads docs/crx-agents.json from the same site (one static file, the only request it makes), creates a WorldGame from it, and shows the seven houses,
   the steward's choices (certify or refuse items, answer escalation cards, grant or revoke war permission, freeze trade, war or the lab) and the log.
   It also loads world/game/city3d.js, which draws the houses in the classic 3D city above through CityAPI (installed by v1api.js). Each house row has a Fly button
   that moves the camera to that house through window.__game3d.flyTo (it warns and does nothing if the 3D layer is not ready), and clicking a house row selects
   that house: the row is highlighted, the camera flies there and the house gets a crown-colored pad in the 3D view (window.__game.select does the same from outside).
   Everything it shows is simulation: violet badges, a banner, and "Codex cash" is labeled a simulation score, not money. Registry figures are labeled illustrations.
   Address options: gseed=N (seed), tune=key:value,... (see world/game/tuning.js). If world/game/persist.js is loaded first, the game is saved in this browser only (nothing is sent anywhere); Restart or Forget removes it. Without that file nothing is stored.
   Bridge mode (?game=on&bridge=on, with ?world=on for the city): the panel steps nothing itself and loads no saved game; it loads world/game/bridge.js and hands it
   this kernel, so the Lots life sim drives the kernel clock and the kernel decides the crown. Restart restarts both games and re-hands the fresh kernel to the bridge.
   No AI calls, no eval, no innerHTML; browser storage is touched only by world/game/persist.js. The panel was seen rendering in Chrome (owner screenshot, 2026-12-07); a played season has not been verified. The panel opens with a collapsible How to play that teaches the steward role in the first season. Tests: node --test "tools/world_game/*.test.js" */
(function(){
"use strict";
if(!/[?&]game=on\b/.test(location.search))return;
var W=window,doc=document;
function warn(m){try{console.warn("game panel: "+m);}catch(e){}}
function ready(fn){if(doc.readyState==="loading")doc.addEventListener("DOMContentLoaded",fn);else fn();}
ready(function(){
 var G=W.WorldGame,T=W.WorldGameTuning,host=doc.getElementById("city-section");
 if(!G||!T||!host||typeof W.fetch!=="function"){warn("skipped: kernel, tuning, host or fetch missing");return;}
 W.fetch("crx-agents.json").then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}).then(function(reg){start(G,T,host,reg);}).catch(function(e){warn("skipped: "+e.message);});
});
function start(G,T,host,reg){
 var m=/[?&]gseed=(\d{1,10})/.exec(location.search),seed=m?Number(m[1]):1,tune=T.parse(location.search),s=G.create({seed:seed,registry:reg,tune:tune}),playing=false,timer=null,lastSeason=0,failed="";
 var BR=/[?&]bridge=on\b/.test(location.search);
 var selHouse=null;
 var P=!BR&&W.WorldGamePersist&&typeof W.WorldGamePersist.session==="function"?W.WorldGamePersist.session({game:G,seed:seed,tune:tune,registry:reg}):null,saveNote="",saveEl=null;
 function saveText(r){return r.ok?"Saved in this browser only, at tick "+r.tick+". Restart or Forget removes it.":"Not saved: "+r.reason;}
 function autoload(){if(!P||!P.has())return;var r=P.load();if(r.ok){s=r.state;saveNote="Loaded the game saved in this browser, at tick "+r.tick+".";}else saveNote="Saved game not loaded: "+r.reason;}
 function el(tag,text,css){var e=doc.createElement(tag);if(text!==null&&text!==undefined)e.textContent=text;if(css)e.style.cssText=css;return e;}
 function clear(n){while(n.firstChild)n.removeChild(n.firstChild);}
 function badge(){return el("span","simulation","background:#5b3fa0;color:#fff;border-radius:3px;padding:0 5px;margin-left:6px;font-size:11px");}
 function btn(text,fn,title){var b=el("button",text,"font-size:12px;padding:2px 9px;margin:2px 4px 2px 0");b.type="button";if(title)b.title=title;
  b.addEventListener("click",function(){try{fn();}catch(e){warn("action failed: "+e.message);}render();});return b;}
 function houseName(v,id){var i;for(i=0;i<v.houses.length;i++)if(v.houses[i].id===id)return v.houses[i].name;return String(id);}
 function leaderText(id){var i;for(i=0;i<s.agents.length;i++)if(s.agents[i].id===id)return s.agents[i].name+" ("+id+", illustration)";return String(id);}
 function flyCell(h){var td=el("td",null,"padding:2px 8px;border-bottom:1px solid #eee8f7");
  td.appendChild(btn("Fly",function(){var g3=W.__game3d;if(!g3||typeof g3.flyTo!=="function"||!g3.flyTo(h.id))warn("3D view not ready");},"Move the camera to "+h.name));return td;}
 function stop(){playing=false;if(timer){W.clearInterval(timer);timer=null;}}
 function advance(n){if(BR){warn("bridge on: the Lots life sim owns the kernel clock");return;}var i;for(i=0;i<n;i++)G.step(s);}
 function act(a){var r=G.act(s,a);if(r&&r.ok===false)warn(r.reason);else if(P)P.note(s,a);return r;}
 function selectHouse(id){selHouse=id;if(W.__game3d&&typeof W.__game3d.select==="function"){W.__game3d.select(id);return;}render();}
 function offBridge(){try{if(W.CityAPI&&typeof W.CityAPI.off==="function")W.CityAPI.off("lots-kernel-bridge");}catch(e){}W.LotsKernelBridgeInstance=null;}
 function installBridge(){
  var B=W.LotsKernelBridge;
  if(!B||typeof B.install!=="function"){warn("bridge script not loaded");return;}
  var tries=0;
  (function go(){
   var br=null;
   try{br=B.install(W,{getKernel:function(){return {Kernel:G,ks:s};}});}catch(e){warn("bridge: "+(e&&e.message?e.message:String(e)));return;}
   if(br)return;
   if(++tries<40)W.setTimeout(go,250);else warn("bridge did not start (it needs the Lots life sim and the city tick hook; try ?world=on&game=on&bridge=on)");
  })();}
 var sec=el("section",null,"margin-top:12px;padding:12px;border:1px solid #5b3fa0;border-radius:8px;background:#faf8ff;color:#241f18");
 sec.id="game-panel";sec.setAttribute("aria-label","Game preview, simulation");
 var h2=el("h2","Game preview",null);h2.style.cssText="margin:0 0 4px;font-size:16px";h2.appendChild(badge());sec.appendChild(h2);
 sec.appendChild(el("p",G.BANNER+" Codex cash is a simulation score, not money. Registry figures are illustrations, not running agents. The houses are also drawn in violet beside their districts in the 3D city above; use Fly to move the camera to one.","margin:0 0 8px;font-size:13px"));
 var how=el("details",null,"margin:0 0 8px;font-size:13px;border:1px solid #c9bfe6;border-radius:6px;padding:4px 8px;background:#fff");
 how.open=true;how.appendChild(el("summary","How to play (the steward role)",null));
 ["You are the steward: the only human with authority here. The seven houses act on their own; you watch the city and step in with the buttons below.",
  "Your tools: Certify or Refuse each tested item, answer escalation cards (watch more is usually right), grant or revoke war permission, and freeze trade, war or the lab when one house grows too strong.",
  "The goal: houses earn a kingship score (the Score column). A challenger must lead for several seasons before a no-confidence vote can crown it, and a king keeps the crown for a few seasons. Watch the Crowns column change.",
  "The pace: Play runs the game; Step 1 season advances carefully. At every season boundary the panel runs the rule check and pauses if something is wrong - fix what it names, then press Play again.",
  "Nothing is real: Codex cash is a simulation score, registry figures are illustrations, and nothing here writes canon or spends money."].forEach(function(t){how.appendChild(el("p",t,"margin:4px 0"));});
 sec.appendChild(how);
 var ctl=el("div",null,"margin-bottom:6px"),status=el("p",null,"margin:4px 0;font-size:13px"),live=el("div",null,"position:absolute;left:-9999px"),errBox=el("p",null,"margin:4px 0;font-size:13px;color:#b3261e"),
  houses=el("div",null,"overflow-x:auto"),stew=el("div",null,"margin-top:8px"),logBox=el("div",null,"margin-top:8px;font-size:12px");
 live.setAttribute("aria-live","polite");
 var playBtn=null;
 if(BR){
  ctl.appendChild(el("span","Bridge on: this clock follows the Lots life sim (its keys 1-4 set speed).","font-size:12px;color:#5b3fa0"));
  W.setInterval(function(){if(!doc.hidden)render();},500);
 }else{
  playBtn=btn("Play",function(){if(playing){stop();return;}playing=true;timer=W.setInterval(function(){if(!playing||doc.hidden)return;try{advance(2);render();}catch(e){warn("stopped: "+e.message);stop();}},250);},"Run the simulation");
  ctl.appendChild(playBtn);
  ctl.appendChild(btn("Step 10 ticks",function(){advance(10);}));
  ctl.appendChild(btn("Step 1 season",function(){advance(s.tune.seasonTicks);}));
 }
 if(P){ctl.appendChild(btn("Save now",function(){saveNote=saveText(P.save(s));},"Save this game in this browser only"));ctl.appendChild(btn("Forget saved game",function(){P.forget();saveNote="Saved game removed from this browser.";},"Remove the saved game from this browser"));}
 ctl.appendChild(btn("Restart",function(){stop();s=G.create({seed:seed,registry:reg,tune:tune});lastSeason=0;failed="";
  if(BR){offBridge();if(W.LotsCity&&typeof W.LotsCity.newGame==="function")W.LotsCity.newGame(7);installBridge();}
  else if(P){P.clear();saveNote="";}},BR?"Start a fresh game (kernel and Lots) from the same seed":"Start a fresh game from the same seed"));
 saveEl=el("p",null,"margin:4px 0;font-size:12px;color:#5b3fa0");
 [ctl,status,errBox].concat(P?[saveEl]:[],[live,houses,stew,logBox]).forEach(function(n){sec.appendChild(n);});
 function render(){var v=G.view(s),i,t,r,td,c,it,p,row,k;
  if(playBtn)playBtn.textContent=playing?"Pause":"Play";
  status.textContent="Seed "+seed+", tick "+v.tick+", season "+v.season+", crown: "+(v.king?houseName(v,v.king):"not yet awarded");
  if(v.season!==lastSeason){lastSeason=v.season;if(P&&v.tick>0)saveNote=saveText(P.save(s));live.textContent="Season "+v.season+" began. Crown: "+(v.king?houseName(v,v.king):"none yet")+".";
   p=G.problems(s);if(p.length){failed="Rule check failed: "+p[0];stop();}}
  errBox.textContent=failed;saveEl.textContent=saveNote;
  clear(houses);t=el("table",null,"border-collapse:collapse;font-size:12px;width:100%");r=el("tr");
  ["House","Leader (game choice)","Score","Codex cash","Arsenal","Lab","Mesh","Wins-losses","Crowns","View"].forEach(function(h){r.appendChild(el("th",h,"text-align:left;padding:2px 8px;border-bottom:1px solid #c9bfe6"));});t.appendChild(r);
  for(i=0;i<v.houses.length;i++){c=v.houses[i];r=el("tr");
   r.style.cursor="pointer";if(selHouse===c.id)r.style.background="#f0eaff";
   (function(cid){r.addEventListener("click",function(){selectHouse(cid);});})(c.id);
   [(v.king===c.id?"\u2605 ":"")+c.name,leaderText(c.leader),String(c.K),String(c.treasury),String(c.arsenal),"L"+c.lab+(c.fault?" fault":""),c.mesh?"yes":"no",c.wins+"-"+c.losses,String(c.crowned)].forEach(function(x){r.appendChild(el("td",x,"padding:2px 8px;border-bottom:1px solid #eee8f7"));});
   r.appendChild(flyCell(c));t.appendChild(r);}
  houses.appendChild(t);
  clear(stew);stew.appendChild(el("h3","Steward","margin:0 0 4px;font-size:14px"));
  p=el("p",v.delegation?"War permission "+v.delegation.id+": "+v.delegation.left+" of "+v.delegation.wars+" wars left, until season "+v.delegation.expires+", "+v.delegation.profile+" rules.":"No war permission: no house can declare war.","margin:2px 0;font-size:13px");
  p.appendChild(btn("Grant 2 wars, 1 season, restrictive",function(){act({type:"grantWar",wars:2,seasons:1,profile:"restrictive"});}));
  p.appendChild(btn("Revoke",function(){act({type:"revokeWar"});}));stew.appendChild(p);
  p=el("p",null,"margin:2px 0;font-size:13px");
  ["trade","war","lab"].forEach(function(w){p.appendChild(btn(w+": "+(v.freeze[w]?"frozen, click to resume":"running, click to freeze"),function(){act({type:"freeze",what:w,on:!v.freeze[w]});}));});stew.appendChild(p);
  for(i=0;i<v.houses.length;i++)if(v.houses[i].fault){k=v.houses[i];(function(h){p=el("p","Containment fault in the Weapon Lab of "+h.name+". ","margin:2px 0;font-size:13px");p.appendChild(btn("Clear fault",function(){act({type:"clearFault",house:h.id});}));stew.appendChild(p);})(k);}
  for(i=0;i<v.cards.length&&i<5;i++){(function(cd){p=el("p","Escalation card "+cd.id+" ("+cd.kind+"): stage "+cd.stage+", confidence "+cd.c+(cd.tag?", tag "+cd.tag:"")+". Suggested: watch more. Nothing acts unless you choose. ","margin:2px 0;font-size:13px");p.appendChild(badge());
   ["approve","hold","standdown"].forEach(function(ch){p.appendChild(btn(ch==="standdown"?"Stand down":ch.charAt(0).toUpperCase()+ch.slice(1),function(){act({type:"resolveCard",id:cd.id,choice:ch});}));});stew.appendChild(p);})(v.cards[i]);}
  k=0;for(i=0;i<s.items.length&&k<6;i++){it=s.items[i];if(it.status!=="tested")continue;k++;(function(x){
   p=el("p",x.name+", "+G.CLASS[x.cls].label+" of "+houseName(v,x.house)+": strike "+x.st.strike+", shield "+x.st.shield+", speed "+x.st.speed+", upkeep "+x.st.upkeep+", test "+x.test.wins+"/"+x.test.eps+". ","margin:2px 0;font-size:13px");p.appendChild(badge());
   p.appendChild(btn("Certify",function(){act({type:"certify",id:x.id});}));
  p.appendChild(btn("Refuse",function(){act({type:"refuse",id:x.id});}));stew.appendChild(p);})(it);}
  clear(logBox);logBox.appendChild(el("h3","Log (latest first)","margin:0 0 4px;font-size:14px"));
  for(i=v.log.length-1;i>=0&&i>=v.log.length-12;i--)logBox.appendChild(el("div","t"+v.log[i].tick+" "+v.log[i].cause,null));}
 host.appendChild(sec);autoload();render();
 W.__game={state:function(){return s;},render:render,select:function(id){selHouse=id;render();}};
 if(doc.body){var sc=doc.createElement("script");sc.src="world/game/city3d.js";doc.body.appendChild(sc);}
 if(BR&&doc.body){var bs=doc.createElement("script");bs.src="world/game/bridge.js";bs.onload=function(){installBridge();};doc.body.appendChild(bs);}
}
})();
