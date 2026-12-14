/* world/game/actions.js: what a simulation agent can DO. A catalog of actions, a deterministic chooser, and a resolver, for the kernel's living simulation agents (kind "sim"). Simulation only; Codex cash is a game score, not money.
   THE ACTIONS: campaign (work for the house's crown), rival (name an enemy house), truce (ask a rival for peace), fight (a duel with an agent of a rival house), build lab and build mesh (the kernel's own costs and limits), sell (list a certified item at the reference price),
   buy (take the cheapest affordable listing), barter (swap one certified item for one of similar strength), propose (a building change that a human steward approves or refuses, see proposals.js).
   HOW AN AGENT CHOOSES: every action gets a score from the house's situation (behind the king, short of cash, holding rivals, holding spare items); a small deterministic tie-breaker comes from the seed, the tick and the agent. The best valid action above 0.2 is taken; otherwise the agent idles.
   An agent acts at most once per season, the same action is not repeated by that agent in the next season, and each repeat lowers that action's score a little (up to 0.3), so agents spread over many actions. run(ks) is called once per kernel season.
   RULES KEPT: the steward's freezes still bind (no selling or buying while trade is frozen, no fighting while war is frozen, no lab work while the lab is frozen). Costs and caps are the kernel's own: lab and mesh use labUpCost, meshCost and the level 5 limit; prices stay in the kernel's band; the arsenal cap, the market fee and the compliance block on a seller with trust under 20 apply.
   Nothing here declares or settles a war, certifies an item, or edits canon; war stays behind the steward's delegation. Actions write only fields the kernel already owns (treasury, trust, links, lab, mesh, item owner, market list, the trade count) with the kernel's own clamps, and a log of its own (hidden, per kernel state).
   Loads as window.WorldGameActions and with require() in Node. Tests: node --test tools/world_game/actions.test.js */
