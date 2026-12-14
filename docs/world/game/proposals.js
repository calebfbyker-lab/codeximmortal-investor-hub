/* world/game/proposals.js: renovation proposals. A living simulation agent can propose a change to a building, citing the ecosystem blueprint, module, repo or code it draws on; nothing happens until a human steward approves or refuses it.
   WHAT A PROPOSAL IS: {id, tick, agent, house, target:{kind:"game"|"canon", id, name, pos?}, change:{type:"renovate"|"build"|"annex", summary}, source:{kind:"blueprint"|"module"|"repo"|"code", ref}, status, decidedAt, decidedBy, ev:"simulation", canon}.
   RULES: only a living simulation agent (kind "sim") proposes; registry figures are illustrations and never do. A proposal must name a source. At most 12 are pending, and one agent has at most one pending proposal per building. A pending proposal expires after three seasons.
   Approving a proposal for a game building (Council hall, Marketplace, Workshop Yard, War memorial) adds one violet annex to it in the city, a simulation-only change. Approving a proposal for a canon building only records that the steward accepted the idea:
   this module never changes canon, files or the kernel; a human carries it out in the repository, through review. Refusing records the refusal and nothing else.
   WHERE IT LIVES: the list is kept on the kernel state as a hidden (non-enumerable) property, so it never enters the kernel's JSON, digest, rule check or saved game, and it does not change a single kernel number: the same seed and steward actions give the same game with or without proposals.
   The list is for this session only and is lost on Restart.
   IN THE CITY: pending proposals are drawn as a violet wire frame around the building (a ghost, nothing solid); approved game proposals are drawn as a small solid annex beside it. The panel section "Renovation proposals" lists them with Approve and Refuse buttons.
   boot(root) does nothing unless the address has ?game=on. It waits for window.__game (the steward panel), adds the panel section, registers one CityAPI frame hook, and once per kernel season asks one agent for a proposal (suggest). window.__proposals exposes the same functions.
   Everything is simulation; Codex cash is a game score, not money. No network, eval or storage. Loads as window.WorldGameProposals and with require() in Node. Tests: node --test tools/world_game/proposals.test.js */
