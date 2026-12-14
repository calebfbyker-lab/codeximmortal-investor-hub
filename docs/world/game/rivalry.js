/* world/game/rivalry.js: house rivalries. A living simulation agent can name another house as a rival; wars between two houses deepen the rivalry on their own;
   a rivalry fades each season unless it is fed, and a truce can end it early. Simulation only; Codex cash is a game score, not money.
   WHERE IT LIVES: the rivalry table is a hidden (non-enumerable) property of the kernel state, so it never enters the kernel's JSON, digest, rule check or saved game, and it changes no kernel number by itself.
   WHAT IT DOES: it keeps the relations and answers questions about them. warBias() gives the weights the kernel could use to pick a war target (not wired into the kernel yet), and dragLots() lowers friendship between sims of rival houses
   in the Lots sim, a little per minute, so rivals really do drift apart. draw() puts a red-orange line between two rival houses in the 3D city.
   RULES: only a living simulation agent declares a rival, never its own house; one declaration per agent per season; at most 3 active rivalries per house; intensity runs 0 to 100 and a rivalry ends at 0.
   A truce is a request: it is accepted or refused by a deterministic roll that favours low intensity. Nothing here declares or settles a war; war stays behind the steward's delegation in the kernel.
   Loads as window.WorldGameRivalry and with require() in Node. Tests: node --test tools/world_game/rivalry.test.js */
