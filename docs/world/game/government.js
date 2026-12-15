/* world/game/government.js: an elected government for the game city. Simulation only; Codex cash is a game score, not money. Loads as window.WorldGameGovernment and with require() in Node.
   Runs only with ?game=on&agents=on&gov=on (agents-wire.js loads it). Tests: node --test tools/world_game/government.test.js
   Every 4 seasons the Council (the seven house leaders the kernel already elects) elects a King: one ballot per house, 4 of 7 wins, else a runoff, else the larger electorate; trust of 30 needed; at most 2 terms in a row.
   The King names a mandate (growth, trade, learning, security), appoints five ministers from other houses (Council confirms), and has bounded powers: Decree (one policy dial, at most 20 percent from its start, effective next season so the steward can veto it, ends with the term),
   Fund (the City Treasury, 2 percent levy on treasury above the start, at most 60 percent spent a season: a lab level, a cash floor, a capability grant or a mesh), Charter (one expansion proposal per term, approved by the steward in proposals.js).
   Prosperity index 0 to 100 (output 20, commerce 20, fairness 20, capability 15, stability 10, expansion 15); two falling seasons force an early election. Leaders form 4-season alliances (not with a rival).
   It never declares a war, certifies an item or edits canon; it writes only kernel-owned fields plus a hidden store. The kernel's score crown still runs; ks.king is set again right after each kernel season (and the Lots crown when the bridge is on).
   Saves do not replay it: treat a gov=on game as a session. */