(function(root,factory){var a=factory();if(typeof module==="object"&&module.exports)module.exports=a;else{root.WorldGameProposals=a;a.boot(root);}})(typeof self!=="undefined"?self:this,function(){
"use strict";
var MAX_PENDING=12,MAX_KEPT=60,MAX_EVENTS=40,SUMMARY=140,SEASONS_TO_EXPIRE=3,MAX_RENO=5,
 KINDS=["blueprint","module","repo","code"],TYPES=["renovate","build","annex"],GAME=["council","market","yard","war"],
 NAMES={council:"Council hall",market:"Marketplace",yard:"Workshop Yard",war:"War memorial"},
 CURRENCY=/[$\u20ac\u00a3\u00a5]/,
 CATALOG=[{kind:"module",ref:"CI-058 memory mesh"},{kind:"module",ref:"PQC architecture"},{kind:"module",ref:"Insider-threat detection"},{kind:"module",ref:"OSINT fusion"},{kind:"module",ref:"Model-poisoning defense"},{kind:"module",ref:"Cross-mesh federation"}],
 VIO=[.42,.3,.62],WIRE=[.8,.7,1];
function hs(str){var h=2166136261,i;for(i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function text(v,max){if(typeof v!=="string")return null;var t=v.replace(/\s+/g," ").trim();if(!t||t.length>max||CURRENCY.test(t))return null;return t;}
function store(ks){if(!ks||typeof ks!=="object")return null;
 if(!ks.__proposals)Object.defineProperty(ks,"__proposals",{value:{list:[],next:1,events:[],reno:{},lastSeason:0},enumerable:false,writable:true,configurable:true});
 return ks.__proposals;}
function agentOf(ks,id){var i,a;for(i=0;i<(ks.agents||[]).length;i++){a=ks.agents[i];if(a.id===id&&a.kind==="sim"&&a.alive)return a;}return null;}
function target(t){var id,name,pos=null;if(!t||typeof t!=="object")return null;
 if(t.kind==="game"){if(GAME.indexOf(t.id)<0)return null;return {kind:"game",id:t.id,name:NAMES[t.id],pos:null};}
 if(t.kind==="canon"){id=text(t.id,60);name=text(t.name,60);if(!id||!name||!/^[A-Za-z0-9_.\/ -]+$/.test(id)||id.indexOf("..")>=0||id.charAt(0)==="/")return null;
  if(t.pos!==undefined&&t.pos!==null){if(!Array.isArray(t.pos)||t.pos.length!==2||!isFinite(t.pos[0])||!isFinite(t.pos[1])||Math.abs(t.pos[0])>120||Math.abs(t.pos[1])>120)return null;pos=[Number(t.pos[0]),Number(t.pos[1])];}
  return {kind:"canon",id:id,name:name,pos:pos};}
 return null;}
function source(s){var ref;if(!s||typeof s!=="object"||KINDS.indexOf(s.kind)<0)return null;ref=text(s.ref,80);return ref?{kind:s.kind,ref:ref}:null;}
function pending(S){return S.list.filter(function(p){return p.status==="pending";});}
function note(S,ks,type,id,t){S.events.unshift({tick:ks.tick||0,type:type,id:id,text:t});if(S.events.length>MAX_EVENTS)S.events.pop();}
function propose(ks,spec){var S=store(ks),a,t,c,sm,src,pend,p;
 if(!S)return {ok:false,reason:"no game state"};spec=spec||{};
 a=agentOf(ks,spec.agent);if(!a)return {ok:false,reason:"only a living simulation agent can propose"};
 t=target(spec.target);if(!t)return {ok:false,reason:"bad target"};
 c=spec.change||{};if(TYPES.indexOf(c.type)<0)return {ok:false,reason:"bad change type"};
 sm=text(c.summary,SUMMARY);if(!sm)return {ok:false,reason:"bad summary"};
 src=source(spec.source);if(!src)return {ok:false,reason:"a proposal must cite a blueprint, module, repo or code source"};
 pend=pending(S);if(pend.length>=MAX_PENDING)return {ok:false,reason:"too many pending proposals"};
 if(pend.some(function(x){return x.agent===a.id&&x.target.id===t.id&&x.target.kind===t.kind;}))return {ok:false,reason:"this agent already has a pending proposal for that building"};
 p={id:"PR-"+(S.next++),tick:ks.tick||0,agent:a.id,house:a.house,target:t,change:{type:c.type,summary:sm},source:src,status:"pending",decidedAt:null,decidedBy:null,ev:"simulation",sim:true,canon:t.kind==="canon"};
 S.list.push(p);if(S.list.length>MAX_KEPT)S.list.splice(0,S.list.length-MAX_KEPT);
 note(S,ks,"proposed",p.id,a.name+" proposed a "+c.type+" of "+t.name+", citing "+src.ref);return {ok:true,proposal:p};}
function decide(ks,id,choice){var S=store(ks),p=null,i,applied=false,msg;
 if(!S)return {ok:false,reason:"no game state"};
 for(i=0;i<S.list.length;i++)if(S.list[i].id===id)p=S.list[i];
 if(!p||p.status!=="pending")return {ok:false,reason:"only a pending proposal can be decided"};
 if(choice!=="approve"&&choice!=="refuse")return {ok:false,reason:"choice must be approve or refuse"};
 p.decidedAt=ks.tick||0;p.decidedBy="steward";
 if(choice==="refuse"){p.status="refused";note(S,ks,"refused",p.id,"steward refused "+p.id);return {ok:true,applied:false,note:"refused; nothing changed"};}
 p.status="approved";
 if(p.target.kind==="game"){S.reno[p.target.id]=Math.min(MAX_RENO,(S.reno[p.target.id]||0)+1);applied=true;msg="approved; the "+p.target.name+" gets one more annex in the simulation";}
 else msg="approved and recorded; canon is not changed by the game, a human carries this out through review";
 note(S,ks,"approved",p.id,"steward approved "+p.id+" ("+p.target.name+")");return {ok:true,applied:applied,note:msg};}
function expire(ks){var S=store(ks),limit,n=0;if(!S)return 0;limit=SEASONS_TO_EXPIRE*((ks.tune&&ks.tune.seasonTicks)||100);
 S.list.forEach(function(p){if(p.status==="pending"&&(ks.tick||0)-p.tick>limit){p.status="expired";n++;note(S,ks,"expired",p.id,p.id+" expired without a decision");}});return n;}
function suggest(ks,o){var S=store(ks),sims,a,cat,tg,src,ty,k,made=[],max,pool,r;o=o||{};max=o.max>0?Math.min(3,o.max):1;
 if(!S)return made;
 sims=(ks.agents||[]).filter(function(x){return x.kind==="sim"&&x.alive;});if(!sims.length)return made;
 pool=GAME.map(function(g){return {kind:"game",id:g};}).concat(o.canon||[]);cat=o.catalog&&o.catalog.length?o.catalog:CATALOG;
 for(k=0;k<max;k++){r=hs(String(ks.seed)+":"+(ks.season||0)+":"+(ks.tick||0)+":"+k+":"+S.next);
  a=sims[r%sims.length];tg=pool[(r>>>3)%pool.length];src=cat[(r>>>6)%cat.length];ty=TYPES[(r>>>9)%TYPES.length];
  var nm=tg.kind==="game"?NAMES[tg.id]:tg.name,sm=text(ty.charAt(0).toUpperCase()+ty.slice(1)+" the "+nm+" using "+src.ref+".",SUMMARY);
  if(!sm)continue;r=propose(ks,{agent:a.id,target:tg,change:{type:ty,summary:sm},source:src});if(r.ok)made.push(r.proposal);}
 return made;}
function auto(ks,o){var S=store(ks);if(!S||!(ks.season>S.lastSeason))return [];S.lastSeason=ks.season;expire(ks);return suggest(ks,o);}
function wire(c,x0,x1,z0,z1,h,col){var P=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],i,a,b;if(typeof c.lineSeg!=="function")return;
 for(i=0;i<4;i++){a=P[i];b=P[(i+1)%4];c.lineSeg(c.DL,[a[0],.1,a[1]],[b[0],.1,b[1]],col);c.lineSeg(c.DL,[a[0],h,a[1]],[b[0],h,b[1]],col);c.lineSeg(c.DL,[a[0],.1,a[1]],[a[0],h,a[1]],col);}}
function spot(p,sites){var s;if(p.target.kind==="game"){s=sites&&sites[p.target.id];return s?{x:s.x,z:s.z,hw:s.hw,hd:s.hd}:null;}
 return p.target.pos?{x:p.target.pos[0],z:p.target.pos[1],hw:3,hd:3}:null;}
function draw(c,S,sites){var i,p,s,id,n,k;if(!c||!S||typeof c.box!=="function")return 0;var drawn=0;
 for(i=0;i<S.list.length;i++){p=S.list[i];if(p.status!=="pending")continue;s=spot(p,sites);if(!s)continue;
  wire(c,s.x-s.hw-.8,s.x+s.hw+.8,s.z-s.hd-.8,s.z+s.hd+.8,7+(p.change.type==="build"?3:0),WIRE);drawn++;}
 for(id in S.reno){if(!sites||!sites[id])continue;s=sites[id];n=S.reno[id];
  for(k=0;k<n;k++){c.box(c.D,s.x+s.hw+1.4,0,s.z-s.hd+.9+k*1.5,1.5,1.2+k*.5,1.2,VIO,[3,k,0,0]);drawn++;}}
 return drawn;}
function renderList(doc,box,ks,onChange){var S=store(ks),i,p,row,t;if(!S)return;
 while(box.firstChild)box.removeChild(box.firstChild);
 var pend=pending(S);
 t=doc.createElement("p");t.style.cssText="margin:2px 0;font-size:12px";t.textContent=pend.length?pend.length+" pending. Nothing changes until you choose.":"No pending proposals.";box.appendChild(t);
 pend.slice(0,6).forEach(function(q){row=doc.createElement("p");row.style.cssText="margin:3px 0;font-size:13px";
  row.textContent=q.id+": "+q.change.summary+" Proposed by "+q.agent+", source "+q.source.kind+" "+q.source.ref+(q.canon?". Canon building: approval only records the idea.":". ");
  ["approve","refuse"].forEach(function(ch){var b=doc.createElement("button");b.type="button";b.textContent=ch==="approve"?"Approve":"Refuse";b.style.cssText="font-size:12px;padding:2px 9px;margin:2px 4px 2px 0";
   b.addEventListener("click",function(){decide(ks,q.id,ch);onChange();});row.appendChild(b);});box.appendChild(row);});
 S.events.slice(0,4).forEach(function(e){var d=doc.createElement("div");d.style.cssText="font-size:11px;color:#5b3fa0";d.textContent="t"+e.tick+" "+e.text;box.appendChild(d);});}
function boot(root){var search=(root.location&&root.location.search)||"";if(!/[?&]game=on\b/.test(search))return null;
 var doc=root.document,api=root.CityAPI,box=null,sec=null,last="";
 function ks(){return root.__game&&typeof root.__game.state==="function"?root.__game.state():null;}
 root.__proposals={propose:function(s){var k=ks();return k?propose(k,s):{ok:false,reason:"game not ready"};},decide:function(id,ch){var k=ks();return k?decide(k,id,ch):{ok:false,reason:"game not ready"};},
  suggest:function(o){var k=ks();return k?suggest(k,o):[];},list:function(){var k=ks(),S=k&&store(k);return S?S.list.slice():[];},reno:function(){var k=ks(),S=k&&store(k);return S?Object.assign({},S.reno):{};}};
 if(api&&typeof api.onFrame==="function")api.onFrame("game-proposals",function(c){var k=ks();if(k)draw(c,store(k),root.WorldGame3D&&root.WorldGame3D.SITES);});
 if(doc&&typeof doc.createElement==="function"&&typeof root.setInterval==="function")root.setInterval(function(){var k=ks(),host,anchor,S,sig;if(!k||doc.hidden)return;
  auto(k);
  if(!sec){anchor=doc.getElementById&&doc.getElementById("game-panel");host=anchor&&anchor.parentNode;if(!host)return;
   sec=doc.createElement("section");sec.id="game-proposals";sec.setAttribute("aria-label","Renovation proposals, simulation");
   sec.style.cssText="margin-top:12px;padding:12px;border:1px solid #5b3fa0;border-radius:8px;background:#faf8ff;color:#241f18";
   var h=doc.createElement("h2");h.style.cssText="margin:0 0 4px;font-size:16px";h.textContent="Renovation proposals";var bd=doc.createElement("span");bd.textContent="simulation";bd.style.cssText="background:#5b3fa0;color:#fff;border-radius:3px;padding:0 5px;margin-left:6px;font-size:11px";h.appendChild(bd);sec.appendChild(h);
   var ex=doc.createElement("p");ex.style.cssText="margin:0 0 6px;font-size:13px";ex.textContent="Simulation agents propose changes to buildings and cite the ecosystem module they draw on. Pending ones show as violet wire frames in the city. Approving a game building adds a simulation annex; approving a canon building only records the idea, because the game never changes canon.";sec.appendChild(ex);
   var ask=doc.createElement("button");ask.type="button";ask.textContent="Ask an agent for a proposal";ask.style.cssText="font-size:12px;padding:2px 9px;margin:2px 4px 2px 0";
   ask.addEventListener("click",function(){var kk=ks();if(kk){suggest(kk,{max:1});last="";}});sec.appendChild(ask);
   box=doc.createElement("div");sec.appendChild(box);host.insertBefore(sec,anchor.nextSibling);}
  S=store(k);sig=S.list.map(function(p){return p.id+p.status;}).join(",")+"|"+S.events.length;
  if(sig!==last){last=sig;renderList(doc,box,k,function(){last="";});}},1000);
 return root.__proposals;}
return {CATALOG:CATALOG,GAME:GAME,NAMES:NAMES,MAX_PENDING:MAX_PENDING,store:store,propose:propose,decide:decide,expire:expire,suggest:suggest,auto:auto,draw:draw,boot:boot};
});