(function(root,factory){var a=factory();if(typeof module==="object"&&module.exports)module.exports=a;else root.WorldGameRivalry=a;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var START=30,RAISE=15,WAR_RAISE=25,FADE=5,MAX_PER_HOUSE=3,MAX_EVENTS=40,DRAG_PER_MIN=0.002,TRUCE_BASE=1.1,TRUCE_SPAN=150,COLOR=[.85,.35,.3];
function hs(str){var h=2166136261,i;for(i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function key(a,b){return a<b?a+"|"+b:b+"|"+a;}
function store(ks){if(!ks||typeof ks!=="object")return null;
 if(!ks.__rivalry)Object.defineProperty(ks,"__rivalry",{value:{pairs:{},events:[],lastSeason:0,seenWars:0,used:{}},enumerable:false,writable:true,configurable:true});
 return ks.__rivalry;}
function houseOf(ks,id){var i;for(i=0;i<(ks.houses||[]).length;i++)if(ks.houses[i].id===id)return ks.houses[i];return null;}
function agentOf(ks,id){var i,a;for(i=0;i<(ks.agents||[]).length;i++){a=ks.agents[i];if(a.id===id&&a.kind==="sim"&&a.alive)return a;}return null;}
function note(S,ks,type,pair,text){S.events.unshift({tick:ks.tick||0,type:type,pair:pair,text:text});if(S.events.length>MAX_EVENTS)S.events.pop();}
function active(S,hid){var k,n=0;for(k in S.pairs)if(S.pairs[k].a===hid||S.pairs[k].b===hid)n++;return n;}
function declare(ks,spec){var S=store(ks),a,t,k,p,season;spec=spec||{};
 if(!S)return {ok:false,reason:"no game state"};
 a=agentOf(ks,spec.agent);if(!a)return {ok:false,reason:"only a living simulation agent can name a rival"};
 t=houseOf(ks,spec.target);if(!t)return {ok:false,reason:"unknown house"};
 if(t.id===a.house)return {ok:false,reason:"a house cannot rival itself"};
 season=ks.season||0;if(S.used[a.id]===season)return {ok:false,reason:"this agent already named a rival this season"};
 k=key(a.house,t.id);p=S.pairs[k];
 if(!p){if(active(S,a.house)>=MAX_PER_HOUSE||active(S,t.id)>=MAX_PER_HOUSE)return {ok:false,reason:"a house can have at most "+MAX_PER_HOUSE+" rivals"};
  p=S.pairs[k]={a:a.house<t.id?a.house:t.id,b:a.house<t.id?t.id:a.house,intensity:START,since:ks.tick||0,cause:"named by "+a.id,by:a.id};
  note(S,ks,"rival",k,a.name+" named "+t.name+" a rival of its house");}
 else{p.intensity=clamp(p.intensity+RAISE,0,100);note(S,ks,"deepen",k,a.name+" deepened the rivalry with "+t.name);}
 S.used[a.id]=season;return {ok:true,rivalry:p};}
function observe(ks){var S=store(ks),w,i,k,p,n=0,loser,winner;if(!S)return 0;w=ks.wars||[];
 for(i=S.seenWars;i<w.length;i++){k=key(w[i].att,w[i].def);p=S.pairs[k];
  if(!p){if(active(S,w[i].att)>=MAX_PER_HOUSE||active(S,w[i].def)>=MAX_PER_HOUSE)continue;
   p=S.pairs[k]={a:w[i].att<w[i].def?w[i].att:w[i].def,b:w[i].att<w[i].def?w[i].def:w[i].att,intensity:0,since:w[i].tick,cause:"a war",by:null};}
  p.intensity=clamp(p.intensity+WAR_RAISE,0,100);n++;winner=w[i].winner;loser=winner===w[i].att?w[i].def:w[i].att;
  note(S,ks,"war",k,"a war between "+w[i].att+" and "+w[i].def+" deepened their rivalry ("+winner+" won)");}
 S.seenWars=w.length;return n;}
function fade(ks){var S=store(ks),k,n=0;if(!S||!(ks.season>S.lastSeason))return 0;S.lastSeason=ks.season;
 for(k in S.pairs){S.pairs[k].intensity=clamp(S.pairs[k].intensity-FADE,0,100);if(S.pairs[k].intensity<=0){delete S.pairs[k];n++;note(S,ks,"ended",k,"the rivalry "+k+" faded away");}}
 return n;}
function truce(ks,spec){var S=store(ks),a,t,k,p,roll,odds;spec=spec||{};
 if(!S)return {ok:false,reason:"no game state"};
 a=agentOf(ks,spec.agent);if(!a)return {ok:false,reason:"only a living simulation agent can ask for a truce"};
 t=houseOf(ks,spec.target);if(!t||t.id===a.house)return {ok:false,reason:"unknown house"};
 k=key(a.house,t.id);p=S.pairs[k];if(!p)return {ok:false,reason:"these houses are not rivals"};
 odds=clamp(TRUCE_BASE-p.intensity/TRUCE_SPAN,0.05,0.95);roll=(hs(String(ks.seed)+":"+k+":"+(ks.tick||0)+":"+a.id)%1000)/1000;
 if(roll<odds){delete S.pairs[k];note(S,ks,"truce",k,"a truce ended the rivalry "+k);return {ok:true,accepted:true,odds:odds};}
 p.intensity=clamp(p.intensity-5,0,100);note(S,ks,"refused",k,"a truce was refused for "+k);return {ok:true,accepted:false,odds:odds};}
function between(ks,x,y){var S=store(ks),p=S&&S.pairs[key(x,y)];return p?p.intensity:0;}
function warBias(ks,att){var out={},i,h;for(i=0;i<(ks.houses||[]).length;i++){h=ks.houses[i];if(h.id===att)continue;out[h.id]=1+between(ks,att,h.id)/50;}return out;}
function dragLots(Sim,ks,dm){var S=store(ks),st,k,p,i,j,s,t,r,n=0,ha,hb;if(!S||!Sim||typeof Sim.state!=="function"||typeof Sim.rel!=="function"||!(dm>0))return 0;st=Sim.state();if(!st||!st.sims)return 0;
 for(k in S.pairs){p=S.pairs[k];ha=Number(String(p.a).slice(1));hb=Number(String(p.b).slice(1));
  for(i=0;i<st.sims.length;i++){s=st.sims[i];if(s.h!==ha)continue;
   for(j=0;j<st.sims.length;j++){t=st.sims[j];if(t.h!==hb)continue;r=Sim.rel(s.id,t.id);r.f=clamp(r.f-DRAG_PER_MIN*dm*p.intensity/50,-100,100);n++;}}}
 return n;}
function list(ks){var S=store(ks),k,out=[];if(!S)return out;for(k in S.pairs)out.push({pair:k,a:S.pairs[k].a,b:S.pairs[k].b,intensity:S.pairs[k].intensity,since:S.pairs[k].since,cause:S.pairs[k].cause});
 return out.sort(function(x,y){return y.intensity-x.intensity||(x.pair<y.pair?-1:1);});}
function draw(c,ks,pos,idx){var S=store(ks),k,p,A,B,y,n=0;if(!c||!S||typeof c.lineSeg!=="function"||!pos||!idx)return 0;
 for(k in S.pairs){p=S.pairs[k];A=pos[idx[p.a]];B=pos[idx[p.b]];if(!A||!B)continue;y=10+p.intensity/20;
  c.lineSeg(c.DL,[A.x,y,A.z],[B.x,y,B.z],COLOR);c.lineSeg(c.DL,[A.x,y+.4,A.z],[B.x,y+.4,B.z],COLOR);n++;}
 return n;}
return {START:START,MAX_PER_HOUSE:MAX_PER_HOUSE,store:store,declare:declare,observe:observe,fade:fade,truce:truce,between:between,warBias:warBias,dragLots:dragLots,list:list,draw:draw};
});