(function(root,factory){var node=typeof module==="object"&&module.exports,a=factory(node?require("./rivalry.js"):root.WorldGameRivalry,node?require("./proposals.js"):root.WorldGameProposals);if(node)module.exports=a;else root.WorldGameActions=a;})(typeof self!=="undefined"?self:this,function(RV,PR){
"use strict";
var IDS=["campaign","rival","truce","fight","buildLab","buildMesh","sell","buy","barter","propose"],MIN_SCORE=0.2,MAX_LOG=60,CHAMP_TRUST=2,LEADER_TRUST=3;
function hs(str){var h=2166136261,i;for(i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function store(ks){if(!ks||typeof ks!=="object")return null;
 if(!ks.__actions)Object.defineProperty(ks,"__actions",{value:{lastSeason:0,cool:{},used:{},log:[],count:{}},enumerable:false,writable:true,configurable:true});
 return ks.__actions;}
function house(ks,id){var i;for(i=0;i<ks.houses.length;i++)if(ks.houses[i].id===id)return ks.houses[i];return null;}
function total(it){return it.st.strike+it.st.shield+it.st.speed;}
function capOf(ks,hid){return ks.caps&&ks.caps[hid]!==undefined?ks.caps[hid]:ks.tune.arsenalCap;}
function owned(ks,hid){var n=0,i,it;for(i=0;i<ks.items.length;i++){it=ks.items[i];if(it.house===hid&&(it.status==="draft"||it.status==="tested"||it.status==="certified"||it.status==="recalled"||it.status==="broken"))n++;}return n;}
function certified(ks,hid){return ks.items.filter(function(it){return it.house===hid&&it.status==="certified"&&it.dur>0;});}
function listed(ks,id){var i;for(i=0;i<ks.market.length;i++)if(ks.market[i].item===id)return true;return false;}
function refAsk(ks,it){return Math.max(1,Math.round(ks.tune.refBase+3*total(it)-2*it.st.upkeep));}
function king(ks){return ks.king&&ks.king.house?house(ks,ks.king.house):null;}
function rivalsOf(ks,hid){return RV.list(ks).filter(function(r){return r.a===hid||r.b===hid;}).map(function(r){return {other:r.a===hid?r.b:r.a,intensity:r.intensity};});}
function roll(ks,agent,act){return (hs(String(ks.seed)+":"+(ks.tick||0)+":"+agent.id+":"+act)%1000)/1000;}
function bestListing(ks,h){var i,m,best=null,t=ks.tune;for(i=0;i<ks.market.length;i++){m=ks.market[i];if(m.seller===h.id)continue;if(m.ask*(1+t.marketFee)>h.treasury-20)continue;
 var s=house(ks,m.seller);if(!s||s.trust<20)continue;if(!best||m.ask<best.ask)best=m;}return best;}
function barterPair(ks,h){var mine=certified(ks,h.id).filter(function(it){return !listed(ks,it.id);}),i,j,k,o,theirs,d;
 for(k=0;k<ks.houses.length;k++){o=ks.houses[k];if(o.id===h.id)continue;theirs=certified(ks,o.id).filter(function(it){return !listed(ks,it.id);});
  for(i=0;i<mine.length;i++)for(j=0;j<theirs.length;j++){d=Math.abs(total(mine[i])-total(theirs[j]));if(d<=1&&mine[i].cls!==theirs[j].cls)return {mine:mine[i],theirs:theirs[j],other:o};}}
 return null;}
function foe(ks,a){var h=house(ks,a.house),r=rivalsOf(ks,h.id).sort(function(x,y){return y.intensity-x.intensity||(x.other<y.other?-1:1);});return r.length?r[0]:null;}
function target(ks,a){var h=house(ks,a.house),k=king(ks),i,best=null,s;
 if(k&&k.id!==h.id)return k.id;
 for(i=0;i<ks.houses.length;i++){s=ks.houses[i];if(s.id===h.id)continue;if(!best||s.K>best.K||(s.K===best.K&&s.id<best.id))best=s;}return best?best.id:null;}
var GAME=["council","market","yard","war"];
function plan(ks,a){var h=house(ks,a.house),t=ks.tune,k=king(ks),behind=k&&k.id!==h.id?clamp(k.K-h.K,0,1):0,rv=rivalsOf(ks,h.id),top=foe(ks,a),sc={},fr=ks.freeze||{};
 sc.campaign=k&&k.id===h.id?0.1:0.35+behind*0.7;
 sc.rival=rv.length?(top.intensity<60?0.38:0.05):(target(ks,a)&&target(ks,a)!==h.id?0.4:0);
 sc.truce=top&&(top.intensity>70||h.treasury<50)?0.5:0;
 sc.fight=top&&top.intensity>=40&&!fr.war?0.4+top.intensity/200:0;
 sc.buildLab=!fr.lab&&h.lab<5&&h.treasury>=t.labUpCost*h.lab*2.5?0.55:0;
 sc.buildMesh=!h.mesh&&h.treasury>=t.meshCost*2.5?0.4:0;
 sc.sell=!fr.trade&&certified(ks,h.id).some(function(it){return !listed(ks,it.id);})?((owned(ks,h.id)>=capOf(ks,h.id)-1||h.treasury<30)?0.6:0.15):0;
 sc.buy=!fr.trade&&owned(ks,h.id)<capOf(ks,h.id)&&bestListing(ks,h)?0.5:0;
 sc.barter=!fr.trade&&barterPair(ks,h)?0.3:0;
 sc.propose=0.3;
 return sc;}
function choose(ks,a){var S=store(ks),sc=plan(ks,a),season=ks.season||0,best=null,bs=MIN_SCORE,i,id,s;
 for(i=0;i<IDS.length;i++){id=IDS[i];if((S.cool[a.id+":"+id]||0)>season)continue;s=sc[id]+roll(ks,a,id)*0.15-Math.min(0.3,0.06*(S.used[a.id+":"+id]||0));if(s>bs){bs=s;best=id;}}
 return best;}
function say(S,ks,a,id,text){S.log.unshift({tick:ks.tick||0,season:ks.season||0,agent:a.id,action:id,text:text});if(S.log.length>MAX_LOG)S.log.pop();S.count[id]=(S.count[id]||0)+1;}
function resolve(ks,a,id){var S=store(ks),h=house(ks,a.house),t=ks.tune,r,tg,top,m,fee,s,it,pair,w,l,res;
 if(id==="campaign"){var gain=h.leader===a.id?LEADER_TRUST:CHAMP_TRUST;h.trust=clamp(h.trust+gain,0,100);return {ok:true,text:a.name+" campaigned for "+h.name+" (trust +"+gain+")"};}
 if(id==="rival"){top=foe(ks,a);tg=top?top.other:target(ks,a);r=RV.declare(ks,{agent:a.id,target:tg});return r.ok?{ok:true,text:a.name+(top?" deepened the feud with ":" named ")+house(ks,tg).name+(top?"":" a rival")}:{ok:false,text:r.reason};}
 if(id==="truce"){top=foe(ks,a);if(!top)return {ok:false,text:"no rival to ask"};
  var other=ks.agents.filter(function(x){return x.kind==="sim"&&x.alive&&x.house===top.other;})[0];if(!other)return {ok:false,text:"no agent on the other side"};
  r=RV.truce(ks,{agent:other.id,target:h.id});return r.ok?{ok:true,text:"a truce between "+h.name+" and "+house(ks,top.other).name+(r.accepted?" was accepted":" was refused")}:{ok:false,text:r.reason};}
 if(id==="fight"){top=foe(ks,a);if(!top||(ks.freeze&&ks.freeze.war))return {ok:false,text:"no fight allowed"};
  var foes=ks.agents.filter(function(x){return x.kind==="sim"&&x.alive&&x.house===top.other;});if(!foes.length)return {ok:false,text:"no agent on the other side"};
  var f=foes[hs(String(ks.seed)+":"+ks.tick+":"+a.id)%foes.length],pa=a.cap+roll(ks,a,"fight"),pb=f.cap+roll(ks,f,"fight");
  w=pa>=pb?a:f;l=w===a?f:a;w.cap=w.cap+0.3;l.cap=Math.max(0,l.cap-1);l.cash=Math.max(0,l.cash-5);
  RV.declare(ks,{agent:a.id,target:top.other});
  return {ok:true,text:a.name+" fought "+f.name+": "+w.name+" won"};}
 if(id==="buildLab"){if(!(h.lab<5)||h.treasury<t.labUpCost*h.lab*2.5||(ks.freeze&&ks.freeze.lab))return {ok:false,text:"cannot afford or allowed"};h.treasury-=t.labUpCost*h.lab;h.lab++;return {ok:true,text:a.name+" raised the Weapon Lab of "+h.name+" to level "+h.lab};}
 if(id==="buildMesh"){if(h.mesh||h.treasury<t.meshCost*2.5)return {ok:false,text:"cannot afford"};h.treasury-=t.meshCost;h.mesh=true;return {ok:true,text:a.name+" built a Space-Kinetic Mesh watch station for "+h.name};}
 if(id==="sell"){if(ks.freeze&&ks.freeze.trade)return {ok:false,text:"trade is frozen"};
  var pool=certified(ks,h.id).filter(function(x){return !listed(ks,x.id);}).sort(function(x,y){return total(x)-total(y)||(x.id<y.id?-1:1);});if(!pool.length)return {ok:false,text:"nothing to sell"};
  it=pool[0];var ref=refAsk(ks,it);ks.market.push({item:it.id,ask:Math.round(ref),seller:h.id,tick:ks.tick});return {ok:true,text:a.name+" listed "+it.name+" for "+Math.round(ref)};}
 if(id==="buy"){if((ks.freeze&&ks.freeze.trade)||owned(ks,h.id)>=capOf(ks,h.id))return {ok:false,text:"cannot buy now"};m=bestListing(ks,h);if(!m)return {ok:false,text:"nothing affordable"};
  it=ks.items.filter(function(x){return x.id===m.item;})[0];s=house(ks,m.seller);if(!it||!s)return {ok:false,text:"listing is stale"};
  fee=m.ask*t.marketFee;h.treasury-=m.ask+fee;s.treasury+=m.ask;it.house=h.id;h.links++;s.links++;if(ks.stats)ks.stats.trades++;ks.market=ks.market.filter(function(x){return x!==m;});return {ok:true,text:a.name+" bought "+it.name+" from "+s.name+" at "+m.ask};}
 if(id==="barter"){if(ks.freeze&&ks.freeze.trade)return {ok:false,text:"trade is frozen"};pair=barterPair(ks,h);if(!pair)return {ok:false,text:"no fair swap"};
  pair.mine.house=pair.other.id;pair.theirs.house=h.id;h.links++;pair.other.links++;if(ks.stats)ks.stats.trades++;return {ok:true,text:a.name+" swapped "+pair.mine.name+" for "+pair.theirs.name+" with "+pair.other.name};}
 if(id==="propose"){var g=GAME[hs(String(ks.seed)+":"+ks.tick+":"+a.id+":p")%GAME.length],cat=PR.CATALOG[hs(String(ks.seed)+":"+ks.tick+":"+a.id+":c")%PR.CATALOG.length],ty=["renovate","build","annex"][hs(a.id+ks.tick)%3];
  res=PR.propose(ks,{agent:a.id,target:{kind:"game",id:g},change:{type:ty,summary:ty.charAt(0).toUpperCase()+ty.slice(1)+" the "+PR.NAMES[g]+" using "+cat.ref+"."},source:cat});return res.ok?{ok:true,text:a.name+" proposed a "+ty+" of the "+PR.NAMES[g]}:{ok:false,text:res.reason};}
 return {ok:false,text:"unknown action"};}
function step(ks,a){var S=store(ks),id=choose(ks,a),r;if(!id)return {agent:a.id,action:"idle",ok:true,text:a.name+" waited"};
 r=resolve(ks,a,id);S.cool[a.id+":"+id]=(ks.season||0)+2;if(r.ok){S.used[a.id+":"+id]=(S.used[a.id+":"+id]||0)+1;say(S,ks,a,id,r.text);}return {agent:a.id,action:id,ok:r.ok,text:r.text};}
function run(ks){var S=store(ks),out=[],i,a;if(!S||!(ks.season>S.lastSeason))return out;S.lastSeason=ks.season;RV.observe(ks);RV.fade(ks);
 for(i=0;i<ks.agents.length;i++){a=ks.agents[i];if(a.kind==="sim"&&a.alive)out.push(step(ks,a));}
 return out;}
function log(ks){var S=store(ks);return S?S.log.slice():[];}
function counts(ks){var S=store(ks);return S?Object.assign({},S.count):{};}
return {IDS:IDS,store:store,plan:plan,choose:choose,resolve:resolve,step:step,run:run,log:log,counts:counts};
});
