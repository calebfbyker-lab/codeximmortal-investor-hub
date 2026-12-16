/* world/lots/ui/hud.js: the Lots game HUD (spec: design/GAME-UI-SPEC.md). Mounts over the city stage when the page has ?game=on and LotsCity exists.
   It replaces the old 40-button panel (which it hides) with: clock and speed, a SIMULATION badge, crown and score, a sim portrait rail, camera chips, a selected-sim card with need bars,
   a context bar of suggested actions, toasts, a Build drawer, and radial menus. Click an object in the city for its actions, click another sim for social actions, click your own sim for self actions.
   Layout comes from LotsUI.layout(); every control runs the LotsUI feedback state machine and shows it with data-fb. Colours, sizes and motion come from tokens.css variables only.
   Fullscreen: the stage fills the window while the HUD is mounted (F toggles, Esc leaves when nothing else is open; pass fullscreen:false to skip).
   Keys: B build drawer, Esc closes menus, 1 to 8 pick a radial slice (Space and 1 to 4 for speed still work when no menu is open).
   No network, eval or storage. */
(function(root,factory){var cjs=typeof module==="object"&&module.exports;var api=factory(cjs?require("./ui-core.js"):root.LotsUI,cjs?require("./icons.js"):root.LotsIcons);if(cjs)module.exports=api;else root.LotsHud=api;})(typeof self!=="undefined"?self:this,function(U,IC){
"use strict";
if(!U||!IC)return {mount:function(){return null;}};
var PANEL="position:absolute;pointer-events:auto;box-sizing:border-box;background:var(--c-surface-1);border:1px solid var(--c-line);border-radius:var(--r-md);box-shadow:var(--shadow-1);color:var(--c-text);padding:var(--sp-1) var(--sp-2);overflow:hidden;font-size:var(--t-body-size);line-height:var(--t-body-line)";
var BTN="display:inline-flex;align-items:center;justify-content:center;gap:var(--sp-1);box-sizing:border-box;min-width:0;min-height:22px;padding:0 var(--sp-2);background:var(--c-surface-2);color:var(--c-text);border:1px solid var(--c-line);border-radius:var(--r-sm);font-family:var(--font-ui);font-size:var(--t-label-size);font-weight:var(--t-label-weight);cursor:pointer";
var TILE="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:var(--sp-1);box-sizing:border-box;min-width:0;min-height:0;background:var(--c-surface-2);color:var(--c-text);border:1px solid var(--c-line);border-radius:var(--r-md);font-family:var(--font-ui);font-size:var(--t-caption-size);cursor:pointer;padding:var(--sp-1)";
var ACTS=["eat","sleep","nap","shower","toilet","tv","game","logic","paint","workout","read","relax","cafe","work"];
var NEED={eat:"hunger",sleep:"energy",nap:"energy",shower:"hygiene",toilet:"bladder",tv:"fun",game:"fun",logic:"fun",paint:"fun",workout:"fun",read:"fun",relax:"fun",cafe:"hunger"};
var BUY=["bed","fridge","tv","shower","toilet","computer","easel","treadmill","bookshelf","couch","plant"];
var SPEEDS=[["pause","Pause",0],[null,"1x",1],[null,"4x",4],[null,"12x",12],[null,"40x",40]];
var CAP="line-height:1;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
var SHORT={eat:"Eat",sleep:"Sleep",nap:"Nap",shower:"Shower",toilet:"Toilet",tv:"TV",game:"Game",logic:"Logic",paint:"Paint",workout:"Workout",read:"Read",relax:"Relax",cafe:"Cafe",work:"Work"};
/* LOTS-CITY-ACTIONS: the ten simulation-agent actions (world/game/actions.js) as HUD buttons. Shown only when the game panel and WorldGameActions are loaded (?game=on&agents=on). */
var CITY=[["campaign","Campaign","crown"],["rival","Rival","compliment"],["truce","Truce","hug"],["fight","Fight","workout"],["buildLab","Build lab","logic"],["buildMesh","Build mesh","follow"],["sell","Sell","cash"],["buy","Buy","cash"],["barter","Barter","social"],["propose","Propose","build"]];
/* LOTS-VERB-BAR */
var VERBS=[["gather","Gather","cash"],["invest","Invest","cash"],["train","Train","logic"],["build","Build","build"],["renovate","Renovate","build"],["create","Create","logic"],["ally","Ally","social"],["trade","Trade","cash"],["compete","Compete","workout"],["report","Report","crown"]];
function mount(root,opts){
 opts=opts||{};var layer=root.LotsCity,doc=root.document,Sim=layer&&layer.sim;
 if(!layer||!Sim||!doc||typeof doc.getElementById!=="function")return null;
 var stage=opts.stage||doc.getElementById("stage");if(!stage)return null;
 var now=opts.now||function(){return Date.now();};
 var reduced=opts.reducedMotion!==undefined?!!opts.reducedMotion:!!(root.matchMedia&&root.matchMedia("(prefers-reduced-motion: reduce)").matches);
 var savedCss=null,savedOv=null,full=false,fbs=[],hudSel=layer.selected(),panel=null,toasts=[],lastLog=Sim.state().log[0]||null,pending=null,lastPtr={x:400,y:300},menu=null,suggestKey="",N={},speedBtn={},rail={},bars={},buyTile={},oldHud=layer.hud;
 function fireResize(){try{if(root.dispatchEvent&&typeof root.Event==="function")root.dispatchEvent(new root.Event("resize"));}catch(e){}}
 function enterFull(){if(full||!stage.style)return;savedCss=stage.style.cssText||"";stage.style.cssText=savedCss+";position:fixed;left:0;top:0;width:100vw;height:100vh;margin:0;z-index:100000";
  if(doc.body&&doc.body.style){savedOv=doc.body.style.overflow;doc.body.style.overflow="hidden";}full=true;fireResize();relayoutSoon();}
 function exitFull(){if(!full||!stage.style)return;stage.style.cssText=savedCss;if(doc.body&&doc.body.style)doc.body.style.overflow=savedOv||"";full=false;fireResize();relayoutSoon();}
 function relayoutSoon(){if(typeof relayout==="function"&&N.clock)relayout();}
 function W(){return opts.width||stage.clientWidth||1280;}function H(){return opts.height||stage.clientHeight||720;}
 function add(parent,tag,css,text){var e=doc.createElement(tag);if(css)e.style.cssText=css;if(text!==undefined)e.textContent=text;parent.appendChild(e);return e;}
 function clearKids(e){while(e.children&&e.children.length)e.removeChild(e.children[0]);}
 function sim(id){return Sim.simBy(id||hudSel);}
 function apply(rec){var v=rec.fb.view(now());if(rec.node.getAttribute("data-fb")!==v.state)rec.node.setAttribute("data-fb",v.state);rec.node.setAttribute("aria-busy",v.ariaBusy?"true":"false");
  if(v.ariaDisabled)rec.node.setAttribute("aria-disabled","true");else rec.node.removeAttribute("aria-disabled");if(rec.onView)rec.onView(v);}
 function bind(node,run,o){o=o||{};var rec={fb:U.createFeedback({now:now,reducedMotion:reduced,disabled:o.disabled}),node:node,onView:o.onView,reason:o.reason};fbs.push(rec);
  node.addEventListener("pointerenter",function(){rec.fb.send("pointerenter");apply(rec);});node.addEventListener("pointerleave",function(){rec.fb.send("pointerleave");apply(rec);});
  node.addEventListener("pointerdown",function(){if(rec.fb.state()!=="disabled")rec.fb.send("pointerdown");apply(rec);});
  node.addEventListener("click",function(){
   if(rec.fb.state()==="disabled"){var why=rec.reason?rec.reason():"Unavailable";rec.fb.send("pointerdown",{reason:why});apply(rec);toast(why,"bad");return;}
   if(rec.fb.state()!=="pressed")rec.fb.send("activate");rec.fb.send("release");var r=run()||{ok:true};rec.fb.send(r.ok===false?"reject":"resolve",{reason:r.reason});apply(rec);if(r.ok===false&&r.reason)toast(r.reason,"bad");});
  node.setAttribute("data-fb","idle");rec.setDisabled=function(d,reason){if(reason!==undefined)rec.reasonText=reason;rec.fb.send(d?"disable":"enable");apply(rec);};
  if(!rec.reason)rec.reason=function(){return rec.reasonText||"Unavailable";};apply(rec);return rec;}
 function button(parent,iconName,label,run,css,id,o){var b=add(parent,"button",css||BTN);b.setAttribute("type","button");if(id)b.setAttribute("data-id",id);b.setAttribute("aria-label",label);b.setAttribute("title",label);
  if(iconName)b.appendChild(IC.svg(doc,iconName,o&&o.iconSize||16));if(o&&o.text!==false&&label&&!(o&&o.iconOnly))add(b,"span","",label);return {node:b,rec:bind(b,run,o)};}
 function toast(text,kind){toasts.push({t:text,kind:kind||"info",until:now()+6000});if(toasts.length>3)toasts.shift();relayout();renderToasts();}
 function renderToasts(){var live=toasts.filter(function(x){return x.until>now();});clearKids(N.toasts);live.forEach(function(x){var r=add(N.toasts,"div","display:flex;gap:var(--sp-2);align-items:center;margin:2px 0;color:"+(x.kind==="bad"?"var(--c-bad)":x.kind==="good"?"var(--c-good)":"var(--c-text)"),x.t);r.setAttribute("data-id","toast");});}
 function simName(s){return Sim.nm(s);}
 function initials(s){return simName(s).split(" ").map(function(w){return w.charAt(0);}).join("").slice(0,2);}
 function moodColor(m){return m>62?"var(--c-good)":m>42?"var(--c-warn)":"var(--c-bad)";}
 function needColor(v){return v<25?"var(--c-bad)":v<50?"var(--c-warn)":"var(--c-good)";}
 var rootEl=doc.createElement("div");rootEl.className="lots-ui";rootEl.setAttribute("id","lots-hud");rootEl.style.cssText="position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;z-index:20;font-family:var(--font-ui)";
 N.clock=add(rootEl,"div",PANEL+";padding:var(--sp-1) var(--sp-2)");N.clockText=add(N.clock,"div","font-size:var(--t-title-size);line-height:22px;font-weight:var(--t-title-weight)");N.speeds=add(N.clock,"div","display:flex;gap:var(--sp-1)");
 SPEEDS.forEach(function(s){var b=button(N.speeds,s[0],s[1],function(){layer.setSpeed(s[2]);refresh();},BTN+";min-width:36px;padding:0 var(--sp-1)","speed:"+s[2],{iconOnly:!!s[0]});speedBtn[s[2]]=b.node;});
 N.badge=add(rootEl,"div",PANEL+";display:flex;align-items:center;justify-content:center;border-color:var(--c-sim);color:var(--c-sim);font-size:var(--t-label-size);font-weight:var(--t-label-weight);letter-spacing:var(--t-label-track);border-radius:var(--r-pill);padding:0","SIMULATION");
 N.score=add(rootEl,"div",PANEL);N.crownLine=add(N.score,"div","display:flex;gap:var(--sp-2);align-items:center");N.scoreLine=add(N.score,"div","display:flex;gap:var(--sp-2);align-items:center;color:var(--c-text-2)");
 N.score.setAttribute("title","Game score, not money. Everything here is a simulation.");
 N.rail=add(rootEl,"div",PANEL+";display:grid;grid-template-columns:repeat(2,36px);gap:var(--sp-1);padding:var(--sp-1)");
 Sim.state().sims.forEach(function(s){var b=add(N.rail,"button","position:relative;width:36px;height:36px;min-width:0;min-height:0;border-radius:var(--r-pill);border:2px solid "+Sim.CAST[s.h].c+";background:var(--c-surface-2);color:var(--c-text);font-family:var(--font-ui);font-size:var(--t-caption-size);font-weight:var(--t-label-weight);cursor:pointer;padding:0",initials(s));
  b.setAttribute("type","button");b.setAttribute("data-id","sim:"+s.id);b.setAttribute("aria-label",simName(s));b.setAttribute("title",simName(s));var dot=add(b,"span","position:absolute;right:-1px;bottom:-1px;width:10px;height:10px;border-radius:var(--r-pill);border:2px solid var(--c-surface-1);background:var(--c-good)");
  bind(b,function(){choose(s.id);});rail[s.id]={node:b,dot:dot};});
 N.camera=add(rootEl,"div",PANEL+";display:flex;gap:var(--sp-1);padding:var(--sp-1)");
 button(N.camera,"home","Quarter",function(){layer.flyToQuarter();},BTN,"cam:quarter",{iconOnly:true});var followB=button(N.camera,"follow","Follow",function(){layer.setFollow(!layer.getFollow());if(layer.getFollow())layer.flyToSim(hudSel);refresh();},BTN,"cam:follow",{iconOnly:true});
 N.simcard=add(rootEl,"div",PANEL);N.cardHead=add(N.simcard,"div","display:flex;justify-content:space-between;align-items:baseline");N.cardName=add(N.cardHead,"div","font-size:var(--t-title-size);line-height:22px;font-weight:var(--t-title-weight)");N.cardMood=add(N.cardHead,"div","font-size:var(--t-label-size);font-weight:var(--t-label-weight)");N.cardMood.setAttribute("title","Mood, 0 to 100. Higher is better.");
 N.cardRole=add(N.simcard,"div","font-size:var(--t-caption-size);color:var(--c-text-2)");N.needs=add(N.simcard,"div","margin-top:var(--sp-1)");
 Sim.NK.forEach(function(k){var row=add(N.needs,"div","display:flex;align-items:center;gap:var(--sp-2);height:18px");var ic=add(row,"span","display:inline-flex;color:var(--c-text-2)");ic.appendChild(IC.svg(doc,IC.forNeed(k),16));ic.setAttribute("title",Sim.NL[k]);add(row,"span","width:56px;flex:none;font-size:var(--t-caption-size);color:var(--c-text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis",Sim.NL[k]);
  var tr=add(row,"div","flex:1;height:6px;background:var(--c-surface-3);border-radius:var(--r-pill);overflow:hidden"),fill=add(tr,"div","height:100%;width:0%");var num=add(row,"span","width:24px;text-align:right;font-size:var(--t-caption-size);color:var(--c-text-2)");bars[k]={fill:fill,num:num,row:row};row.setAttribute("data-id","need:"+k);});
 N.cardAct=add(N.simcard,"div","font-size:var(--t-caption-size);color:var(--c-text-2);margin-top:var(--sp-1)");
 N.ctxbar=add(rootEl,"div",PANEL+";display:flex;gap:var(--sp-2);align-items:center");N.tiles=add(N.ctxbar,"div","display:flex;gap:var(--sp-2);flex:1");
 N.freewill=button(N.ctxbar,"freewill","Free will",function(){var s=sim();if(s)s.free=!s.free;refresh();},BTN+";width:36px;height:36px;padding:0","ctx:freewill",{iconOnly:true,iconSize:20});
 N.toasts=add(rootEl,"div",PANEL+";pointer-events:none");N.toasts.setAttribute("aria-live","polite");
 N.build=add(rootEl,"div",PANEL);add(N.build,"div","font-size:var(--t-title-size);line-height:22px;font-weight:var(--t-title-weight);margin-bottom:var(--sp-2)","Build for this home");N.buildGrid=add(N.build,"div","position:relative");
 button(N.build,"close","Close",function(){setPanel(null);},BTN+";position:absolute;right:8px;top:6px","build:close",{iconOnly:true});
 var G=U.grid(BUY.length,{});N.buildGrid.style.cssText="position:relative;width:"+G.w+"px;height:"+G.h+"px";
 BUY.forEach(function(t,i){var c=G.cells[i],b=add(N.buildGrid,"button",TILE+";position:absolute;left:"+c.x+"px;top:"+c.y+"px;width:"+c.w+"px;height:"+c.h+"px");b.setAttribute("type","button");b.setAttribute("data-id","buy:"+t);b.setAttribute("aria-label",Sim.OBJ[t].n);
  b.appendChild(IC.svg(doc,IC.forObj(t),24));add(b,"span","",Sim.OBJ[t].n);add(b,"span","color:var(--c-text-2)","$"+Sim.OBJ[t].cost);buyTile[t]=bind(b,function(){return buy(t);},{reason:function(){return "Not enough cash";}});buyTile[t].node=b;});
 N.sheet=null;
 function w2s(){return {w:W(),h:H()};}
 function setPanel(p){panel=p;relayout();refresh();}
 function relayout(){var live=toasts.filter(function(x){return x.until>now();}).length,L=U.layout(W(),H(),{selected:hudSel,toasts:live,panel:panel,diag:false});
  [["clock","clock"],["badge","badge"],["score","score"],["rail","rail"],["camera","camera"],["simcard","simcard"],["ctxbar","ctxbar"],["toasts","toasts"],["build","build"]].forEach(function(p){var n=N[p[1]],r=L.rects[p[0]];
   if(!r){n.style.display="none";return;}n.style.display=p[0]==="clock"||p[0]==="score"||p[0]==="ctxbar"||p[0]==="simcard"||p[0]==="build"||p[0]==="toasts"?"block":"flex";
   if(p[0]==="rail")n.style.display="grid";if(p[0]==="ctxbar"||p[0]==="camera"||p[0]==="badge")n.style.display="flex";
   n.style.left=Math.round(r.x)+"px";n.style.top=Math.round(r.y)+"px";n.style.width=Math.round(r.w)+"px";n.style.height=Math.round(r.h)+"px";});
  var rr=L.rects.rail,cr=L.rects.simcard;if(rr&&cr&&rr.y+rr.h>cr.y-8){N.rail.style.height=Math.max(48,Math.round(cr.y-8-rr.y))+"px";N.rail.style.overflowY="auto";}else N.rail.style.overflowY="hidden";
  var cm=L.rects.camera;if(cm){var cw=88;N.camera.style.left=Math.round(cm.x+cm.w-cw)+"px";N.camera.style.width=cw+"px";}
  N.needs.style.display=L.mode==="compact"?"none":"block";N.cardRole.style.display=L.mode==="compact"?"none":"block";N.cardAct.style.display=L.mode==="compact"?"none":"block";return L;}
 function choose(id){hudSel=id;layer.select(id);suggestKey="";closeMenu();relayout();refresh();return {ok:true};}
 function nearestObj(s,aid){var best=null,bd=1e9,why=null;Sim.state().objs.forEach(function(o){if(o.h!==null&&o.h!==s.h)return;if(Sim.OBJ[o.type].acts.indexOf(aid)<0)return;var r=Sim.reason(s,aid,o);if(r){why=why||r;return;}
   var d=Math.abs(o.x-s.px)+Math.abs(o.y-s.py);if(d<bd){bd=d;best=o;}});return {obj:best,why:why};}
 function doAct(aid){var s=sim();if(!s)return {ok:false,reason:"Nobody selected"};var f=nearestObj(s,aid);if(!f.obj)return {ok:false,reason:"Can't "+Sim.ACT[aid].l.toLowerCase()+": "+(f.why||"nothing available")};
  Sim.queueAct(s.id,{id:aid,obj:f.obj.id},true);refresh();return {ok:true};}
 function buy(type){var s=sim();if(!s)return {ok:false,reason:"Nobody selected"};var P=Sim.HPOS[s.h],d=Sim.OBJ[type],x,y;
  for(y=P[1];y<P[1]+6;y++)for(x=P[0];x<P[0]+7;x++)if(Sim.canPlace(s.id,type,x,y)){Sim.place(s.id,type,x,y);toast("Bought a "+d.n+" for "+d.cost,"good");refresh();return {ok:true};}
  return {ok:false,reason:Sim.state().houses[s.h].funds<d.cost?"Not enough cash for a "+d.n:"No free tile in the home"};}
 function suggestions(s){var list=[],t=Sim.state().min%1440,weekday=Sim.state().day%7<5;
  ACTS.forEach(function(aid){var f=nearestObj(s,aid),has=false;Sim.state().objs.forEach(function(o){if((o.h===null||o.h===s.h)&&Sim.OBJ[o.type].acts.indexOf(aid)>=0)has=true;});if(!has)return;
   var k=NEED[aid],sc=k?100-s.needs[k]:(aid==="work"&&weekday&&t>=480&&t<1020?70:30);list.push({id:aid,score:sc,reason:f.obj?null:(f.why||"Unavailable")});});
  list.sort(function(a,b){return b.score-a.score;});return list.slice(0,5);}
 /* LOTS-CITY-ACTIONS: a Lots sim acts as the simulation agent of its house (S0 and S1 are the first two agents of the first house, and so on). One city action per sim per season from this bar; the kernel's own rules, freezes and costs apply. With &errands=on the sim first walks to the place (LotsErrands.VENUE_FOR) and the action runs when it arrives. */
 function cityAgent(s,old){var G=root.__game,A=(!old&&root.__verbs&&typeof root.__verbs.active==="function"&&root.__verbs.active()&&root.WorldGameVerbs)||root.WorldGameActions,ks,hid,i,list=[],a;
  if(!s||!A||!G||typeof G.state!=="function"||typeof A.plan!=="function"||typeof A.resolve!=="function"||typeof A.store!=="function")return null;
  ks=G.state();if(!ks||!Array.isArray(ks.agents)||!Array.isArray(ks.houses)||!ks.houses[s.h])return null;
  hid=ks.houses[s.h].id;for(i=0;i<ks.agents.length;i++){a=ks.agents[i];if(a.kind==="sim"&&a.alive&&a.house===hid)list.push(a);}
  a=list[Number(String(s.id).slice(1))%2]||list[0];return a?{A:A,ks:ks,agent:a}:null;}
 function cityDo(c,id){var st=c.A.store(c.ks),season=c.ks.season||0,key=c.agent.id+":"+id,r=c.A.resolve(c.ks,c.agent,id);
  if(!r.ok)return {ok:false,reason:r.text||"Not possible now"};
  st.cool[key]=season+2;st.used[key]=(st.used[key]||0)+1;st.count[id]=(st.count[id]||0)+1;
  st.log.unshift({tick:c.ks.tick||0,season:season,agent:c.agent.id,action:id,text:r.text,manual:true});if(st.log.length>60)st.log.pop();
  toast(r.text,"good");if(root.__game&&typeof root.__game.render==="function"){try{root.__game.render();}catch(e){}}refresh();return {ok:true};}
 var cityOn=false;
 function cityGo(c,id,s){var E=root.LotsErrandsInstance,LE=root.LotsErrands,v,vn,vs,i,r;
  if(!E||typeof E.go!=="function"||typeof E.on!=="function"||!LE||!LE.VENUE_FOR)return cityDo(c,id);
  if(!cityOn){E.on("city",function(sim,then){var cc=cityAgent(sim,!!then&&CONFLICT_IDS.indexOf(then.id)>=0),res;
   if(!cc||!then)return {text:simName(sim)+" could not act: the game is not ready"};
   res=cityDo(cc,then.id);if(res.ok)return null;toast(res.reason,"bad");return {text:simName(sim)+" could not act: "+res.reason};});cityOn=true;}
  v=LE.VENUE_FOR[id];r=E.go(s.id,v,{kind:"city",id:id});if(!r.ok)return {ok:false,reason:r.reason};
  vn=v;vs=E.venues();for(i=0;i<vs.length;i++)if(vs[i].id===v)vn=vs[i].name;
  toast(simName(s)+" is heading to the "+vn+" (about "+r.minutes+" minutes)","info");return {ok:true};}
 function cityItems(s){var c=cityAgent(s),items=[],st,sc,season,done;if(!c)return items;
  st=c.A.store(c.ks);sc=c.A.plan(c.ks,c.agent);season=c.ks.season||0;
  done=st.log.some(function(e){return e.manual&&e.agent===c.agent.id&&e.season===season;});
  (c.A===root.WorldGameVerbs?VERBS:CITY).forEach(function(d){var id=d[0],why=null;
   if(s.errand)why="Away on an errand";else if(done)why="Already acted this season";else if((st.cool[c.agent.id+":"+id]||0)>season)why="Used recently";else if(!(sc[id]>0))why="Not possible now";
   items.push({id:"city:"+id,label:d[1],icon:d[2],score:sc[id]||0,reason:why,run:function(){return cityGo(c,id,s);}});});
  return items;}
 /* LOTS-CONFLICT-ITEMS */
var CONFLICT=[["campaign","Campaign","crown"],["rival","Rival","compliment"],["truce","Truce","hug"],["fight","Fight","workout"],["buildLab","Weapon Lab","logic"],["buildMesh","Watch Mesh","follow"]],CONFLICT_IDS=CONFLICT.map(function(d){return d[0];});
 function verbsOn(){return !!(root.__verbs&&typeof root.__verbs.active==="function"&&root.__verbs.active());}
 function conflictItems(s){var c,items=[],st,sc,season,done;if(!verbsOn())return items;c=cityAgent(s,true);if(!c)return items;
  st=c.A.store(c.ks);sc=c.A.plan(c.ks,c.agent);season=c.ks.season||0;
  done=st.log.some(function(e){return e.manual&&e.agent===c.agent.id&&e.season===season;});
  CONFLICT.forEach(function(d){var id=d[0],why=null;
   if(s.errand)why="Away on an errand";else if(done)why="Already acted this season";else if((st.cool[c.agent.id+":"+id]||0)>season)why="Used recently";else if(!(sc[id]>0))why="Not possible now";
   items.push({id:"city:"+id,label:d[1],icon:d[2],score:sc[id]||0,reason:why,run:function(){return cityGo(c,id,s);}});});
  return items;}
 function allCity(s){return cityItems(s).concat(conflictItems(s));}
 function topVerb(s){var it=allCity(s).filter(function(x){return !x.reason;});it.sort(function(a,b){return b.score-a.score;});return it[0]||null;}
 function renderSuggestions(s){var ca=!!cityAgent(s),tv=ca?topVerb(s):null,sg=suggestions(s).slice(0,ca?(tv?3:4):5),key=s.id+":"+sg.map(function(x){return x.id+(x.reason?"!":"");}).join(",")+(ca?":city":"")+(tv?":v:"+tv.id:"");if(key===suggestKey)return;suggestKey=key;
  for(var i=fbs.length-1;i>=0;i--)if(fbs[i].node.parentNode===N.tiles)fbs.splice(i,1);clearKids(N.tiles);
  sg.forEach(function(x){var b=add(N.tiles,"button",TILE+";width:48px;height:48px");b.setAttribute("type","button");b.setAttribute("data-id","act:"+x.id);b.setAttribute("aria-label",Sim.ACT[x.id].l);b.appendChild(IC.svg(doc,IC.forAct(x.id),20));add(b,"span",CAP,SHORT[x.id]||Sim.ACT[x.id].l);
   var rec=bind(b,function(){return doAct(x.id);},{disabled:!!x.reason,reason:function(){return x.reason||"Unavailable";}});b.setAttribute("title",Sim.ACT[x.id].l+(x.reason?" ("+x.reason+")":""));});
  if(tv){var vb=add(N.tiles,"button",TILE+";width:48px;height:48px");vb.setAttribute("type","button");vb.setAttribute("data-id","act:"+tv.id);vb.setAttribute("aria-label",tv.label);vb.setAttribute("title",tv.label+" (best city verb now)");vb.appendChild(IC.svg(doc,tv.icon,20));add(vb,"span",CAP,tv.label);bind(vb,function(){return tv.run();});}
  var more=add(N.tiles,"button",TILE+";width:48px;height:48px");more.setAttribute("type","button");more.setAttribute("data-id","act:more");more.setAttribute("aria-label","More actions");more.appendChild(IC.svg(doc,"more",20));add(more,"span",CAP,"More");
  bind(more,function(){openMenu("More actions",selfItems(s,true),lastPtr.x,lastPtr.y);return {ok:true};});
  if(ca){var cb=add(N.tiles,"button",TILE+";width:48px;height:48px");cb.setAttribute("type","button");cb.setAttribute("data-id","act:city");cb.setAttribute("aria-label","City actions");cb.setAttribute("title","City actions: campaign, rival, truce, fight, build, trade, propose");
   cb.appendChild(IC.svg(doc,"crown",20));add(cb,"span",CAP,"City");bind(cb,function(){openMenu("City actions",allCity(s),lastPtr.x,lastPtr.y);return {ok:true};});}}
 function selfItems(s,all){var items=[];(all?ACTS:["work","nap"]).forEach(function(aid){if(aid==="work"||all||aid==="nap"){var f=nearestObj(s,aid),has=Sim.state().objs.some(function(o){return (o.h===null||o.h===s.h)&&Sim.OBJ[o.type].acts.indexOf(aid)>=0;});
   if(has)items.push({id:aid,label:aid==="work"?"Go to work":Sim.ACT[aid].l,icon:IC.forAct(aid),reason:f.obj?null:(f.why||"Unavailable"),run:function(){return doAct(aid);}});}});
  items.push({id:"freewill",label:"Free will: "+(s.free?"on":"off"),icon:"freewill",reason:null,run:function(){s.free=!s.free;refresh();return {ok:true};}});return items;}
 function objectItems(s,o){var items=[];Sim.OBJ[o.type].acts.forEach(function(aid){if(!Sim.ACT[aid])return;var r=Sim.reason(s,aid,o);
  items.push({id:aid,label:aid==="work"?"Go to work":Sim.ACT[aid].l,icon:IC.forAct(aid),reason:r,run:function(){Sim.queueAct(s.id,{id:aid,obj:o.id},true);refresh();return {ok:true};}});});return items;}
 function socialItems(actor,target){return Object.keys(Sim.SOC).map(function(k){var busy=Sim.busy(target);return {id:k,label:Sim.SOC[k].l,icon:IC.forSoc(k),reason:busy?simName(target)+" is busy":null,
  run:function(){Sim.queueAct(actor.id,{id:"social",soc:k,target:target.id},true);refresh();return {ok:true};}};});}
 function closeMenu(){if(menu&&menu.node&&menu.node.parentNode)menu.node.parentNode.removeChild(menu.node);if(menu){for(var i=fbs.length-1;i>=0;i--)if(menu.recs.indexOf(fbs[i])>=0)fbs.splice(i,1);}menu=null;}
 function runItem(it){var rec=null;if(it.reason){if(menu)menu.center.textContent=it.reason;toast(it.reason,"bad");return false;}var r=it.run()||{ok:true};if(r.ok===false){toast(r.reason||"Not now","bad");return false;}closeMenu();return true;}
 function openMenu(title,items,cx,cy){closeMenu();if(!items.length){toast("Nothing to do here","info");return null;}var lay=U.radial(items.length,{cx:cx,cy:cy,vw:W(),vh:H()}),recs=[],node=add(rootEl,"div","position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:auto;z-index:30");
  node.setAttribute("data-id","menu");menu={node:node,items:items,lay:lay,recs:recs,title:title};
  node.addEventListener("click",function(e){if(e&&e.target===node)closeMenu();});
  var center=add(node,"div","position:absolute;pointer-events:none;text-align:center;color:var(--c-text);font-size:var(--t-label-size);font-weight:var(--t-label-weight);background:var(--c-surface-1);border:1px solid var(--c-line);border-radius:var(--r-pill);padding:var(--sp-1) var(--sp-2);white-space:nowrap",title);
  center.setAttribute("data-id","menu:center");menu.center=center;
  if(lay.mode==="radial"){var shown=items.slice(),extra=null;if(lay.overflowFrom>=0){extra=items.slice(lay.overflowFrom);shown=items.slice(0,lay.overflowFrom);shown.push({id:"more",label:"More",icon:"more",reason:null,run:function(){openMenu(title,extra,cx,cy);return {ok:true,keep:true};}});}
   menu.shown=shown;center.style.left=Math.round(lay.center.x-60)+"px";center.style.top=Math.round(lay.center.y-12)+"px";center.style.width="120px";
   shown.forEach(function(it,i){var p=lay.items[i],b=add(node,"button",TILE+";position:absolute;left:"+Math.round(p.x-22)+"px;top:"+Math.round(p.y-22)+"px;width:44px;height:44px;border-radius:var(--r-pill);padding:0"+(it.reason?";opacity:.55":""));
    b.setAttribute("type","button");b.setAttribute("data-id","slice:"+it.id);b.setAttribute("aria-label",it.label+(it.reason?" ("+it.reason+")":""));b.setAttribute("title",it.label);b.appendChild(IC.svg(doc,it.icon,24));
    b.addEventListener("pointerenter",function(){center.textContent=it.reason?it.label+": "+it.reason:it.label;});b.addEventListener("pointerleave",function(){center.textContent=title;});
    recs.push(bind(b,function(){if(it.reason){center.textContent=it.reason;return {ok:false,reason:it.reason};}var r=it.run()||{ok:true};if(r.ok!==false&&!r.keep)closeMenu();return r;},{disabled:!!it.reason,reason:function(){return it.reason||"Unavailable";}}));});}
  else{var g=U.grid(items.length,{}),px=Math.max(12,Math.round(W()/2-g.w/2)),py=Math.max(12,Math.round(H()/2-g.h/2));menu.shown=items;center.style.left=px+"px";center.style.top=(py-30)+"px";
   items.forEach(function(it,i){var c=g.cells[i],b=add(node,"button",TILE+";position:absolute;left:"+(px+c.x)+"px;top:"+(py+c.y)+"px;width:"+c.w+"px;height:"+c.h+"px"+(it.reason?";opacity:.55":""));b.setAttribute("type","button");b.setAttribute("data-id","slice:"+it.id);
    b.appendChild(IC.svg(doc,it.icon,24));add(b,"span","",it.label);recs.push(bind(b,function(){if(it.reason)return {ok:false,reason:it.reason};var r=it.run()||{ok:true};if(r.ok!==false&&!r.keep)closeMenu();return r;},{disabled:!!it.reason,reason:function(){return it.reason||"Unavailable";}}));});}
  return menu;}
 function openSocial(actor,target,x,y){var a=sim(actor),t=sim(target);if(!a||!t)return;openMenu(simName(a)+" and "+simName(t),socialItems(a,t),x,y);}
 function refresh(){var S=Sim.state(),s=sim(),t=now();
  N.clockText.textContent=Sim.fmtT(S.min);for(var sp in speedBtn){var on=layer.getSpeed()===Number(sp);speedBtn[sp].style.background=on?"var(--c-accent)":"var(--c-surface-2)";speedBtn[sp].setAttribute("aria-pressed",on?"true":"false");}
  clearKids(N.crownLine);add(N.crownLine,"span","display:inline-flex;color:var(--c-warn)").appendChild(IC.svg(doc,"crown",16));add(N.crownLine,"span","",S.crown.house===null?"No crown yet":S.houses[S.crown.house].n);
  N.scoreLine.textContent="Household cash (game score) "+(s?Math.round(S.houses[s.h].funds):0)+" \u00b7 week "+S.season;
  S.sims.forEach(function(x){var r=rail[x.id];r.dot.style.background=moodColor(x.mood);r.node.style.boxShadow=x.id===hudSel?"0 0 0 2px var(--c-accent-hi)":"none";});
  if(s){N.cardName.textContent=simName(s);N.cardMood.textContent="Mood "+Sim.moodWord(s.mood)+" "+Math.round(s.mood);N.cardMood.style.color=moodColor(s.mood);var cc=Sim.CAREER[s.career.type];N.cardRole.textContent=cc.n+" \u00b7 "+cc.t[s.career.level-1]+" \u00b7 "+Sim.CAST[s.h].n;
   Sim.NK.forEach(function(k){var v=Math.round(s.needs[k]);bars[k].fill.style.width=v+"%";bars[k].fill.style.background=needColor(v);bars[k].num.textContent=String(v);});
   N.cardAct.textContent="Now: "+(s.chat?(s.errand?"On a city errand":"Chatting"):s.act?(Sim.ACT[s.act.id]?Sim.ACT[s.act.id].l:s.act.id):"Idle")+(s.queue.length?" (+"+s.queue.length+" queued)":"");
   renderSuggestions(s);N.freewill.node.setAttribute("aria-pressed",s.free?"true":"false");N.freewill.node.style.borderColor=s.free?"var(--c-accent-hi)":"var(--c-line)";followB.node.setAttribute("aria-pressed",layer.getFollow()?"true":"false");
   BUY.forEach(function(ty){var poor=S.houses[s.h].funds<Sim.OBJ[ty].cost;buyTile[ty].setDisabled(poor,"Not enough cash");});}
  var log=S.log;for(var i=0,fresh=[];i<log.length&&log[i]!==lastLog;i++)if(log[i].toast)fresh.push(log[i]);lastLog=log[0]||lastLog;fresh.reverse().forEach(function(e){toast(e.t,"info");});
  var live=toasts.filter(function(x){return x.until>t;});if(live.length!==toasts.length){toasts=live;relayout();}renderToasts();}
 function tick(){var t=now();fbs.forEach(function(r){r.fb.tick(t);apply(r);});refresh();}
 function pickClick(c,pk){if(!c||typeof c.proj!=="function")return;var S=Sim.state(),i;
  for(i=0;i<S.sims.length;i++){var w=layer.toWorld(S.sims[i].px,S.sims[i].py),p=c.proj(w[0],.9,w[1]);if(p&&Math.hypot(p[0]-pk.x,p[1]-pk.y)<30)return;}
  var best=null,bd=26;S.objs.forEach(function(o){var w=layer.toWorld(o.x+.5,o.y+.5),p=c.proj(w[0],.6,w[1]);if(!p)return;var d=Math.hypot(p[0]-pk.x,p[1]-pk.y);if(d<bd){bd=d;best=o;}});
  var s=sim();if(best&&s){openMenu(Sim.OBJ[best.type].n,objectItems(s,best),pk.x,pk.y);}else closeMenu();}
 function frame(c){if(pending){var pk=pending;pending=null;pickClick(c,pk);}}
 var canvas=doc.getElementById("city"),down=null;
 if(canvas&&typeof canvas.addEventListener==="function"){canvas.addEventListener("pointerdown",function(e){down={x:e.clientX,y:e.clientY,t:now()};});
  canvas.addEventListener("pointerup",function(e){var r=typeof canvas.getBoundingClientRect==="function"?canvas.getBoundingClientRect():{left:0,top:0};lastPtr={x:e.clientX-r.left,y:e.clientY-r.top};
   if(down&&(e.clientX-down.x)*(e.clientX-down.x)+(e.clientY-down.y)*(e.clientY-down.y)<36&&now()-down.t<500)pending={x:lastPtr.x,y:lastPtr.y};down=null;});}
 doc.addEventListener("keydown",function(e){var tg=e&&e.target,tag=tg&&tg.tagName?String(tg.tagName).toUpperCase():"";if(tag==="INPUT"||tag==="SELECT"||tag==="TEXTAREA")return;var k=e.key;
  function eat(){if(e.preventDefault)e.preventDefault();if(e.stopImmediatePropagation)e.stopImmediatePropagation();}
  if(k==="Escape"){if(menu){closeMenu();eat();}else if(panel){setPanel(null);eat();}else if(full){exitFull();eat();}return;}
  if(menu){var i=U.keyIndex(k,menu.shown?menu.shown.length:0);if(i>=0){var it=menu.shown[i];eat();if(it.reason){menu.center.textContent=it.reason;toast(it.reason,"bad");}else{var r=it.run()||{ok:true};if(r.ok!==false&&!r.keep)closeMenu();}}return;}
  if(k==="b"||k==="B"){setPanel(panel==="build"?null:"build");eat();}else if(k==="f"||k==="F"){if(full)exitFull();else enterFull();eat();}},true);
 if(typeof root.addEventListener==="function")root.addEventListener("resize",function(){relayout();});
 layer.hud={panel:{style:{}},refresh:refresh,select:function(id){var prev=hudSel;if(prev&&prev!==id){layer.select(prev);openSocial(prev,id,lastPtr.x,lastPtr.y);}else if(prev===id){var s=sim(id);if(s)openMenu(simName(s),selfItems(s,false),lastPtr.x,lastPtr.y);}else choose(id);}};
 if(oldHud&&oldHud.panel&&oldHud.panel.style)oldHud.panel.style.display="none";
 stage.appendChild(rootEl);if(opts.fullscreen!==false)enterFull();relayout();refresh();
 var timer=typeof root.setInterval==="function"?root.setInterval(tick,200):null;
 var api=root.CityAPI;if(api&&typeof api.onFrame==="function")api.onFrame("lots-hud",function(c){frame(c);});
 return {root:rootEl,nodes:N,isFull:function(){return full;},enterFull:enterFull,exitFull:exitFull,refresh:refresh,relayout:relayout,tick:tick,frame:frame,openMenu:openMenu,closeMenu:closeMenu,menu:function(){return menu;},toast:toast,setPanel:setPanel,panel:function(){return panel;},selected:function(){return hudSel;},
  stop:function(){exitFull();if(timer&&root.clearInterval)root.clearInterval(timer);if(rootEl.parentNode)rootEl.parentNode.removeChild(rootEl);layer.hud=oldHud;}};}
return {mount:mount};
});
