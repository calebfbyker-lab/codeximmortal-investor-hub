/* world/game/kernel.js: the game kernel for the v2 city (docs/GAME-DESIGN.md). Pure logic: no DOM, no WebGL, no network, no storage, no AI calls.
   Standalone: it does not use city-agents.js, window.__crx or the classic city, and it does not change CityEngine. Registry data is passed in.
   Everything it makes is simulation. Codex cash is a game score with no link to money, wallets or payments. Registry figures are labeled "illustration";
   simulation agents, items and cards are labeled "simulation". Weapon Lab items hold four abstract stats and a fictional name, nothing else.
   Same seed + same tuning + same steward actions always give the same game. Loads as window.WorldGame and with require() in Node.
   Not connected to the page yet. Tests: node --test tools/world_game/ */
(function(root,factory){var api=factory(root);if(typeof module==="object"&&module.exports)module.exports=api;else root.WorldGame=api;})(typeof self!=="undefined"?self:this,function(root){
"use strict";
var Tuning=(typeof module==="object"&&module.exports)?require("./tuning.js"):root.WorldGameTuning;
var VERSION=1,MAX_LOG=300,MAX_CARDS=20,
 BANNED_KEY=/revenue|customer|price|payment|money|wallet|salary|profit/i,CURRENCY=/[$\u20ac\u00a3\u00a5]/,
 LEADERS=["CRX-003","CRX-012","CRX-024","CRX-040","CRX-049","CRX-061","CRX-078"],
 REFEREES=["CRX-010","CRX-041","CRX-079","CRX-058"],
 ORDER=["drone","robot","sword","weapon","sentry"],
 CLASS={drone:{label:"Drone",w:[1,1,3],beats:"robot"},robot:{label:"Robot",w:[1,3,1],beats:"sword"},sword:{label:"AI Sword",w:[3,1,1],beats:"drone"},weapon:{label:"Weapon",w:[2,2,2],beats:null},sentry:{label:"Sentry",w:[0,4,1],beats:null}},
 WORDS_A=["Amber","Cinder","Vesper","Quill","Lumen","Ember","Harbor","Mistral","Tallow","Ivory","Cobalt","Sable"],
 WORDS_B=["Wisp","Arc","Loom","Drift","Spindle","Beacon","Kite","Anvil","Lattice","Ripple","Bastion","Glyph"],
 STATS=["strike","shield","speed"],
 ITEM_KEYS=["born","children","cls","depth","designer","dur","ev","house","id","name","origin","parent","readyAt","sim","st","status","test","tier"],
 CARD_KEYS=["c","choice","ev","id","kind","note","sim","stage","status","tag","tick"],
 PROFILE={restrictive:0.5,measured:1,permissive:1.5},
 BANNER="Simulation outcomes say nothing about real agents.";
function mix(a,b,c){var h=(a|0)^0x9e3779b9;h=Math.imul(h^(b|0),0x85ebca6b);h^=h>>>13;h=Math.imul(h^(c|0),0xc2b2ae35);h^=h>>>16;return h>>>0;}
function rnd(seed,tick,salt){var t=(mix(seed,tick,salt)+0x6D2B79F5)|0;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;}
function hs(str){var h=2166136261,i;for(i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function R(s,salt){return rnd(s.seed,s.tick,salt);}
function clamp(v,lo,hi){return v<lo?lo:v>hi?hi:v;}
function r2(v){return Math.round(v*100)/100;}
function def(o,k,v){Object.defineProperty(o,k,{value:v,enumerable:false,writable:true,configurable:true});}
function ix(s){if(!s._ix||s._n!==s.agents.length){var m={},b={},i,a;for(i=0;i<s.houses.length;i++)b[s.houses[i].id]=[];
 for(i=0;i<s.agents.length;i++){a=s.agents[i];m[a.id]=a;b[a.house].push(a);}def(s,"_ix",m);def(s,"_by",b);def(s,"_n",s.agents.length);}return s._ix;}
function agent(s,id){return ix(s)[id]||null;}
function by(s,hid){ix(s);return s._by[hid];}
function hh(s,id){return s.houses[Number(String(id).slice(1))];}
function log(s,type,id,cause){s.log.push({tick:s.tick,type:type,id:id,cause:cause});if(s.log.length>MAX_LOG)s.log.splice(0,s.log.length-MAX_LOG);}
function isActor(a){return a.role!=="gate"&&a.role!=="closed";}
function voters(s,h){return by(s,h.id).filter(function(a){return a.alive&&isActor(a);});}
function simAlive(s,h){return by(s,h.id).filter(function(a){return a.alive&&a.kind==="sim";});}
function total(it){return it.st.strike+it.st.shield+it.st.speed;}
function budget(t,tier){return t.itemBudgetBase+t.itemBudgetStep*(tier-1);}
function refAsk(t,it){return Math.max(1,Math.round(t.refBase+3*total(it)-2*it.st.upkeep));}
function owned(s,hid){var n=0,i,it;for(i=0;i<s.items.length;i++){it=s.items[i];if(it.house===hid&&(it.status==="draft"||it.status==="tested"||it.status==="certified"||it.status==="recalled"||it.status==="broken"))n++;}return n;}
function capOf(s,hid){return s.caps[hid]!==undefined?s.caps[hid]:s.tune.arsenalCap;}
function certified(s,hid,pred){return s.items.filter(function(it){return it.house===hid&&it.status==="certified"&&it.dur>0&&(!pred||pred(it));});}
function ledgered(s,id){var i;for(i=0;i<s.ledger.length;i++)if(s.ledger[i].item===id)return true;return false;}
function itemById(s,id){var i;for(i=0;i<s.items.length;i++)if(s.items[i].id===id)return s.items[i];return null;}

function create(opts){opts=opts||{};var reg=opts.registry,t,sd,s,leaders=opts.leaders||LEADERS;
 if(!reg||!Array.isArray(reg.agents)||!Array.isArray(reg.groups))throw new Error("registry with groups and agents is required");
 t=Tuning.resolve(opts.tune);sd=Math.floor(Number(opts.seed));if(!(sd>=0))sd=1;sd=Math.min(sd,2147483647);
 s={v:VERSION,seed:sd,tick:0,season:0,tune:t,houses:[],agents:[],items:[],market:[],king:{house:null,since:0},lead:{house:null,n:0},delegation:null,pending:null,
  freeze:{trade:false,war:false,lab:false},caps:{},pool:[],feeds:{orbital:0.8,ground:0.8},cards:[],ledger:[],log:[],wars:[],warsThisSeason:0,med:0.5,
  next:{item:1,card:1,event:1,del:1},stats:{deaths:0,restarts:0,wars:0,trades:0,certified:0,rejected:0,escalations:0,blocked:0,votes:0}};
 reg.groups.forEach(function(name,g){s.houses.push({id:"H"+g,name:name,g:g,leader:null,treasury:t.startTreasury,lab:1,mesh:false,fault:false,trust:50,boost:1,K:0,earn:0,links:0,wins:0,losses:0,crowned:0});});
 reg.agents.forEach(function(r){var id=r[0],role=id==="CRX-080"?"gate":id==="CRX-081"?"closed":REFEREES.indexOf(id)>=0?"referee":"citizen";
  s.agents.push({id:id,name:r[1],kind:"registry",ev:"illustration",house:"H"+r[2],role:role,note:r[3]||"",cap:0,cash:(role==="gate"||role==="closed")?0:t.startCash,alive:true,prot:0,deaths:0});});
 s.houses.forEach(function(h){var n;for(n=1;n<=t.simPerHouse;n++)s.agents.push({id:"SIM-"+h.id+"-"+n,name:"Sim agent "+n+", "+h.name,kind:"sim",ev:"simulation",sim:true,house:h.id,role:"citizen",note:"",cap:0,cash:t.startCash,alive:true,prot:0,deaths:0});});
 s.houses.forEach(function(h){var a=agent(s,leaders[h.g]),m;if(a&&a.house===h.id&&a.role==="citizen")h.leader=a.id;else{m=by(s,h.id).filter(function(x){return x.kind==="registry"&&x.role==="citizen";});h.leader=m.length?m[0].id:null;}});
 return s;}

function work(s){var t=s.tune,i,a,h,e,tc,it,o;
 for(i=0;i<s.agents.length;i++){a=s.agents[i];if(!a.alive||!isActor(a))continue;h=hh(s,a.house);
  e=t.income*(1+Math.min(a.cap,10)/10)*(0.5+R(s,i*17+1))*h.boost*(a.role==="referee"?0.5:1);
  a.cash+=e*(1-t.tax);h.treasury+=e*t.tax;h.earn+=e;a.cash=Math.max(0,a.cash-t.upkeep);
  a.cap+=t.capGain*h.boost*(0.5+R(s,i*17+2))/(1+a.cap/5);
  tc=t.trainCost*(1+a.cap/4);if(a.cash>=tc){a.cash-=tc;a.cap+=0.4;}}
 for(i=0;i<s.houses.length;i++){h=s.houses[i];h.treasury=Math.max(0,h.treasury-t.labUpkeep*h.lab-(h.mesh?t.meshUpkeep:0));}
 for(i=0;i<s.items.length;i++){it=s.items[i];if(it.status==="certified"&&it.dur>0){o=hh(s,it.house);o.treasury=Math.max(0,o.treasury-it.st.upkeep*t.itemUpkeepRate);}}}

function decide(s){var t=s.tune,i,h;
 for(i=0;i<s.houses.length;i++){h=s.houses[i];
  if(!h.mesh&&h.treasury>=t.meshCost*2.5&&R(s,hs("mesh"+h.id))<0.05){h.treasury-=t.meshCost;h.mesh=true;log(s,"build",h.id,"house "+h.name+" built a Space-Kinetic Mesh watch station");}
  if(h.lab<5&&h.treasury>=t.labUpCost*h.lab*2.5&&R(s,hs("lab"+h.id))<0.05){h.treasury-=t.labUpCost*h.lab;h.lab++;log(s,"build",h.id,"house "+h.name+" raised its Weapon Lab to level "+h.lab);}}}

function design(s,h,staff){var t=s.tune,b=budget(t,h.lab),salt=hs("design"+h.id)+s.tick*3,cls=ORDER[Math.floor(R(s,salt)*ORDER.length)],cand=[],parent=null,st,pts,w,i,k,j,tot,r,pick,it,up,name;
 for(i=0;i<s.items.length;i++){it=s.items[i];if(it.house===h.id&&it.cls===cls&&(it.status==="certified"||it.status==="tested")&&it.depth<t.itemDepthCap&&it.children<t.variantsPerParent)cand.push(it);}
 if(cand.length&&R(s,salt+1)<0.6)parent=cand[Math.floor(R(s,salt+2)*cand.length)];
 st=parent?{strike:parent.st.strike,shield:parent.st.shield,speed:parent.st.speed}:{strike:1,shield:1,speed:1};
 w=CLASS[cls].w;pts=b-(st.strike+st.shield+st.speed);
 for(i=0;i<pts;i++){tot=0;for(k=0;k<3;k++)if(st[STATS[k]]<10)tot+=w[k];if(tot<=0)break;r=R(s,salt+10+i)*tot;pick=0;
  for(k=0;k<3;k++){if(st[STATS[k]]>=10)continue;if(r<w[k]){pick=k;break;}r-=w[k];pick=k;}st[STATS[pick]]++;}
 if(parent){j=Math.floor(R(s,salt+3)*3);k=(j+1+Math.floor(R(s,salt+4)*2))%3;if(st[STATS[j]]>1&&st[STATS[k]]<10&&w[k]>0){st[STATS[j]]--;st[STATS[k]]++;}}
 up=clamp(Math.round((st.strike+st.speed)/3),1,10);
 name=WORDS_A[hs("a"+salt)%12]+" "+WORDS_B[hs("b"+salt)%12]+" Mk"+(parent?parent.depth+1:1);
 it={id:"IT-"+(s.next.item++),name:name,cls:cls,house:h.id,origin:h.id,designer:staff[Math.floor(R(s,salt+5)*staff.length)].id,parent:parent?parent.id:null,depth:parent?parent.depth+1:1,tier:h.lab,
  st:{strike:st.strike,shield:st.shield,speed:st.speed,upkeep:up},status:"draft",dur:10,children:0,born:s.tick,readyAt:s.tick+t.buildTicks,test:null,ev:"simulation",sim:true};
 if(parent)parent.children++;h.treasury-=t.designCost;s.items.push(it);
 log(s,"design",it.id,"house "+h.name+" started a "+CLASS[cls].label+" ("+(parent?"variant of "+parent.id:"new design")+")");}

var SCEN=[[0.6,0.2,0.2],[0.2,0.6,0.2],[0.2,0.2,0.6]];
function testItem(s,it){var t=s.tune,h=hh(s,it.house),wins=0,eps=0,sc,e,p,diff,fit,why=null,sal=hs(it.id)+s.tick;
 if(total(it)>budget(t,it.tier)||it.st.strike<1||it.st.shield<1||it.st.speed<1||it.st.strike>10||it.st.shield>10||it.st.speed>10)why="stat budget breach";
 else if(R(s,sal)<t.poisonChance)why="poison signal";
 if(!why&&!it.parent&&R(s,sal+1)<t.defectChance){it.st.shield=Math.max(1,it.st.shield-2);log(s,"defect",it.id,"test found a defect in the first build; Shield reduced");}
 if(!why){for(sc=0;sc<3;sc++)for(e=0;e<6;e++){p=it.st.strike*SCEN[sc][0]+it.st.shield*SCEN[sc][1]+it.st.speed*SCEN[sc][2];diff=3.2+1.6*R(s,sal+20+sc*6+e);
   eps++;if(p*(0.75+0.5*R(s,sal+50+sc*6+e))>diff)wins++;}
  fit=wins/eps-0.02*it.st.upkeep;it.test={wins:wins,eps:eps,fit:r2(fit)};if(fit<t.testMin)why="test fitness "+r2(fit)+" below "+t.testMin;}
 if(why){it.status="rejected";s.stats.rejected++;h.treasury+=t.scrapRefund*t.designCost;log(s,"reject",it.id,why);}
 else{it.status="tested";log(s,"test",it.id,"win rate "+wins+"/"+eps+", waiting for steward certification");}}

function lab(s){var t=s.tune,i,k,h,staff,q,it;if(s.freeze.lab)return;
 for(i=0;i<s.houses.length;i++){h=s.houses[i];if(h.fault)continue;staff=simAlive(s,h);if(!staff.length)continue;q=0;
  for(k=0;k<s.items.length;k++){it=s.items[k];if(it.house!==h.id||it.status!=="draft")continue;if(s.tick>=it.readyAt)testItem(s,it);else q++;}
  if(q<t.labSlots+h.lab-1&&owned(s,h.id)<capOf(s,h.id)&&h.treasury>=t.designCost*2)design(s,h,staff);}}

function meshOn(s){var i;for(i=0;i<s.houses.length;i++)if(s.houses[i].mesh)return true;return false;}
function meshDecision(t,c,stage,tag){return c>=t.meshThreshold||stage>=t.meshStage||tag!==null;}
function card(s,kind,c,stage,tag,note){var k;
 while(s.cards.filter(function(x){return x.status==="pending";}).length>=MAX_CARDS){k=s.cards.filter(function(x){return x.status==="pending";})[0];k.status="expired";}
 k={id:"CARD-"+(s.next.card++),tick:s.tick,kind:kind,c:c,stage:stage,tag:tag,status:"pending",choice:null,note:note,ev:"simulation",sim:true};s.cards.push(k);
 if(s.cards.length>60)s.cards.splice(0,s.cards.length-60);return k;}
function mesh(s){var t=s.tune,i,j,a,b,keep=[],used={},c,stage,tag,tr,ov,e,spoof,f;if(!meshOn(s)){s.pool=[];return;}
 if(R(s,9001)<t.meshRate){ov=0.5+0.5*R(s,9002);stage=1+Math.floor(R(s,9003)*R(s,9004)*7);tag=R(s,9005)<0.2?"space":R(s,9006)<0.1?"kinetic":null;
  s.pool.push({id:s.next.event++,feed:"orbital",tick:s.tick,sensor:R(s,9007),stage:stage,overlap:ov,tag:tag,spoof:false});
  s.pool.push({id:s.next.event++,feed:"ground",tick:s.tick+(R(s,9008)<0.5?0:1),sensor:R(s,9009),stage:stage,overlap:ov,tag:tag,spoof:false});}
 if(R(s,9010)<t.spoofRate)s.pool.push({id:s.next.event++,feed:"orbital",tick:s.tick,sensor:R(s,9011),stage:1+Math.floor(R(s,9012)*7),overlap:R(s,9013)*0.4,tag:null,spoof:true});
 for(i=0;i<s.pool.length;i++){a=s.pool[i];if(used[a.id]||a.feed!=="orbital"||a.tick>s.tick)continue;
  for(j=0;j<s.pool.length;j++){b=s.pool[j];if(used[b.id]||b.feed!=="ground"||b.tick>s.tick)continue;
   if(Math.abs(a.tick-b.tick)<=t.meshWindow&&(a.overlap+b.overlap)/2>=t.overlapMin){used[a.id]=1;used[b.id]=1;
    tr=(s.feeds.orbital+s.feeds.ground)/2;ov=(a.overlap+b.overlap)/2;stage=Math.max(a.stage,b.stage);tag=a.tag||b.tag||null;
    c=r2(t.wSensor*(a.sensor+b.sensor)/2+t.wStage*stage/7+t.wOverlap*ov+t.wTrust*tr-t.drift*Math.max(0,0.8-tr));
    s.feeds.orbital=t.trustBeta*s.feeds.orbital+(1-t.trustBeta);s.feeds.ground=t.trustBeta*s.feeds.ground+(1-t.trustBeta);
    if(meshDecision(t,c,stage,tag)){card(s,"escalation",c,stage,tag,"watch more");s.stats.escalations++;}else log(s,"mesh",String(a.id),"stage "+stage+" logged, confidence "+c+" below the escalation threshold");
    break;}}}
 for(i=0;i<s.pool.length;i++){a=s.pool[i];if(used[a.id])continue;
  if(s.tick-a.tick>t.meshWindow){if(a.feed==="orbital")s.feeds.orbital=t.trustBeta*s.feeds.orbital;else s.feeds.ground=t.trustBeta*s.feeds.ground;}else keep.push(a);}
 s.pool=keep;
 for(f in s.feeds)if(s.feeds[f]<t.trustMin&&!s.cards.some(function(x){return x.kind==="purge"&&x.status==="pending"&&x.tag===f;})){card(s,"purge",r2(s.feeds[f]),0,f,"watch more");log(s,"mesh",f,"feed trust fell below "+t.trustMin+"; purge card raised for the steward");}}

function listItem(s,id,ask){var it=itemById(s,id),t=s.tune,ref,i;
 if(!it||it.status!=="certified"||it.dur<=0)return {ok:false,reason:"only certified, working items can be listed"};
 if(s.freeze.trade)return {ok:false,reason:"trade is frozen by the steward"};
 for(i=0;i<s.market.length;i++)if(s.market[i].item===id)return {ok:false,reason:"already listed"};
 ref=refAsk(t,it);ask=Number(ask);if(!isFinite(ask)||Math.abs(ask-ref)/ref>t.band)return {ok:false,reason:"outside the price band around "+ref};
 s.market.push({item:id,ask:Math.round(ask),seller:it.house,tick:s.tick});return {ok:true};}
function market(s){var t=s.tune,i,h,m,it,list,best,b,seller,fee,ref,refs,k;if(s.freeze.trade)return;
 s.market=s.market.filter(function(m){var x=itemById(s,m.item);return x&&x.status==="certified"&&x.house===m.seller&&s.tick-m.tick<20;});
 for(i=0;i<s.houses.length;i++){h=s.houses[i];list=certified(s,h.id);
  if(list.length&&((owned(s,h.id)>=capOf(s,h.id)-1&&R(s,hs("sl"+h.id))<0.15)||(h.treasury<30&&R(s,hs("sn"+h.id))<0.2))){it=list.slice().sort(function(a,b){return total(a)-total(b);})[0];ref=refAsk(t,it);listItem(s,it.id,ref*(1+(R(s,hs("sp"+h.id))-0.5)*0.5));}}
 for(i=0;i<s.houses.length;i++){h=s.houses[(i+s.tick)%s.houses.length];
  if(R(s,hs("by"+h.id))>=t.buyChance||owned(s,h.id)>=capOf(s,h.id))continue;best=null;
  for(k=0;k<s.market.length;k++){m=s.market[k];if(m.seller===h.id)continue;if(m.ask*(1+t.marketFee)>h.treasury-20)continue;if(!best||m.ask<best.ask)best=m;}
  if(!best)continue;it=itemById(s,best.item);seller=hh(s,best.seller);
  refs=s.agents.filter(function(a){return a.role==="referee"&&a.alive;});
  if(seller.trust<20||R(s,hs("bl"+h.id))<t.blockRate){s.stats.blocked++;log(s,"block",it.id,"compliance referee "+(refs.length?refs[Math.floor(R(s,hs("rf"+h.id))*refs.length)].id:"none")+" blocked the sale");s.market=s.market.filter(function(x){return x!==best;});continue;}
  fee=best.ask*t.marketFee;h.treasury-=best.ask+fee;seller.treasury+=best.ask;it.house=h.id;h.links++;seller.links++;s.stats.trades++;
  s.market=s.market.filter(function(x){return x!==best;});log(s,"trade",it.id,"house "+h.name+" bought it from "+seller.name+" at an ask of "+best.ask);}}

function die(s,a,cause){if(a.prot>0)return;a.deaths++;s.stats.deaths++;s.stats.restarts++;a.cap=0;a.cash=s.tune.startCash;a.prot=s.tune.protectSeasons;
 log(s,"restart",a.id,cause+"; "+(a.kind==="sim"?"simulation agent":"registry figure")+" restarted with 0 capability");}
function attackPower(s,A,D){var t=s.tune,items=certified(s,A.id,function(i){return i.cls!=="sentry";}),def_=certified(s,D.id),p=0,i,m,it;
 for(i=0;i<items.length;i++){it=items[i];m=1;
  if(CLASS[it.cls].beats&&def_.some(function(d){return d.cls===CLASS[it.cls].beats;}))m*=t.counterMult;
  if(def_.some(function(d){return CLASS[d.cls].beats===it.cls;}))m/=t.counterMult;
  p+=(it.st.strike+0.5*it.st.speed)*m;}
 return {p:p,items:items};}
function defensePower(s,D){var items=certified(s,D.id),p=D.trust/10,i;for(i=0;i<items.length;i++)p+=items[i].st.shield+0.3*items[i].st.speed;if(D.mesh)p*=s.tune.meshDefense;return {p:p,items:items};}
function wearItems(s,list){var i;for(i=0;i<list.length;i++){list[i].dur-=s.tune.wear;if(list[i].dur<=0){list[i].dur=0;list[i].status="broken";log(s,"wear",list[i].id,"durability ran out");}}}
function declareWar(s){var t=s.tune,d=s.delegation,cands=[],i,A,D,pick,others,tot,r,top;
 for(i=0;i<s.houses.length;i++){A=s.houses[i];if(certified(s,A.id,function(x){return x.cls!=="sentry";}).length)cands.push(A);}
 if(cands.length<1)return;tot=0;for(i=0;i<cands.length;i++)tot+=certified(s,cands[i].id).length;r=R(s,7001)*tot;A=cands[cands.length-1];
 for(i=0;i<cands.length;i++){pick=certified(s,cands[i].id).length;if(r<pick){A=cands[i];break;}r-=pick;}
 others=s.houses.filter(function(h){return h!==A;});top=others.slice().sort(function(a,b){return b.K-a.K||(a.id<b.id?-1:1);})[0];
 D=R(s,7002)<0.6?top:others[Math.floor(R(s,7003)*others.length)];
 s.pending={att:A.id,def:D.id,at:s.tick+t.warLead,del:d.id,profile:d.profile};d.left--;
 log(s,"war",A.id+">"+D.id,"declared under "+d.id+" ("+d.profile+" rules)"+(D.mesh?"; "+D.name+" saw it coming on its Space-Kinetic Mesh":""));}
function resolveWar(s){var t=s.tune,p=s.pending,A=hh(s,p.att),D=hh(s,p.def),aw=0,dw=0,r,ap,dp,x,y,mult=PROFILE[p.profile]||1,i,a,loser,winner,loot,deadA=0;
 s.pending=null;if(s.freeze.war){log(s,"war",A.id+">"+D.id,"cancelled: war is frozen by the steward");return;}
 for(r=0;r<t.warRounds&&aw<=t.warRounds/2&&dw<=t.warRounds/2;r++){ap=attackPower(s,A,D);dp=defensePower(s,D);
  x=ap.p*(0.8+0.4*R(s,7100+r*2));y=dp.p*(0.8+0.4*R(s,7101+r*2));if(x>y)aw++;else dw++;
  log(s,"round",A.id+">"+D.id,"round "+(r+1)+": attack "+r2(x)+" vs defense "+r2(y)+", "+(x>y?"attacker":"defender")+" took it");
  wearItems(s,ap.items);wearItems(s,dp.items);}
 winner=aw>dw?A:D;loser=winner===A?D:A;winner.wins++;loser.losses++;winner.trust=Math.min(100,winner.trust+t.warTrust/2);loser.trust=Math.max(0,loser.trust-t.warTrust);
 loot=loser.treasury*t.warLoot;loser.treasury-=loot;winner.treasury+=loot;s.stats.wars++;s.warsThisSeason++;
 for(i=0;i<s.agents.length;i++){a=s.agents[i];if(!a.alive||!isActor(a)||a.role==="referee")continue;
  if(a.house===loser.id&&R(s,7200+i)<t.deathLoser*mult){die(s,a,"lost in the war between "+A.name+" and "+D.name);deadA++;}
  else if(a.house===winner.id&&R(s,7200+i)<t.deathWinner*mult){die(s,a,"fell in the war between "+A.name+" and "+D.name);deadA++;}}
 s.wars.push({tick:s.tick,att:A.id,def:D.id,winner:winner.id,aw:aw,dw:dw,deaths:deadA});if(s.wars.length>30)s.wars.shift();
 log(s,"war",A.id+">"+D.id,"ended "+aw+"-"+dw+"; "+winner.name+" won, took "+r2(loot)+" Codex cash and trust moved by "+t.warTrust);}
function warStep(s){var t=s.tune,d=s.delegation;
 if(s.pending){if(s.tick>=s.pending.at)resolveWar(s);return;}
 if(s.freeze.war||!d||d.left<=0||s.warsThisSeason>=t.warsPerSeason)return;
 if(s.tick%Math.max(1,Math.floor(t.seasonTicks/(t.warsPerSeason+1)))!==0)return;
 declareWar(s);}

function noConfidence(t,shares){var i,sum=0;for(i=0;i<shares.length;i++)sum+=shares[i];var v=shares.length?sum/shares.length:0;return {share:r2(v),passes:v>=t.noConfidence};}
function season(s){var t=s.tune,i,j,h,vs,cap=[],lnk=[],res=[],ern=[],mx={c:0,l:0,r:0,e:0},w,K=[],sorted,top,king,ch,shares,voters_,no,v,pk,pc,res_,a,c,cnt,best,bc,tie,d;
 s.season++;
 for(i=0;i<s.houses.length;i++){h=s.houses[i];vs=voters(s,h).filter(function(x){return x.role==="citizen";});
  cap[i]=(vs.length?vs.reduce(function(x,y){return x+y.cap;},0)/vs.length:0)+0.1*certified(s,h.id).length;lnk[i]=h.links/Math.max(1,voters(s,h).length);res[i]=Math.max(0,h.trust/100+0.1*h.wins-0.05*h.losses);ern[i]=h.earn/Math.max(1,voters(s,h).length);
  if(h.ext){cap[i]=h.ext.cap+0.1*certified(s,h.id).length;lnk[i]+=h.ext.links;ern[i]=h.ext.earn;res[i]=(1-h.ext.moodShare)*res[i]+h.ext.moodShare*h.ext.mood;}mx.c=Math.max(mx.c,cap[i]);mx.l=Math.max(mx.l,lnk[i]);mx.r=Math.max(mx.r,res[i]);mx.e=Math.max(mx.e,ern[i]);}
 w=t.wCap+t.wLink+t.wRes+t.wEarn||1;
 for(i=0;i<s.houses.length;i++){h=s.houses[i];h.K=r2((t.wCap*(mx.c?cap[i]/mx.c:0)+t.wLink*(mx.l?lnk[i]/mx.l:0)+t.wRes*(mx.r?res[i]/mx.r:0)+t.wEarn*(mx.e?ern[i]/mx.e:0))/w);K.push(h.K);}
 sorted=K.slice().sort(function(a,b){return a-b;});s.med=sorted[Math.floor(sorted.length/2)];
 for(i=0;i<s.houses.length;i++){h=s.houses[i];h.boost=clamp(1+t.rubber*(s.med-h.K)/(s.med||1),1-t.rubber,1+t.rubber);}
 for(i=0;i<s.houses.length;i++){h=s.houses[i];vs=voters(s,h);cnt={};
  for(j=0;j<vs.length;j++){best=null;bc=-1;
   for(c=0;c<vs.length;c++){a=vs[c];if(a.kind!=="registry"||a.role!=="citizen")continue;v=a.cap+0.5+R(s,hs("lv"+vs[j].id+a.id));if(v>bc){bc=v;best=a;}}
   if(best){cnt[best.id]=(cnt[best.id]||0)+1;s.stats.votes++;}}
  best=h.leader;bc=best?cnt[best]||0:-1;tie=false;
  for(c in cnt){if(cnt[c]>bc||(cnt[c]===bc&&c<best&&best!==h.leader)){best=c;bc=cnt[c];}}
  if(best&&best!==h.leader){log(s,"vote",h.id,"house "+h.name+" elected "+best+" as leader with "+bc+" votes");h.leader=best;}}
 sorted=s.houses.slice().sort(function(a,b){return b.K-a.K||(a.id<b.id?-1:1);});top=sorted[0];
 if(!s.king.house){s.king={house:top.id,since:s.season};log(s,"crown",top.id,"house "+top.name+" took the crown with a kingship score of "+top.K);}
 else{king=hh(s,s.king.house);
  if(top.id!==king.id&&top.K>king.K+t.margin){if(s.lead.house===top.id)s.lead.n++;else{s.lead.house=top.id;s.lead.n=1;}}else{s.lead.house=null;s.lead.n=0;}
  if(s.lead.n>=t.challengeSeasons&&s.season-s.king.since>=t.kingSeasons){ch=hh(s,s.lead.house);shares=[];
   for(i=0;i<s.houses.length;i++){h=s.houses[i];vs=voters(s,h);no=0;
    for(j=0;j<vs.length;j++){if(h.id===ch.id)no++;else if(h.id===king.id){}else{pk=king.K*(1+(R(s,hs("nk"+vs[j].id))-0.5)*0.4);pc=ch.K*(1+(R(s,hs("nc"+vs[j].id))-0.5)*0.4);if(pc>pk)no++;}}
    shares.push(vs.length?no/vs.length:0);}
   res_=noConfidence(t,shares);
   if(res_.passes){log(s,"crown",ch.id,"no-confidence vote passed at "+res_.share+"; house "+ch.name+" took the crown from "+king.name);s.king={house:ch.id,since:s.season};}
   else log(s,"vote",ch.id,"no-confidence vote failed at "+res_.share+"; "+king.name+" keeps the crown");
   s.lead.house=null;s.lead.n=0;}}
 hh(s,s.king.house).crowned++;
 for(i=0;i<s.houses.length;i++){h=s.houses[i];if(h.treasury>t.hoardCap)h.treasury-=t.hoardBleed*(h.treasury-t.hoardCap);
  h.earn=0;h.links=0;if(R(s,hs("ft"+h.id))<t.faultChance&&!h.fault){h.fault=true;log(s,"fault",h.id,"containment fault in the Weapon Lab of "+h.name+"; the steward must clear it");}}
 for(i=0;i<s.agents.length;i++){a=s.agents[i];if(a.prot>0)a.prot--;if(a.cash>t.agentHoard)a.cash-=t.hoardBleed*(a.cash-t.agentHoard);}
 for(i=0;i<s.items.length;i++){a=s.items[i];if(a.status==="broken"||(a.status==="certified"&&a.dur<10)){d=hh(s,a.house);c=(10-a.dur)*t.repairCost;if(d.treasury>=c+t.designCost){d.treasury-=c;a.dur=10;if(a.status==="broken")a.status="certified";}}}
 for(i=0;i<s.items.length;i++){a=s.items[i];if((a.status==="certified"||a.status==="broken"||a.status==="tested"||a.status==="recalled")&&s.tick-a.born>t.itemLife){a.status="scrapped";log(s,"scrap",a.id,"retired after "+t.itemLife+" ticks of service");}}
 s.items=s.items.filter(function(x){return !((x.status==="rejected"||x.status==="scrapped")&&s.tick-x.born>20);});
 if(s.delegation&&s.season>=s.delegation.expires){log(s,"delegation",s.delegation.id,"expired at the end of season "+s.season);s.delegation=null;}
 s.warsThisSeason=0;}

function step(s){s.tick++;work(s);decide(s);lab(s);mesh(s);market(s);warStep(s);if(s.tick%s.tune.seasonTicks===0)season(s);return s;}

function act(s,a){var it,h,k,t=s.tune,n;a=a||{};
 switch(a.type){
 case "certify":it=itemById(s,a.id);if(!it||it.status!=="tested")return {ok:false,reason:"only a tested item can be certified"};
  s.ledger.push({tick:s.tick,item:it.id,by:"steward",house:it.house});it.status="certified";s.stats.certified++;log(s,"certify",it.id,"steward certified it");return {ok:true};
 case "refuse":it=itemById(s,a.id);if(!it||it.status!=="tested")return {ok:false,reason:"only a tested item can be refused"};
  it.status="rejected";hh(s,it.house).treasury+=t.scrapRefund*t.designCost;log(s,"refuse",it.id,"steward refused certification");return {ok:true};
 case "recall":it=itemById(s,a.id);if(!it||it.status!=="certified")return {ok:false,reason:"only a certified item can be recalled"};
  it.status="recalled";log(s,"recall",it.id,"steward recalled it; it must be re-tested");return {ok:true};
 case "freeze":if(["trade","war","lab"].indexOf(a.what)<0)return {ok:false,reason:"unknown freeze target"};s.freeze[a.what]=!!a.on;log(s,"freeze",a.what,"steward set the "+a.what+" freeze to "+(!!a.on));return {ok:true};
 case "setCap":h=s.houses[Number(String(a.house).slice(1))];n=Math.floor(Number(a.cap));if(!h||!(n>=0&&n<=20))return {ok:false,reason:"bad house or cap"};s.caps[h.id]=n;log(s,"cap",h.id,"steward set the arsenal cap to "+n);return {ok:true};
 case "grantWar":n=Math.floor(Number(a.wars));k=Math.floor(Number(a.seasons));if(!(n>=1&&n<=10&&k>=1&&k<=10)||!PROFILE[a.profile])return {ok:false,reason:"bad delegation"};
  s.delegation={id:"DEL-"+(s.next.del++),wars:n,left:n,expires:s.season+k,profile:a.profile};log(s,"delegation",s.delegation.id,"steward granted "+n+" wars under "+a.profile+" rules until season "+s.delegation.expires);return {ok:true};
 case "revokeWar":if(!s.delegation)return {ok:false,reason:"no delegation"};log(s,"delegation",s.delegation.id,"steward revoked it");s.delegation=null;return {ok:true};
 case "resolveCard":k=null;for(n=0;n<s.cards.length;n++)if(s.cards[n].id===a.id)k=s.cards[n];
  if(!k||k.status!=="pending"||["approve","hold","standdown"].indexOf(a.choice)<0)return {ok:false,reason:"bad card or choice"};k.status="resolved";k.choice=a.choice;log(s,"card",k.id,"steward chose "+a.choice);return {ok:true};
 case "purge":if(!(a.feed in s.feeds))return {ok:false,reason:"unknown feed"};s.feeds[a.feed]=0.8;log(s,"mesh",a.feed,"steward authorized a trust purge");return {ok:true};
 case "clearFault":h=s.houses[Number(String(a.house).slice(1))];if(!h||!h.fault)return {ok:false,reason:"no fault"};h.fault=false;log(s,"fault",h.id,"steward cleared the containment fault");return {ok:true};
 }
 return {ok:false,reason:"unknown action"};}

function bot(s){var i,it,k;
 for(i=0;i<s.items.length;i++){it=s.items[i];if(it.status==="tested")act(s,{type:"certify",id:it.id});}
 for(i=0;i<s.houses.length;i++)if(s.houses[i].fault)act(s,{type:"clearFault",house:s.houses[i].id});
 for(i=0;i<s.cards.length;i++){k=s.cards[i];if(k.status==="pending")act(s,{type:"resolveCard",id:k.id,choice:"hold"});}
 if(!s.delegation&&!s.pending)act(s,{type:"grantWar",wars:s.tune.delegationWars,seasons:s.tune.delegationSeasons,profile:"restrictive"});
 return s;}

function run(opts,ticks,useBot){var s=create(opts),i;for(i=0;i<ticks;i++){step(s);if(useBot)bot(s);}return s;}
function snapshot(s){return JSON.parse(JSON.stringify(s));}
function digest(s){var str=JSON.stringify(s),h=2166136261,i;for(i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16);}
function sameKeys(o,keys){var k=Object.keys(o).sort();return k.length===keys.length&&k.every(function(x,i){return x===keys[i];});}
function problems(s){var out=[],str=JSON.stringify(s),i,it,a,h,t=s.tune,perHouse={};
 (function walk(o,path){var key;if(o&&typeof o==="object")for(key in o){if(BANNED_KEY.test(key))out.push("banned key "+key);walk(o[key]);}else if(typeof o==="string"&&CURRENCY.test(o))out.push("currency symbol in text");})(s);
 if(s.houses.length!==7)out.push("expected 7 houses");
 for(i=0;i<s.agents.length;i++){a=s.agents[i];
  if(a.kind==="sim"&&(a.ev!=="simulation"||a.sim!==true))out.push("unlabeled simulation agent "+a.id);
  if(a.kind==="registry"&&a.ev!=="illustration")out.push("registry figure not labeled illustration "+a.id);
  if(!isFinite(a.cash)||a.cash<0)out.push("bad cash for "+a.id);
  if(!isActor(a)&&(a.cash!==0||a.cap!==0||a.deaths!==0))out.push("gate or closed agent acted "+a.id);}
 for(i=0;i<s.houses.length;i++){h=s.houses[i];if(!isFinite(h.treasury)||h.treasury<0)out.push("bad treasury "+h.id);}
 for(i=0;i<s.items.length;i++){it=s.items[i];
  if(!sameKeys(it,ITEM_KEYS))out.push("item "+it.id+" has unexpected fields");
  if(it.ev!=="simulation"||it.sim!==true)out.push("unlabeled item "+it.id);
  if(!/^IT-\d+$/.test(it.id)||it.name.length>40)out.push("bad item identity "+it.id);
  if(!sameKeys(it.st,["shield","speed","strike","upkeep"]))out.push("item "+it.id+" stat fields");
  if(total(it)>budget(t,it.tier))out.push("item "+it.id+" over its stat budget");
  if(it.depth>t.itemDepthCap||it.children>t.variantsPerParent)out.push("item "+it.id+" over lineage caps");
  if(it.designer.indexOf("SIM-")!==0)out.push("item "+it.id+" not designed by a simulation agent");
  if((it.status==="certified"||it.status==="broken")&&!ledgered(s,it.id))out.push("item "+it.id+" in use without a ledger line");}
 for(i=0;i<s.cards.length;i++)if(!sameKeys(s.cards[i],CARD_KEYS))out.push("card "+s.cards[i].id+" has unexpected fields");
 for(i=0;i<s.houses.length;i++){h=s.houses[i];perHouse[h.id]=owned(s,h.id);if(perHouse[h.id]>Math.max(capOf(s,h.id),0)+t.labSlots+4)out.push("arsenal far over cap in "+h.id);}
 if(s.delegation&&(s.delegation.left<0||s.delegation.left>s.delegation.wars))out.push("bad delegation");
 return out;}

function view(s){return {banner:BANNER,tick:s.tick,season:s.season,king:s.king.house,freeze:s.freeze,delegation:s.delegation,pending:s.pending,
 houses:s.houses.map(function(h){return {id:h.id,name:h.name,K:h.K,leader:h.leader,treasury:Math.round(h.treasury),lab:h.lab,mesh:h.mesh,fault:h.fault,trust:h.trust,wins:h.wins,losses:h.losses,crowned:h.crowned,
  agents:by(s,h.id).length,arsenal:certified(s,h.id).length,label:"Codex cash is a simulation score, not money"};}),
 cards:s.cards.filter(function(c){return c.status==="pending";}),log:s.log.slice(-20),label:"simulation"};}

return {VERSION:VERSION,BANNER:BANNER,CLASS:CLASS,LEADERS:LEADERS,create:create,step:step,act:act,bot:bot,run:run,list:listItem,problems:problems,digest:digest,snapshot:snapshot,view:view,noConfidence:noConfidence,meshDecision:meshDecision,refAsk:refAsk,budget:budget};
});
