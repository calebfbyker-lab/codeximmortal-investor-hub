/* world/game/verbs.js: the verb catalog v2 for simulation agents (replaces the ten verbs of actions.js when the address has &verbs=on). Simulation only; Codex cash is a game score, not money.
   Loads as window.WorldGameVerbs and with require() in Node. Needs ?game=on&agents=on&verbs=on (agents-wire.js loads it). Tests: node --test tools/world_game/verbs.test.js
   THE TEN VERBS: gather (cash, evidence or a compute slot), invest (an agent moves cash into its house treasury), train (the house pays for a capability programme, needs a compute slot, at most 2 a season in the whole city),
   build (the kernel's own lab or mesh rules, through actions.js), renovate and create (proposals sent through proposals.js, where a human steward approves or refuses them; they cost 2 and 3 evidence; create is a synthetic-only environment from an approved template),
   ally (a 4-season pact, stored with the government when it is loaded), trade (sell, buy or barter through actions.js), compete (campaign, rival, truce or duel through actions.js), report (the King's house and ministers write a State of the City line).
   RESOURCES kept in a hidden store, not in the kernel: evidence (cap 12 per house) and compute slots (cap 2 per house). HOW AN AGENT CHOOSES: each verb gets a score from the house's situation, the King's mandate adds a bonus to matching verbs,
   a small deterministic tie-breaker comes from the seed, the tick and the agent; the best score above 0.2 wins; a verb is not repeated by the same agent in the next season. One verb per living simulation agent per season.
   It never declares or settles a war, certifies an item or edits canon, and it respects every steward freeze (through actions.js). It writes only kernel-owned fields (treasury, trust, links, agent cap and cash) plus its hidden store.
   Everything it does is also written to the actions.js log so the Agent actions panel shows it. Saves do not replay it. */
