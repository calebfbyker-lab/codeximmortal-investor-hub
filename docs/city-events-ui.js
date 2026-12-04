/* city-events-ui.js: draws recorded builds from docs/city-events.json inside the city and adds "Show in city" buttons to the Build ledger box.
   It is read-only. It uses city-ledger.js (window.__cityLedger) to re-check the hash chain and the evidence rules, and it draws only events that
   pass every check and have result "completed" (so each one has a github.com PR link, a head commit and a file list). Invalid, failed, canceled
   and rejected events are never drawn; they stay in the ledger box. Nothing is drawn for a build that is not in the ledger.
   Drawing rides on city-talk.js (it wraps window.__talk.frame). If that is missing, ?talk=off for example, the buttons still list the builds but nothing is drawn.
   Look: a "Build Row" south of the Workshop Yard. A construction event is a scaffold, built is a solid block, tested adds an amber beacon
   (self-run) and verified adds a green beacon (independent re-run by a named verifier). Add ?events=off to the address to switch it off.
   Signatures are not verified here (presence only), as in city-ledger.js. */
(function(){
"use strict";
if(!window.fetch||!window.__cityLedger||/[?&]events=off\b/.test(location.search))return;
var L=window.__cityLedger,stage=document.getElementById("stage");
if(!stage)return;
var lots=[],ctx=null,layer=null,signChip=null,chips=[],ready=false,failed="";
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e;}
function spot(i){return [-21+7*(i%7),114+9*Math.floor(i/7)];}
function labelFor(ev){var ex=ev.evidence||{},s=ev.city_state;if(s==="tested")s=ex.test_kind==="self_run"?"tested (self-run)":"tested";return ev.task_id+" "+s;}
function load(){
 fetch("city-events.json",{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}).then(L.checkLedger).then(function(res){
  if(res.fatal){failed=res.fatal;return;}
  var good=res.rows.filter(function(r){return !r.problems.length&&r.ev.result==="completed";});
  lots=good.map(function(r,i){var p=spot(i);return {ev:r.ev,x:p[0],z:p[1],top:5,w:5,d3:5,kind:"asset",id:r.ev.task_id,name:r.ev.task_id+" "+r.ev.city_state};});
  ready=true;buttons();
 }).catch(function(e){failed=String(e&&e.message||e);});}
function buttons(tries){tries=tries||0;var box=document.getElementById("city-ledger");
 if(!box){if(tries<30)setTimeout(function(){buttons(tries+1);},300);return;}
 if(!lots.length||document.getElementById("city-ledger-show"))return;
 var w=el("div");w.id="city-ledger-show";w.appendChild(el("p","meta","Show a recorded build in the city:"));
 lots.forEach(function(l){var b=el("button",null,labelFor(l.ev));b.type="button";b.style.cssText="margin:2px 6px 2px 0;background:var(--surface);color:var(--text);border:1px solid var(--border-strong);border-radius:var(--radius-l);padding:3px 10px;font-size:var(--fs-s)";
  b.addEventListener("click",function(){if(ctx&&ctx.fly)ctx.fly(l);});w.appendChild(b);});
 box.appendChild(w);}
function chip(i){var c=chips[i];if(c)return c;c=chips[i]=el("div","cx-mk");c.style.cssText="position:absolute;left:0;top:0;white-space:nowrap;background:rgba(36,64,122,.92);color:#fff;border:1px solid #7fa2ff;border-radius:9px;padding:1px 7px;font:11px system-ui,sans-serif;pointer-events:none;will-change:transform";layer.appendChild(c);return c;}
function put(c,text,p,W){if(!p){c.style.display="none";return;}c.textContent=text;c.style.display="block";c.style.transform="translate("+Math.max(80,Math.min(W-80,p[0])).toFixed(1)+"px,"+p[1].toFixed(1)+"px) translate(-50%,-100%)";}
function draw(c){ctx=c;if(!ready&&!failed)return;
 if(!layer){layer=el("div");layer.style.cssText="position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none;z-index:3";stage.appendChild(layer);}
 var W=layer.clientWidth||600,D=c.D;
 c.box(D,0,0,108,.3,3.2,.3,[.3,.3,.34],[1,0,0,0]);c.box(D,0,3.2,108,2.6,.7,.2,[1,.85,.5],[2,0,0,0]);
 if(!signChip){signChip=el("div");signChip.style.cssText="position:absolute;left:0;top:0;white-space:nowrap;background:rgba(90,74,20,.94);color:#fff;border:1px solid #e0b84a;border-radius:9px;padding:1px 7px;font:11px system-ui,sans-serif;pointer-events:none;will-change:transform";layer.appendChild(signChip);}
 put(signChip,failed?"Build Row: ledger unreadable":(lots.length?"Build Row: "+lots.length+" recorded build"+(lots.length===1?"":"s")+" (ledger)":"Build Row: no builds recorded yet"),c.proj(0,6.6,108),W);
 lots.forEach(function(l,i){var s=l.ev.city_state,x=l.x,z=l.z,ex=l.ev.evidence||{};
  c.box(D,x,0,z,5.6,.14,5.6,[.82,.78,.62],[1,0,0,0]);
  if(s==="construction"){[[-2.2,-2.2],[2.2,-2.2],[2.2,2.2],[-2.2,2.2]].forEach(function(q){c.box(D,x+q[0],.14,z+q[1],.24,4,.24,[.55,.55,.6],[1,0,0,0]);});c.box(D,x,4.14,z,4.8,.16,4.8,[.55,.55,.6],[1,0,0,0]);}
  else{c.box(D,x,.14,z,4.6,4,4.6,[.6,.72,.85],[1,0,0,0]);c.box(D,x,4.14,z,5.2,.3,5.2,[.25,.28,.34],[1,0,0,0]);
   if(s==="tested"||s==="verified"){var col=s==="verified"?[.2,1,.55]:[1,.75,.2];c.box(D,x,4.5,z,.14,3,.14,col,[2,0,0,0]);c.box(D,x,7.5,z,.7,.7,.7,col,[2,0,0,0]);}}
  put(chip(i),labelFor(l.ev)+" \u00b7 "+l.ev.agent_id,c.proj(x,s==="construction"?5.4:8.6,z),W);});}
var tries=0,iv=setInterval(function(){var T=window.__talk;
 if(T&&T.frame&&!T.__ev){var f0=T.frame;T.frame=function(c){f0(c);try{draw(c);}catch(e){}};T.__ev=1;clearInterval(iv);}
 else if(++tries>60)clearInterval(iv);},500);
window.__cityEventsUI={lots:function(){return lots.length;},failed:function(){return failed;},draw:draw};
load();
})();