(function(root,factory){var g=factory();if(typeof module==="object"&&module.exports)module.exports=g;else{root.WorldGameGovernment=g;g.boot(root);}})(typeof self!=="undefined"?self:this,function(){
"use strict";
var TERM=4,MAX_RUN=2,MIN_TRUST=30,MAX_LOG=60,LEVY=0.02,SPEND=0.6,FALL_LIMIT=2,ALLY_LEN=4,BAND=0.2,POLL=500,
 W={output:20,commerce:20,fairness:20,capability:15,stability:10,expansion:15},
 PART_M={output:"growth",commerce:"trade",fairness:"trade",capability:"learning",stability:"security",expansion:"growth"},
 DIAL={growth:["labUpkeep",0.8],trade:["marketFee",0.8],learning:["trainCost",0.8],security:["meshUpkeep",0.8]},
 SITE={growth:"yard",trade:"market",learning:"council",security:"war"},
 MIN=["treasury","works","commerce","learning","warden"],RV=null;
function hs(s){var h=2166136261,i;for(i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function r2(v){return Math.round(v*100)/100;}
function roll(ks,key){return (hs(String(ks.seed)+":"+(ks.season||0)+":"+key)%1000)/1000;}
function store(ks){if(!ks||typeof ks!=="object")return null;
 if(!ks.__gov)Object.defineProperty(ks,"__gov",{value:{lastSeason:0,king:null,mandate:null,start:0,end:0,run:{},prev:null,lastIndex:null,fall:0,hist:[],treasury:0,decrees:[],nd:0,base:{},ministers:{},allies:{},log:[],elections:0,charterTerm:-1},enumerable:false,writable:true,configurable:true});
 return ks.__gov;}
function hh(ks,id){return ks.houses[Number(String(id).slice(1))]||null;}
function say(G,ks,t){G.log.unshift({season:ks.season||0,text:t});if(G.log.length>MAX_LOG)G.log.pop();}
function actors(ks,hid){return ks.agents.filter(function(a){return a.alive&&a.role!=="gate"&&a.role!=="closed"&&(hid===undefined||a.house===hid);});}
function gini(v){var n=v.length,s=0,d=0,i,j;for(i=0;i<n;i++)s+=v[i];if(!(s>0))return 0;for(i=0;i<n;i++)for(j=0;j<n;j++)d+=Math.abs(v[i]-v[j]);return d/(2*n*s);}
function wealth(ks){var w=0;ks.houses.forEach(function(h){w+=h.treasury;});ks.agents.forEach(function(a){if(a.alive)w+=a.cash;});return w;}
function snap(ks){return {wealth:wealth(ks),trades:ks.stats?ks.stats.trades:0,deaths:ks.stats?ks.stats.deaths:0};}
function parts(ks,G){var n=ks.houses.length,act=actors(ks),w=wealth(ks),pr=G.prev,cap=0,tr=0,ex=0,ce=0,dt,dd;
 dt=pr?(ks.stats?ks.stats.trades:0)-pr.trades:0;dd=pr?(ks.stats?ks.stats.deaths:0)-pr.deaths:0;
 act.forEach(function(a){cap+=a.cap;});cap=act.length?cap/act.length:0;
 ks.houses.forEach(function(h){tr+=h.trust;ex+=(h.lab-1)+(h.mesh?1:0);});tr/=n;
 ks.items.forEach(function(it){if(it.status==="certified"&&it.dur>0)ce++;});
 return {output:clamp(pr&&pr.wealth>0?0.5+3*(w/pr.wealth-1):0.5,0,1),commerce:pr?clamp(dt/Math.max(1,n*0.5),0,1):0.5,fairness:clamp(1-gini(ks.houses.map(function(h){return h.treasury;})),0,1),
  capability:clamp(cap/10,0,1),stability:clamp(tr/100*(1-Math.min(1,dd/Math.max(1,act.length*0.1))),0,1),expansion:clamp((ex+ce)/(n*3),0,1)};}
function indexOf(p){var t=0,w=0,k;for(k in W){t+=W[k]*p[k];w+=W[k];}return r2(100*t/w);}
function weakest(p){var b=null,k;for(k in p)if(b===null||p[k]<p[b]||(p[k]===p[b]&&k<b))b=k;return b;}
function houseWeak(ks,h){var a=actors(ks,h.id),c=0,m={},b=null,k;a.forEach(function(x){c+=x.cap;});c=a.length?c/a.length:0;
 m.expansion=clamp((h.lab-1)/4,0,1);m.output=clamp(h.treasury/((ks.tune.startTreasury||100)*2),0,1);m.stability=h.trust/100;m.capability=clamp(c/10,0,1);
 for(k in m)if(b===null||m[k]<m[b]||(m[k]===m[b]&&k<b))b=k;return b;}
function pk(a,b){return a<b?a+"|"+b:b+"|"+a;}
function allied(G,a,b,s){var u=G.allies[pk(a,b)];return u!==undefined&&u>=s;}
function isRival(ks,a,b){var l;try{l=RV&&RV.list?RV.list(ks):[];}catch(e){l=[];}return l.some(function(r){return (r.a===a&&r.b===b)||(r.a===b&&r.b===a);});}
function eligible(ks,G){return ks.houses.filter(function(h){return h.leader&&h.trust>=MIN_TRUST&&!(G.king===h.id&&(G.run[h.id]||0)>=MAX_RUN);});}
function normK(ks,h){var mx=0;ks.houses.forEach(function(x){if(x.K>mx)mx=x.K;});return mx?h.K/mx:0;}
function platform(ks,h,p){return PART_M[roll(ks,"pl"+h.id)<0.6?weakest(p):houseWeak(ks,h)];}
function ballot(ks,G,v,cands,plats,p){var best=null,bs=-1e9,wk=PART_M[weakest(p)],vw=PART_M[houseWeak(ks,v)];
 cands.forEach(function(c){var sc=(c.id===v.id?1:0)+(plats[c.id]===wk?0.8:plats[c.id]===vw?0.2:0)+(allied(G,v.id,c.id,ks.season||0)?0.6:0)+0.6*normK(ks,c)
  +(G.king===c.id&&G.lastIndex!==null?0.4*(G.lastIndex/100-0.5):0)+0.3*roll(ks,"b"+v.id+c.id);
  if(sc>bs||(sc===bs&&c.id<best.id)){bs=sc;best=c;}});return best;}
function elect(ks,G,p){var cands=eligible(ks,G),plats={},round=cands,rounds=[],need=Math.floor(ks.houses.length/2)+1,w=null,i,tally;
 if(!cands.length)return null;cands.forEach(function(c){plats[c.id]=platform(ks,c,p);});
 for(i=0;i<2&&!w;i++){tally={};round.forEach(function(c){tally[c.id]=0;});
  ks.houses.forEach(function(v){tally[ballot(ks,G,v,round,plats,p).id]++;});rounds.push(JSON.parse(JSON.stringify(tally)));
  w=round.filter(function(c){return tally[c.id]>=need;})[0]||null;
  if(!w){round=round.slice().sort(function(a,b){return tally[b.id]-tally[a.id]||(a.id<b.id?-1:1);}).slice(0,2);if(round.length<2)w=round[0];}}
 if(!w)w=round.slice().sort(function(a,b){return actors(ks,b.id).length-actors(ks,a.id).length||b.K-a.K||(a.id<b.id?-1:1);})[0];
 return {winner:w,mandate:plats[w.id],rounds:rounds};}
function appoint(ks,G){var used={},score={treasury:function(h){return h.treasury;},works:function(h){return h.lab+(h.mesh?0.5:0);},commerce:function(h){return h.trust;},
  learning:function(h){var a=actors(ks,h.id),c=0;a.forEach(function(x){c+=x.cap;});return a.length?c/a.length:0;},warden:function(h){return (h.mesh?100:0)+h.trust;}},s=ks.season||0,need=Math.floor(ks.houses.length/2)+1,out=[];
 G.ministers={};used[G.king]=1;
 MIN.forEach(function(m){var best=null;ks.houses.forEach(function(h){if(used[h.id]||!h.leader)return;if(!best||score[m](h)>score[m](best)||(score[m](h)===score[m](best)&&h.id<best.id))best=h;});
  if(!best)return;var yes=1;ks.houses.forEach(function(v){if(v.id===G.king)return;if(roll(ks,"cf"+m+v.id)<0.45+(allied(G,v.id,G.king,s)?0.35:0)+(v.id===best.id?0.2:0))yes++;});
  if(yes>=need){used[best.id]=1;G.ministers[m]=best.id;out.push(m+": "+best.name);}});
 return out;}
function crown(ks,G,res){var h=res.winner,r=(G.king===h.id?(G.run[h.id]||0):0)+1;
 G.run={};G.run[h.id]=r;G.king=h.id;G.mandate=res.mandate;G.start=ks.season||0;G.end=G.start+TERM;G.fall=0;G.elections++;ks.king={house:h.id,since:G.start};
 var mins=appoint(ks,G);
 say(G,ks,h.name+" was elected King (mandate: "+res.mandate+"; ballots "+res.rounds.map(function(t){return Object.keys(t).map(function(k){return hh(ks,k).name+" "+t[k];}).join(", ");}).join(" / ")+"); ministers "+(mins.length?mins.join("; "):"none confirmed"));}
function revert(ks,G){G.decrees.forEach(function(d){if(d.status==="active"){ks.tune[d.dial]=d.before;d.status="ended";}});}
function activate(ks,G){var s=ks.season||0;G.decrees.forEach(function(d){if(d.status!=="pending"||d.season>=s)return;
 var b=G.base[d.dial],cur=ks.tune[d.dial];if(typeof cur!=="number"||!isFinite(cur)||!b){d.status="void";return;}
 d.before=cur;ks.tune[d.dial]=r2(clamp(cur*d.factor,b*(1-BAND),b*(1+BAND))*1000)/1000;d.status="active";say(G,ks,"Decree "+d.id+" took effect: "+d.dial+" "+d.before+" to "+ks.tune[d.dial]);});}
function decree(ks,G){var d=DIAL[G.mandate],cur;if(!d||!G.king)return;cur=ks.tune[d[0]];if(typeof cur!=="number"||!isFinite(cur))return;
 if(G.decrees.some(function(x){return x.dial===d[0]&&(x.status==="pending"||x.status==="active"||(x.status==="vetoed"&&x.season>=G.start));}))return;
 if(G.decrees.filter(function(x){return x.status==="pending"||x.status==="active";}).length>=2)return;
 if(!G.base[d[0]])G.base[d[0]]=cur;
 G.decrees.unshift({id:"DEC-"+(++G.nd),season:ks.season||0,dial:d[0],factor:d[1],before:null,status:"pending",by:G.king});if(G.decrees.length>20)G.decrees.pop();
 say(G,ks,hh(ks,G.king).name+" decreed "+d[0]+" x"+d[1]+" from next season (the steward may veto)");}
function levy(ks,G){var floor=ks.tune.startTreasury||0,tot=0;ks.houses.forEach(function(h){var x=Math.max(0,h.treasury-floor)*LEVY;h.treasury-=x;tot+=x;});G.treasury+=tot;return tot;}
function fund(ks,G){var b=G.treasury*SPEND,fr=ks.freeze||{},t=ks.tune,m=G.mandate,sp=0,low,c,act,txt=null;if(!G.king||b<1)return 0;
 if(m==="growth"&&!fr.lab){low=ks.houses.filter(function(h){return h.lab<5;}).sort(function(a,b2){return a.lab-b2.lab||(a.id<b2.id?-1:1);})[0];
  if(low){c=t.labUpCost*low.lab;if(c<=b){low.lab++;sp=c;txt="raised the Weapon Lab of "+low.name+" to level "+low.lab;}}}
 else if(m==="trade"){low=ks.houses.slice().sort(function(a,b2){return a.treasury-b2.treasury||(a.id<b2.id?-1:1);})[0];
  if(low&&low.treasury<30){c=Math.min(b,30-low.treasury);low.treasury+=c;sp=c;txt="lifted "+low.name+" to a floor of cash";}}
 else if(m==="learning"){low=ks.houses.slice().sort(function(a,b2){var x=0,y=0,p=actors(ks,a.id),q=actors(ks,b2.id);p.forEach(function(z){x+=z.cap;});q.forEach(function(z){y+=z.cap;});return (x/Math.max(1,p.length))-(y/Math.max(1,q.length))||(a.id<b2.id?-1:1);})[0];
  act=actors(ks,low.id);c=act.length;if(c&&c<=b){act.forEach(function(z){z.cap+=0.2;});sp=c;txt="paid a training grant to "+low.name;}}
 else if(m==="security"){low=ks.houses.filter(function(h){return !h.mesh;})[0];if(low&&t.meshCost<=b){low.mesh=true;sp=t.meshCost;txt="paid for a Space-Kinetic Mesh for "+low.name;}}
 if(sp>0){G.treasury-=sp;say(G,ks,"The King "+txt+" ("+r2(sp)+" from the City Treasury)");}return sp;}
function charter(ks,G,PR){var a,g,cat,ty,res;if(!G.king||G.charterTerm===G.start||!PR||typeof PR.propose!=="function"||!PR.CATALOG||!PR.NAMES)return false;
 a=ks.agents.filter(function(x){return x.kind==="sim"&&x.alive&&x.house===G.king;})[0];if(!a)return false;
 g=SITE[G.mandate];cat=PR.CATALOG[hs(ks.seed+":ch:"+G.start)%PR.CATALOG.length];ty=G.mandate==="growth"?"annex":"build";
 res=PR.propose(ks,{agent:a.id,target:{kind:"game",id:g},change:{type:ty,summary:ty.charAt(0).toUpperCase()+ty.slice(1)+" the "+PR.NAMES[g]+" using "+cat.ref+"."},source:cat});
 if(res&&res.ok){G.charterTerm=G.start;say(G,ks,"The King chartered a "+ty+" of the "+PR.NAMES[g]+" (awaiting the steward)");return true;}return false;}
function pacts(ks,G){var s=ks.season||0,busy={};Object.keys(G.allies).forEach(function(k){if(G.allies[k]<s)delete G.allies[k];else k.split("|").forEach(function(x){busy[x]=1;});});
 ks.houses.forEach(function(h){var best=null;if(busy[h.id]||h.trust<20||roll(ks,"al"+h.id)>=0.35)return;
  ks.houses.forEach(function(o){if(o.id===h.id||busy[o.id]||o.trust<20||isRival(ks,h.id,o.id))return;if(!best||o.K>best.K||(o.K===best.K&&o.id<best.id))best=o;});
  if(best){G.allies[pk(h.id,best.id)]=s+ALLY_LEN;busy[h.id]=1;busy[best.id]=1;h.trust=clamp(h.trust+1,0,100);best.trust=clamp(best.trust+1,0,100);h.links++;best.links++;
   say(G,ks,h.name+" and "+best.name+" sealed an alliance for "+ALLY_LEN+" seasons");}});}
function run(ks,opts){var G=store(ks),s,p,idx,due,reason,res,out={elected:null,index:null};opts=opts||{};
 if(!G||!ks.houses||!ks.houses.length||!(ks.season>G.lastSeason))return out;s=ks.season;G.lastSeason=s;
 if(!Object.keys(G.base).length)Object.keys(DIAL).forEach(function(k){var d=DIAL[k][0];if(typeof ks.tune[d]==="number")G.base[d]=ks.tune[d];});
 p=parts(ks,G);idx=indexOf(p);G.fall=G.lastIndex!==null&&idx<G.lastIndex?G.fall+1:0;G.lastIndex=idx;G.prev=snap(ks);
 G.hist.unshift({season:s,index:idx,parts:p});if(G.hist.length>40)G.hist.pop();out.index=idx;
 activate(ks,G);levy(ks,G);
 due=!G.king||s>=G.end||G.fall>=FALL_LIMIT;reason=!G.king?"first election":s>=G.end?"term ended":"no confidence: the index fell "+G.fall+" seasons running";
 if(due){revert(ks,G);res=elect(ks,G,p);if(res){say(G,ks,"Election ("+reason+")");crown(ks,G,res);out.elected=res.winner.id;}}
 if(G.king){decree(ks,G);fund(ks,G);charter(ks,G,opts.PR);ks.king={house:G.king,since:G.start};}
 pacts(ks,G);return out;}
function veto(ks,id){var G=store(ks),d=G&&G.decrees.filter(function(x){return x.id===id;})[0];if(!d||d.status!=="pending")return {ok:false,reason:"only a pending decree can be vetoed"};d.status="vetoed";say(G,ks,"The steward vetoed "+id);return {ok:true};}
function summary(ks){var G=store(ks),n=function(id){var h=id?hh(ks,id):null;return h?h.name:"none";},m={};if(!G)return null;
 MIN.forEach(function(k){if(G.ministers[k])m[k]=n(G.ministers[k]);});
 return {king:n(G.king),mandate:G.mandate,termEnds:G.end,index:G.lastIndex,parts:G.hist[0]?G.hist[0].parts:null,treasury:r2(G.treasury),ministers:m,
  pending:G.decrees.filter(function(d){return d.status==="pending";}).map(function(d){return {id:d.id,text:d.dial+" x"+d.factor};}),
  active:G.decrees.filter(function(d){return d.status==="active";}).map(function(d){return d.dial;}),
  allies:Object.keys(G.allies).map(function(k){return k.split("|").map(n).join(" + ");}),log:G.log.slice(0,6)};}
function para(doc,t,css){var p=doc.createElement("p");p.style.cssText=css||"margin:2px 0;font-size:12px";p.textContent=t;return p;}
function renderBox(doc,box,sum,onVeto){var i,b;while(box.firstChild)box.removeChild(box.firstChild);
 if(!sum||sum.king==="none"){box.appendChild(para(doc,"No election yet. The first one runs when the first season ends."));return;}
 box.appendChild(para(doc,"King: "+sum.king+" (mandate "+sum.mandate+", term ends season "+sum.termEnds+"). Prosperity index "+sum.index+" of 100. City Treasury "+sum.treasury+"."));
 if(sum.parts)box.appendChild(para(doc,"Index parts: "+Object.keys(sum.parts).map(function(k){return k+" "+Math.round(sum.parts[k]*100);}).join(", ")+"."));
 box.appendChild(para(doc,"Ministers: "+(Object.keys(sum.ministers).length?Object.keys(sum.ministers).map(function(k){return k+" "+sum.ministers[k];}).join("; "):"none")+". Alliances: "+(sum.allies.length?sum.allies.join("; "):"none")+"."));
 for(i=0;i<sum.pending.length;i++){b=doc.createElement("button");b.type="button";b.textContent="Veto "+sum.pending[i].id+" ("+sum.pending[i].text+")";b.style.cssText="margin:2px 4px 2px 0;font-size:11px";
  (function(id){b.addEventListener("click",function(){if(onVeto)onVeto(id);});})(sum.pending[i].id);box.appendChild(b);}
 for(i=0;i<sum.log.length;i++)box.appendChild(para(doc,"season "+sum.log[i].season+": "+sum.log[i].text,"font-size:11px;color:#5b3fa0"));}
function enabled(s){s=String(s||"");return /[?&]game=on\b/.test(s)&&/[?&]agents=on\b/.test(s)&&/[?&]gov=on\b/.test(s);}
function boot(root){var search=(root.location&&root.location.search)||"",doc=root.document,sec=null,box=null,last="",warned=false;
 if(!enabled(search)){root.__gov={active:function(){return false;},reason:"needs ?game=on&agents=on&gov=on"};return root.__gov;}
 function warn(m){if(warned)return;warned=true;try{console.warn("government: "+m);}catch(e){}}
 function ks(){return root.__game&&typeof root.__game.state==="function"?root.__game.state():null;}
 RV=root.WorldGameRivalry||null;
 root.__gov={active:function(){return true;},run:function(){var k=ks();return k?run(k,{PR:root.WorldGameProposals}):null;},summary:function(){var k=ks();return k?summary(k):null;},
  veto:function(id){var k=ks();return k?veto(k,id):{ok:false,reason:"no game"};}};
 if(typeof root.setInterval==="function")root.setInterval(function(){var k,r,sum,sig,anchor,host,h;if(doc&&doc.hidden)return;k=ks();if(!k)return;
  try{r=run(k,{PR:root.WorldGameProposals});}catch(e){warn(e&&e.message?e.message:String(e));return;}
  if(r&&r.elected){var S=root.LotsSim&&root.LotsSim.state&&root.LotsSim.state();
   if(root.LotsKernelBridgeInstance&&S&&S.crown){S.crown.house=Number(String(k.king.house).slice(1));S.crown.since=S.season;}}
  if(r&&r.index!==null&&root.__game&&typeof root.__game.render==="function"){try{root.__game.render();}catch(e){warn(e&&e.message?e.message:String(e));}}
  if(!doc||typeof doc.createElement!=="function")return;
  if(!sec){anchor=doc.getElementById&&(doc.getElementById("game-agents")||doc.getElementById("game-proposals")||doc.getElementById("game-panel"));host=anchor&&anchor.parentNode;if(!host)return;
   sec=doc.createElement("section");sec.id="game-government";sec.setAttribute("aria-label","Government, simulation");sec.style.cssText="margin-top:12px;padding:12px;border:1px solid #5b3fa0;border-radius:8px;background:#faf8ff;color:#241f18";
   h=doc.createElement("h2");h.style.cssText="margin:0 0 4px;font-size:16px";h.textContent="Government";sec.appendChild(h);
   sec.appendChild(para(doc,"Every 4 seasons the Council elects a King. The King sets a mandate, decrees one policy dial (the steward can veto it before it takes effect), spends the City Treasury and charters one expansion per term. Simulation only.","margin:0 0 6px;font-size:13px"));
   box=doc.createElement("div");sec.appendChild(box);host.insertBefore(sec,anchor.nextSibling);}
  sum=summary(k);sig=JSON.stringify(sum);if(sig!==last){last=sig;renderBox(doc,box,sum,function(id){root.__gov.veto(id);last="";});}},POLL);
 return root.__gov;}
return {TERM:TERM,MAX_RUN:MAX_RUN,MIN_TRUST:MIN_TRUST,LEVY:LEVY,SPEND:SPEND,BAND:BAND,store:store,levy:levy,fund:fund,parts:parts,indexOf:indexOf,gini:gini,eligible:eligible,elect:elect,run:run,veto:veto,summary:summary,renderBox:renderBox,enabled:enabled,boot:boot};
});