(function(root,factory){var v=factory();if(typeof module==="object"&&module.exports)module.exports=v;else{root.WorldGameVerbs=v;v.boot(root);}})(typeof self!=="undefined"?self:this,function(){
"use strict";
var IDS=["gather","invest","train","build","renovate","create","ally","trade","compete","report"],MIN_SCORE=0.2,MAX_LOG=60,EV_MAX=12,C_MAX=2,TRAIN_CAP=2,ALLY_LEN=4,
 TEMPLATES=["ai_startup","industrial_sales","quant_research","sre_reliability","supply_chain","soc_defense"],SITES=["council","market","yard","war"],
 ALIGN={growth:{build:0.25,renovate:0.2,create:0.15},trade:{gather:0.2,trade:0.25,invest:0.1},learning:{train:0.3,create:0.15,gather:0.1},security:{build:0.2,compete:0.1,ally:0.15}},
 M={A:null,RV:null,PR:null,Gov:null,getGov:null};
function init(m){m=m||{};M.A=m.A||null;M.RV=m.RV||null;M.PR=m.PR||null;M.Gov=m.Gov||null;M.getGov=m.getGov||null;}
function gov(){return M.Gov||(M.getGov?M.getGov():null);}
function hs(s){var h=2166136261,i;for(i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function roll(ks,a,id){return (hs(String(ks.seed)+":"+(ks.tick||0)+":"+a.id+":"+id)%1000)/1000;}
function store(ks){if(!ks||typeof ks!=="object")return null;
 if(!ks.__verbs)Object.defineProperty(ks,"__verbs",{value:{lastSeason:0,cool:{},used:{},count:{},e:{},c:{},trains:0,renov:{},reported:0,allies:{},log:[]},enumerable:false,writable:true,configurable:true});
 return ks.__verbs;}
function house(ks,id){var i;for(i=0;i<ks.houses.length;i++)if(ks.houses[i].id===id)return ks.houses[i];return null;}
function actors(ks,hid){return ks.agents.filter(function(x){return x.alive&&x.role!=="gate"&&x.role!=="closed"&&x.house===hid;});}
function firstSim(ks,hid){var l=ks.agents.filter(function(x){return x.kind==="sim"&&x.alive&&x.house===hid;});return l.length?l[0].id:null;}
function pk(a,b){return a<b?a+"|"+b:b+"|"+a;}
function allyStore(ks){var G=gov(),g=G&&G.store?G.store(ks):null;return g&&g.allies?g.allies:store(ks).allies;}
function isRival(ks,a,b){var l;try{l=M.RV&&M.RV.list?M.RV.list(ks):[];}catch(e){l=[];}return l.some(function(r){return (r.a===a&&r.b===b)||(r.a===b&&r.b===a);});}
function allyPick(ks,h){var al=allyStore(ks),s=ks.season||0,best=null,busy=false,k;
 for(k in al)if(al[k]>=s&&k.split("|").indexOf(h.id)>=0)busy=true;if(busy||h.trust<20)return null;
 ks.houses.forEach(function(o){var b=false,kk;if(o.id===h.id||o.trust<20||isRival(ks,h.id,o.id))return;for(kk in al)if(al[kk]>=s&&kk.split("|").indexOf(o.id)>=0)b=true;if(b)return;
  if(!best||o.K>best.K||(o.K===best.K&&o.id<best.id))best=o;});return best;}
function mandateOf(ks){var G=gov(),g=G&&G.store?G.store(ks):null;return g&&g.mandate?g.mandate:null;}
function ministerOf(ks,hid){var G=gov(),g=G&&G.store?G.store(ks):null,k;if(!g||!g.ministers)return false;for(k in g.ministers)if(g.ministers[k]===hid)return true;return false;}
function trainCost(ks,h){return actors(ks,h.id).length*(ks.tune.trainCost||0)*0.5;}
function plan(ks,a){var S=store(ks),h=house(ks,a.house),t=ks.tune,sc={},e=S.e[h.id]||0,c=S.c[h.id]||0,old=M.A&&M.A.plan?M.A.plan(ks,a):{},st=t.startTreasury||100,s=ks.season||0,
 first=firstSim(ks,h.id)===a.id,king=ks.king&&ks.king.house===h.id,al=ALIGN[mandateOf(ks)],k;
 sc.gather=h.treasury<st*0.5?0.55:e<6?0.5:c<C_MAX?0.4:e<EV_MAX?0.25:0.1;
 sc.invest=a.cash>=25&&h.treasury<st*1.5?0.3:0;
 sc.train=c>=1&&S.trains<TRAIN_CAP&&h.treasury>=trainCost(ks,h)+(t.designCost||0)*2?0.45:0;
 sc.build=Math.max(old.buildLab||0,old.buildMesh||0);
 sc.renovate=M.PR&&e>=2&&(S.renov[h.id]===undefined||s-S.renov[h.id]>=2)?0.35:0;
 sc.create=M.PR&&e>=3?0.4:0;
 sc.ally=first&&allyPick(ks,h)?0.35:0;
 sc.trade=Math.max(old.sell||0,old.buy||0,old.barter||0);
 sc.compete=Math.max(old.campaign||0,old.rival||0,old.truce||0,old.fight||0);
 sc.report=(king||ministerOf(ks,h.id))&&first&&S.reported<s?0.5:0;
 if(al)for(k in al)if(sc[k]>0)sc[k]+=al[k];
 return sc;}
function choose(ks,a){var S=store(ks),sc=plan(ks,a),s=ks.season||0,best=null,bs=MIN_SCORE,i,id,v;
 for(i=0;i<IDS.length;i++){id=IDS[i];if((S.cool[a.id+":"+id]||0)>s)continue;v=sc[id]+roll(ks,a,id)*0.15-Math.min(0.3,0.06*(S.used[a.id+":"+id]||0));if(v>bs){bs=v;best=id;}}
 return best;}
function say(ks,a,id,text){var S=store(ks),AS=M.A&&M.A.store?M.A.store(ks):null,en={tick:ks.tick||0,season:ks.season||0,agent:a.id,action:id,text:text};
 S.count[id]=(S.count[id]||0)+1;S.log.unshift(en);if(S.log.length>MAX_LOG)S.log.pop();
 if(AS){AS.log.unshift(en);if(AS.log.length>MAX_LOG)AS.log.pop();AS.count[id]=(AS.count[id]||0)+1;}}
function bestOf(sc,list){var b=null,i;for(i=0;i<list.length;i++)if((sc[list[i]]||0)>0&&(b===null||sc[list[i]]>sc[b]))b=list[i];return b;}
function propose(ks,a,site,ty,summary){var PR=M.PR,cat,res;if(!PR||typeof PR.propose!=="function"||!PR.CATALOG||!PR.NAMES)return {ok:false,reason:"proposals are not loaded"};
 cat=PR.CATALOG[hs(ks.seed+":"+ks.tick+":"+a.id+":cat")%PR.CATALOG.length];
 return PR.propose(ks,{agent:a.id,target:{kind:"game",id:site},change:{type:ty,summary:summary(PR.NAMES[site])+" using "+cat.ref+"."},source:cat});}
function resolve(ks,a,id){var S=store(ks),h=house(ks,a.house),t=ks.tune,st=t.startTreasury||100,e=S.e[h.id]||0,c=S.c[h.id]||0,s=ks.season||0,A=M.A,old,p,g,act,cost,amt,pick,r,partner,al,res,site,tpl,G,sm;
 if(!h)return {ok:false,text:"no house"};
 if(id==="gather"){p=h.treasury<st*0.5?"cash":e<6?"evidence":c<C_MAX?"compute":e<EV_MAX?"evidence":"cash";
  if(p==="cash"){g=Math.max(1,Math.round((t.income||1)*4));h.treasury+=g;return {ok:true,text:a.name+" gathered "+g+" cash for "+h.name};}
  if(p==="evidence"){S.e[h.id]=Math.min(EV_MAX,e+2);return {ok:true,text:a.name+" gathered evidence for "+h.name+" (now "+S.e[h.id]+")"};}
  S.c[h.id]=Math.min(C_MAX,c+1);return {ok:true,text:a.name+" secured a compute slot for "+h.name+" (now "+S.c[h.id]+")"};}
 if(id==="invest"){amt=Math.floor(Math.min(a.cash*0.3,a.cash-5));if(!(amt>=5))return {ok:false,text:"not enough cash to invest"};a.cash-=amt;h.treasury+=amt;return {ok:true,text:a.name+" invested "+amt+" in "+h.name};}
 if(id==="train"){act=actors(ks,h.id);cost=trainCost(ks,h);if(c<1||S.trains>=TRAIN_CAP||!act.length||h.treasury<cost)return {ok:false,text:"no compute slot, no budget or the city limit was reached"};
  h.treasury-=cost;act.forEach(function(x){x.cap+=0.3;});S.c[h.id]=c-1;S.trains++;return {ok:true,text:a.name+" ran a training programme for "+h.name+" ("+act.length+" agents, cost "+Math.round(cost*100)/100+")"};}
 if(id==="build"){if(!A)return {ok:false,text:"actions are not loaded"};old=A.plan(ks,a);pick=(old.buildLab||0)>=(old.buildMesh||0)?"buildLab":"buildMesh";r=A.resolve(ks,a,pick);
  if(!r.ok){pick=pick==="buildLab"?"buildMesh":"buildLab";r=A.resolve(ks,a,pick);}return r;}
 if(id==="renovate"){if(e<2)return {ok:false,text:"not enough evidence"};site=SITES[hs(ks.seed+":"+ks.tick+":"+a.id+":site")%SITES.length];
  res=propose(ks,a,site,"renovate",function(n){return "Renovate the "+n;});if(!res||!res.ok)return {ok:false,text:res&&res.reason?res.reason:"proposal refused"};
  S.e[h.id]=e-2;S.renov[h.id]=s;return {ok:true,text:a.name+" proposed a renovation of the "+M.PR.NAMES[site]};}
 if(id==="create"){if(e<3)return {ok:false,text:"not enough evidence"};tpl=TEMPLATES[hs(ks.seed+":"+ks.tick+":"+a.id+":tpl")%TEMPLATES.length];
  res=propose(ks,a,"yard","build",function(n){return "Create a synthetic-only "+tpl+" environment in the "+n;});if(!res||!res.ok)return {ok:false,text:res&&res.reason?res.reason:"proposal refused"};
  S.e[h.id]=e-3;return {ok:true,text:a.name+" proposed a new "+tpl+" environment (synthetic data only)"};}
 if(id==="ally"){partner=allyPick(ks,h);if(!partner)return {ok:false,text:"no house to ally with"};al=allyStore(ks);al[pk(h.id,partner.id)]=s+ALLY_LEN;
  h.trust=clamp(h.trust+1,0,100);partner.trust=clamp(partner.trust+1,0,100);h.links++;partner.links++;return {ok:true,text:a.name+" sealed an alliance between "+h.name+" and "+partner.name+" for "+ALLY_LEN+" seasons"};}
 if(id==="trade"||id==="compete"){if(!A)return {ok:false,text:"actions are not loaded"};old=A.plan(ks,a);pick=bestOf(old,id==="trade"?["sell","buy","barter"]:["campaign","rival","truce","fight"]);
  if(!pick)return {ok:false,text:"nothing to "+id};return A.resolve(ks,a,pick);}
 if(id==="report"){G=gov();sm=G&&G.summary?G.summary(ks):null;S.reported=s;
  if(sm&&sm.king&&sm.king!=="none")return {ok:true,text:a.name+" reported on the city: King "+sm.king+" (mandate "+sm.mandate+"), prosperity index "+sm.index+", City Treasury "+sm.treasury};
  return {ok:true,text:a.name+" reported on the city: "+ks.houses.length+" houses, "+(ks.stats?ks.stats.trades:0)+" trades so far"};}
 return {ok:false,text:"unknown verb"};}
function step(ks,a){var S=store(ks),id=choose(ks,a),r;if(!id)return {agent:a.id,action:"idle",ok:true,text:a.name+" waited"};
 r=resolve(ks,a,id);S.cool[a.id+":"+id]=(ks.season||0)+2;if(r.ok){S.used[a.id+":"+id]=(S.used[a.id+":"+id]||0)+1;say(ks,a,id,r.text);}
 return {agent:a.id,action:id,ok:r.ok,text:r.text};}
function run(ks){var S=store(ks),AS=M.A&&M.A.store?M.A.store(ks):null,out=[],i,a;if(!S||!(ks.season>S.lastSeason))return out;S.lastSeason=ks.season;S.trains=0;if(AS)AS.lastSeason=ks.season;
 try{if(M.RV&&M.RV.observe)M.RV.observe(ks);if(M.RV&&M.RV.fade)M.RV.fade(ks);}catch(e){}
 for(i=0;i<ks.agents.length;i++){a=ks.agents[i];if(a.kind==="sim"&&a.alive)out.push(step(ks,a));}
 return out;}
function counts(ks){var S=store(ks);return S?Object.assign({},S.count):{};}
function log(ks){var S=store(ks);return S?S.log.slice():[];}
function resources(ks){var S=store(ks);return {evidence:Object.assign({},S.e),compute:Object.assign({},S.c)};}
function enabled(s){s=String(s||"");return /[?&]game=on\b/.test(s)&&/[?&]agents=on\b/.test(s)&&/[?&]verbs=on\b/.test(s);}
function boot(root){var search=(root.location&&root.location.search)||"";
 if(!enabled(search)){root.__verbs={active:function(){return false;},reason:"needs ?game=on&agents=on&verbs=on"};return root.__verbs;}
 init({A:root.WorldGameActions,RV:root.WorldGameRivalry,PR:root.WorldGameProposals,getGov:function(){return root.WorldGameGovernment||null;}});
 if(M.A&&typeof M.A.run==="function"){M.A.run=function(ks){return run(ks);};M.A.verbs=true;}
 else{try{console.warn("verbs: actions.js is not loaded; verbs are off");}catch(e){}}
 root.__verbs={active:function(){return !!(M.A&&M.A.verbs);},ids:IDS.slice(),resources:function(){var k=root.__game&&root.__game.state&&root.__game.state();return k?resources(k):null;}};
 return root.__verbs;}
return {IDS:IDS,init:init,store:store,plan:plan,choose:choose,resolve:resolve,step:step,run:run,counts:counts,log:log,resources:resources,enabled:enabled,boot:boot,TRAIN_CAP:TRAIN_CAP,EV_MAX:EV_MAX,C_MAX:C_MAX,ALLY_LEN:ALLY_LEN};
});
