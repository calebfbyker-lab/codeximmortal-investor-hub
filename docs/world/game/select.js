/* world/game/select.js: click-select for the game kernel's seven houses in the classic 3D city, with a read-only card for the selected house, one of its items or one of its agents,
   and, when the game exposes its steward action function, buttons to upgrade a house, order a variant of an item and export a proposal as plain text.
   Loaded only with ?game=on. It reads the game state from window.__game.state() and the house positions from window.__game3d.layout(). Steward actions go through window.__game.act,
   the same function the steward panel uses, so they are recorded for the opt-in save and replay exactly like the panel's own buttons. Nothing else changes the game.
   Click a house block in the 3D view (click, not drag): a violet ring marks it and a card shows its kingship score, Codex cash (a simulation score, not money), Weapon Lab level, mesh, trust, war record,
   leader, agent counts, arsenal, its items and its five most capable agents. Click an item or an agent to see it. Fly to moves the camera there. Clicking empty space clears the selection.
   Export proposal text builds plain text in a box for you to copy. Nothing is sent anywhere and nothing is written into canon; a human decides what to do with it.
   While the pointer is over the card its numbers hold still so buttons can be pressed; they update again when the pointer leaves.
   Registry figures are labeled illustrations, not running agents; everything else is simulation. Clicking the walking figures in the 3D city is not part of this file.
   No network, eval, storage or innerHTML. Pure helpers are exported for tests (node --test tools/world_game). */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.WorldGameSelect=api;api.boot(root);}})(typeof self!=='undefined'?self:this,function(){
'use strict';
var RADIUS=44,RING=[.7,.55,1],GLOW=[2,0,0,0],OWNED=['draft','tested','certified','recalled','broken'],ROWS=8,
 CARD_CSS='position:absolute;right:12px;top:96px;width:264px;max-height:calc(100% - 200px);overflow:auto;z-index:19;box-sizing:border-box;background:#faf8ff;border:1px solid #5b3fa0;border-radius:8px;padding:8px;font:12px system-ui,sans-serif;color:#241f18;box-shadow:0 1px 6px rgba(0,0,0,.25)';
function warn(m){try{console.warn('game select: '+m);}catch(e){}}
function enabled(search){return /[?&]game=on\b/.test(String(search||''));}
function houseOf(s,id){var i;for(i=0;i<s.houses.length;i++)if(s.houses[i].id===id)return s.houses[i];return null;}
function agentOf(s,id){var i;for(i=0;i<s.agents.length;i++)if(s.agents[i].id===id)return s.agents[i];return null;}
function itemOf(s,id){var i;for(i=0;i<s.items.length;i++)if(s.items[i].id===id)return s.items[i];return null;}
function r1(v){return Math.round(Number(v)*10)/10;}
function describeHouse(s,hid){
 var h=houseOf(s,hid),i,a,it,reg=0,sim=0,alive=0,dead=0,cert=0,owned=0,lead,top,items;
 if(!h)return null;
 for(i=0;i<s.agents.length;i++){a=s.agents[i];if(a.house!==hid)continue;if(a.kind==='sim')sim++;else reg++;if(a.alive)alive++;else dead++;}
 for(i=0;i<s.items.length;i++){it=s.items[i];if(it.house!==hid)continue;if(it.status==='certified'&&it.dur>0)cert++;if(OWNED.indexOf(it.status)>=0)owned++;}
 lead=h.leader?agentOf(s,h.leader):null;
 top=s.agents.filter(function(x){return x.house===hid&&x.alive&&x.role==='citizen';}).sort(function(x,y){return y.cap-x.cap||(x.id<y.id?-1:1);}).slice(0,5).map(function(x){return {id:x.id,name:x.name,cap:r1(x.cap),ev:x.ev};});
 items=s.items.filter(function(x){return x.house===hid&&OWNED.indexOf(x.status)>=0;}).sort(function(x,y){return y.depth-x.depth||(x.id<y.id?-1:1);}).slice(0,ROWS).map(function(x){return {id:x.id,name:x.name,cls:x.cls,depth:x.depth,status:x.status};});
 return {id:h.id,name:h.name,crown:!!(s.king&&s.king.house===hid),K:h.K,treasury:Math.round(h.treasury),lab:h.lab,mesh:!!h.mesh,fault:!!h.fault,trust:Math.round(h.trust),wins:h.wins,losses:h.losses,crowned:h.crowned,
  leader:lead?{id:lead.id,name:lead.name,ev:lead.ev}:null,registry:reg,sim:sim,alive:alive,dead:dead,certified:cert,arsenal:owned,cap:s.caps[hid]!==undefined?s.caps[hid]:s.tune.arsenalCap,top:top,items:items,
  labCost:h.lab<5?Math.round(s.tune.labUpCost*h.lab):null,meshCost:h.mesh?null:Math.round(s.tune.meshCost),ev:'simulation'};}
function describeItem(s,id){
 var it=itemOf(s,id),chain=[],cur,guard=0,pid,h;
 if(!it)return null;
 cur=it;
 while(cur&&guard++<8){chain.unshift({id:cur.id,name:cur.name,depth:cur.depth,status:cur.status});pid=cur.parent;cur=pid?itemOf(s,pid):null;if(pid&&!cur)chain.unshift({id:pid,name:'(retired)',depth:0,status:'retired'});}
 h=houseOf(s,it.house);
 return {id:it.id,name:it.name,cls:it.cls,house:it.house,houseName:h?h.name:it.house,status:it.status,depth:it.depth,depthCap:s.tune.itemDepthCap,children:it.children,variantCap:s.tune.variantsPerParent,tier:it.tier,dur:it.dur,designCost:s.tune.designCost,
  st:{strike:it.st.strike,shield:it.st.shield,speed:it.st.speed,upkeep:it.st.upkeep},test:it.test?{wins:it.test.wins,eps:it.test.eps,fit:it.test.fit}:null,chain:chain,
  kids:s.items.filter(function(x){return x.parent===id;}).map(function(x){return {id:x.id,name:x.name,status:x.status};}),ev:'simulation'};}
function describeAgent(s,id){
 var a=agentOf(s,id),h;
 if(!a)return null;
 h=houseOf(s,a.house);
 return {id:a.id,name:a.name,kind:a.kind,ev:a.ev,role:a.role,house:a.house,houseName:h?h.name:a.house,cap:r1(a.cap),cash:Math.round(a.cash),alive:!!a.alive,deaths:a.deaths||0,prot:a.prot||0,leader:!!(h&&h.leader===a.id)};}
function proposalText(s,h,it){
 var L=[];
 L.push('SIMULATION PROPOSAL (not canon, not a record of anything real)');
 L.push('Source: the game preview, seed '+s.seed+', tick '+s.tick+', season '+s.season+'.');
 L.push('Nothing in the game writes canon. This text is a suggestion for a human to read and decide on outside the game.');
 L.push('Codex cash is a simulation score. Registry figures are illustrations, not running agents.');
 L.push('');
 if(it){
  L.push('Subject: item '+it.id+' ('+it.name+', '+it.cls+') of '+it.houseName);
  L.push('Status: '+it.status+'; generation '+it.depth+' of '+it.depthCap+'; variants '+it.children+' of '+it.variantCap+'.');
  L.push('Stats: strike '+it.st.strike+', shield '+it.st.shield+', speed '+it.st.speed+', upkeep '+it.st.upkeep+'.');
  L.push('Test: '+(it.test?it.test.wins+'/'+it.test.eps+', fitness '+it.test.fit:'not tested yet')+'.');
  L.push('Lineage: '+it.chain.map(function(c){return c.id+' '+c.name;}).join(' > ')+'.');
 }else{
  L.push('Subject: house '+h.name+' ('+h.id+')');
  L.push('Kingship score '+h.K+', Codex cash '+h.treasury+', Weapon Lab level '+h.lab+', Space-Kinetic Mesh '+(h.mesh?'yes':'no')+', trust '+h.trust+'.');
  L.push('Agents: '+h.registry+' registry figures (illustrations) and '+h.sim+' simulation agents; '+h.alive+' alive.');
  L.push('Arsenal: '+h.certified+' certified, '+h.arsenal+' held, cap '+h.cap+'.');}
 L.push('');
 L.push('Reviewer decision (a human fills this in): approve / hold / reject');
 L.push('Reviewer notes:');
 return L.join('\n');}
function pick(cands,x,y,radius){
 var best=null,bd=radius===undefined?RADIUS:radius,i,j,p,d;
 for(i=0;i<cands.length;i++)for(j=0;j<cands[i].pts.length;j++){p=cands[i].pts[j];if(!p)continue;d=Math.hypot(p[0]-x,p[1]-y);if(d<bd){bd=d;best=cands[i].id;}}
 return best;}
function candidates(s,pos,proj,height){
 return s.houses.map(function(h,i){var P=pos[i],H=height(h);return {id:h.id,pts:[proj(P.x,.5,P.z),proj(P.x,.16+H/2,P.z),proj(P.x,.16+H,P.z)]};});}
function el(doc,tag,text,css){var e=doc.createElement(tag);if(text!==null&&text!==undefined)e.textContent=text;if(css)e.style.cssText=css;return e;}
function btn(doc,text,fn,title){var b=el(doc,'button',text,'font-size:12px;padding:2px 9px;margin:2px 4px 2px 0;cursor:pointer');b.type='button';if(title)b.title=title;b.addEventListener('click',function(){try{fn();}catch(e){warn('action failed: '+e.message);}});return b;}
function clear(n){while(n.firstChild)n.removeChild(n.firstChild);}
function row(doc,parent,label,value){var r=el(doc,'div',null,'display:flex;justify-content:space-between;gap:8px;margin:1px 0');r.appendChild(el(doc,'span',label,'color:#5c6a82'));r.appendChild(el(doc,'span',String(value),'text-align:right;font-weight:600'));parent.appendChild(r);return r;}
function badge(doc,text){return el(doc,'span',text,'background:#5b3fa0;color:#fff;border-radius:3px;padding:0 5px;margin-left:6px;font-size:11px;font-weight:400');}
function head(doc,card,text,tag){var t=el(doc,'div',text,'font-size:14px;font-weight:700');t.appendChild(badge(doc,tag));card.appendChild(t);}
function sub(doc,card,text){card.appendChild(el(doc,'div',text,'margin-top:6px;font-weight:700'));}
function note(doc,card,text){card.appendChild(el(doc,'p',text,'margin:6px 0;color:#5c6a82'));}
function renderCard(doc,card,view,hooks){
 var h=view.house,a=view.agent,it=view.item,i,ta;
 clear(card);
 if(a){
  head(doc,card,a.name,a.ev);
  card.appendChild(el(doc,'div',a.id+' \u00b7 '+a.houseName,'color:#5c6a82;margin-bottom:4px'));
  row(doc,card,'Role',a.role+(a.leader?' (leader, a game choice)':''));
  row(doc,card,'Capability',a.cap);
  row(doc,card,'Codex cash (simulation score)',a.cash);
  row(doc,card,'Status',a.alive?'alive'+(a.deaths?', restarted '+a.deaths+(a.deaths===1?' time':' times'):''):'down');
  if(a.prot>0)row(doc,card,'Protected for',a.prot+(a.prot===1?' season':' seasons'));
  note(doc,card,a.kind==='registry'?'A registry figure: an illustration of a documented role, not a running agent.':'A simulation agent.');
  card.appendChild(btn(doc,'Back to house',hooks.back));
 }else if(it){
  head(doc,card,it.name,'simulation');
  card.appendChild(el(doc,'div',it.id+' \u00b7 '+it.cls+' \u00b7 '+it.houseName,'color:#5c6a82;margin-bottom:4px'));
  row(doc,card,'Status',it.status);
  row(doc,card,'Generation',it.depth+' of '+it.depthCap);
  row(doc,card,'Variants',it.children+' of '+it.variantCap);
  row(doc,card,'Strike / shield / speed',it.st.strike+' / '+it.st.shield+' / '+it.st.speed);
  row(doc,card,'Upkeep',it.st.upkeep);
  row(doc,card,'Built at lab level',it.tier);
  row(doc,card,'Durability',it.dur+' of 10');
  row(doc,card,'Test record',it.test?it.test.wins+'/'+it.test.eps+', fitness '+it.test.fit:'not tested yet');
  sub(doc,card,'Lineage');
  for(i=0;i<it.chain.length;i++)card.appendChild(el(doc,'div',(i?'\u2192 ':'')+it.chain[i].id+' '+it.chain[i].name+' ('+it.chain[i].status+')','margin:1px 0'));
  if(it.kids.length){sub(doc,card,'Variants made from it');it.kids.forEach(function(k){card.appendChild(btn(doc,k.id+' '+k.name+' \u00b7 '+k.status,function(){hooks.item(k.id);}));});}
  if(view.canAct&&(it.status==='tested'||it.status==='certified'))card.appendChild(btn(doc,'Evolve: order a variant ('+it.designCost+' Codex cash)',function(){hooks.act({type:'evolveItem',id:it.id},'A variant of '+it.id+' was ordered');}));
  note(doc,card,'Certify or refuse items in the steward panel below the city. Only tested or certified items can be evolved.');
  card.appendChild(btn(doc,'Export proposal text',hooks.exportText));
  card.appendChild(btn(doc,'Back to house',hooks.back));
 }else{
  head(doc,card,(h.crown?'\u2605 ':'')+h.name,'simulation');
  row(doc,card,'Kingship score',h.K);
  row(doc,card,'Codex cash (simulation score)',h.treasury);
  row(doc,card,'Weapon Lab','level '+h.lab+(h.fault?', containment fault':''));
  row(doc,card,'Space-Kinetic Mesh',h.mesh?'yes':'no');
  row(doc,card,'Trust',h.trust);
  row(doc,card,'Wars won-lost',h.wins+'-'+h.losses);
  row(doc,card,'Crowns',h.crowned);
  row(doc,card,'Leader (game choice)',h.leader?h.leader.name+' ('+h.leader.id+', '+h.leader.ev+')':'none');
  row(doc,card,'Agents',h.registry+' registry, '+h.sim+' simulation');
  row(doc,card,'Alive / down',h.alive+' / '+h.dead);
  row(doc,card,'Arsenal',h.certified+' certified, '+h.arsenal+' of '+h.cap+' held');
  sub(doc,card,'Most capable agents');
  for(i=0;i<h.top.length;i++)(function(ag){card.appendChild(btn(doc,ag.name+' \u00b7 '+ag.cap,function(){hooks.agent(ag.id);},ag.id+', '+ag.ev));})(h.top[i]);
  if(h.items.length){sub(doc,card,'Items (deepest lineage first)');h.items.forEach(function(x){card.appendChild(btn(doc,x.name+' \u00b7 '+x.cls+' \u00b7 '+x.status,function(){hooks.item(x.id);},x.id));});}
  if(view.canAct){
   sub(doc,card,'Steward actions (simulation)');
   if(h.labCost!==null)card.appendChild(btn(doc,'Raise Weapon Lab to level '+(h.lab+1)+' ('+h.labCost+' Codex cash)',function(){hooks.act({type:'upgradeLab',house:h.id},'Weapon Lab raised to level '+(h.lab+1));}));
   if(h.meshCost!==null)card.appendChild(btn(doc,'Build Space-Kinetic Mesh ('+h.meshCost+' Codex cash)',function(){hooks.act({type:'buildMesh',house:h.id},'Space-Kinetic Mesh built');}));
   if(h.labCost===null&&h.meshCost===null)note(doc,card,'Nothing left to upgrade here.');}
  note(doc,card,'Selecting changes nothing in the game. Registry figures are illustrations, not running agents.');
  card.appendChild(btn(doc,'Fly to',hooks.fly,'Move the camera to '+h.name));
  card.appendChild(btn(doc,'Export proposal text',hooks.exportText));
 }
 if(view.msg)card.appendChild(el(doc,'p',view.msg,'margin:6px 0;font-weight:700;color:#5b3fa0'));
 if(view.exp){ta=el(doc,'textarea',null,'width:100%;height:130px;margin-top:4px;font:11px monospace;box-sizing:border-box');ta.value=view.exp;ta.readOnly=true;card.appendChild(ta);card.appendChild(btn(doc,'Select all',function(){ta.select();}));}
 card.appendChild(btn(doc,'Close',hooks.close));}
function create(root){
 var doc=root.document,stage=doc.getElementById&&doc.getElementById('stage'),canvas=doc.getElementById&&doc.getElementById('city'),sel=null,clickAt=null,card=null,lastSig='',frames=0,down=null,hover=false,msg='',exp='',hooks;
 function state(){var g=root.__game;return g&&typeof g.state==='function'?g.state():null;}
 function canAct(){var g=root.__game;return !!(g&&typeof g.act==='function');}
 function ensureCard(){
  if(card||!stage)return card;
  card=el(doc,'div',null,CARD_CSS);card.id='game-select-card';card.setAttribute('aria-label','Selected house, simulation');card.style.display='none';
  card.addEventListener('pointerenter',function(){hover=true;});card.addEventListener('pointerleave',function(){hover=false;});
  stage.appendChild(card);return card;}
 function refresh(force){
  var s=state(),c,view,sig;
  if(!sel||!s){if(card)card.style.display='none';return;}
  view={house:describeHouse(s,sel.house),agent:sel.agent?describeAgent(s,sel.agent):null,item:sel.item?describeItem(s,sel.item):null,msg:msg,exp:exp,canAct:canAct()};
  if(sel.item&&!view.item){sel.item=null;msg='That item has been retired.';view.msg=msg;}
  if(!view.house||(sel.agent&&!view.agent)){sel=null;if(card)card.style.display='none';return;}
  c=ensureCard();if(!c)return;
  if(!force&&hover&&c.style.display==='block')return;
  sig=JSON.stringify(view);
  if(!force&&sig===lastSig&&c.style.display==='block')return;
  lastSig=sig;c.style.display='block';renderCard(doc,c,view,hooks);}
 function select(next){sel=next?{house:next.house,agent:next.agent||null,item:next.item||null}:null;msg='';exp='';lastSig='';refresh(true);}
 hooks={
  fly:function(){var g3=root.__game3d;if(sel&&g3&&typeof g3.flyTo==='function')g3.flyTo(sel.house);},
  agent:function(id){if(sel)select({house:sel.house,agent:id});},
  item:function(id){if(sel)select({house:sel.house,item:id});},
  back:function(){if(sel)select({house:sel.house});},
  close:function(){select(null);},
  act:function(action,okText){
   var g=root.__game,r;
   if(!sel||!g||typeof g.act!=='function')return;
   try{r=g.act(action);}catch(e){r={ok:false,reason:e.message};}
   msg=r&&r.ok===false?'Not done: '+(r.reason||'refused'):'Done: '+okText;
   if(typeof g.render==='function'){try{g.render();}catch(e){}}
   lastSig='';refresh(true);},
  exportText:function(){
   var s=state(),h,it;
   if(!sel||!s)return;
   h=describeHouse(s,sel.house);it=sel.item?describeItem(s,sel.item):null;
   exp=proposalText(s,h,it);lastSig='';refresh(true);}};
 if(canvas&&typeof canvas.addEventListener==='function'){
  canvas.addEventListener('pointerdown',function(e){down={x:e.clientX,y:e.clientY,t:Date.now()};});
  canvas.addEventListener('pointerup',function(e){
   var r,dx,dy;if(!down)return;
   r=typeof canvas.getBoundingClientRect==='function'?canvas.getBoundingClientRect():{left:0,top:0};dx=e.clientX-down.x;dy=e.clientY-down.y;
   if(dx*dx+dy*dy<36&&Date.now()-down.t<500)clickAt={x:e.clientX-r.left,y:e.clientY-r.top};
   down=null;});}
 function frame(c){
  var s=state(),g3=root.__game3d,G3=root.WorldGame3D,pos,i,pk,id;
  frames++;
  if(!s||!Array.isArray(s.houses)||!g3||typeof g3.layout!=='function'||!G3||typeof G3.height!=='function')return;
  pos=g3.layout();if(!Array.isArray(pos)||pos.length!==s.houses.length)return;
  if(clickAt){pk=clickAt;clickAt=null;if(typeof c.proj==='function'){id=pick(candidates(s,pos,c.proj,G3.height),pk.x,pk.y);select(id?{house:id}:null);}}
  if(sel){
   for(i=0;i<s.houses.length;i++)if(s.houses[i].id===sel.house)break;
   if(i<s.houses.length&&typeof c.box==='function'&&c.D)c.box(c.D,pos[i].x,.1,pos[i].z,10,.06,10,RING,GLOW);
   if(frames%15===0)refresh(false);}}
 return {frame:frame,select:select,selection:function(){var o;if(!sel)return null;o={house:sel.house,agent:sel.agent};if(sel.item)o.item=sel.item;return o;},click:function(x,y){clickAt={x:x,y:y};},hooks:hooks};}
function boot(root){
 var search=(root.location&&root.location.search)||'',API=root.CityAPI,ctrl;
 if(!enabled(search)){root.__gameSelect={active:function(){return false;},reason:'needs ?game=on'};return null;}
 if(!API||typeof API.onFrame!=='function'||!root.document){warn('skipped (needs CityAPI)');root.__gameSelect={active:function(){return false;},reason:'missing CityAPI'};return null;}
 ctrl=create(root);API.onFrame('game-select',ctrl.frame);
 root.__gameSelect={active:function(){return true;},selection:ctrl.selection,select:ctrl.select,/*LOTS-V2-SELECT*/click:ctrl.click};
 return ctrl;}
return {RADIUS:RADIUS,enabled:enabled,describeHouse:describeHouse,describeItem:describeItem,describeAgent:describeAgent,proposalText:proposalText,pick:pick,candidates:candidates,renderCard:renderCard,create:create,boot:boot};
});
