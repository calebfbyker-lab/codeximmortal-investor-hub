/* city-motion-steps.js: loads between city-agents.js and city-upgrade.js. It wraps fetch("city.js") like the other layers.
   1) Under reduced motion the agent layer is advanced by a one-second timer, so it does not depend on frames being drawn,
      and the scene is marked dirty so the new positions are drawn.
   2) Every agent line is also written to a visible "Agent conversation" log.
   The log shows replays of documented registry chains, not observed activity. No network, eval or innerHTML. If an anchor
   is missing it logs a warning and leaves city.js unchanged. */
(function(){
"use strict";
var of=window.fetch;if(!of)return;
var MAX=60,seq=0,listEl=null,pending=[];
function rep(src,o,n){var i=src.indexOf(o);if(i<0||src.indexOf(o,i+1)>=0)throw new Error("anchor mismatch: "+o.slice(0,40));return src.split(o).join(n);}
function ap(src){
 src=rep(src,"function crxSay(t){","function crxSay(t){try{if(window.__cityLog)window.__cityLog(t);}catch(e){}");
 src=rep(src,"window.__crx={count:","(function(){if(window.__cxTimer)return;window.__cxTimer=setInterval(function(){try{if(reduced){crxLogic(1);dirty=true;}}catch(e){}},1000);})();window.__crx={count:");
 return src;}
function add(t){
 seq++;var li=document.createElement("li");li.textContent="#"+seq+"  "+String(t);
 if(!listEl){pending.push(li);if(pending.length>MAX)pending.shift();return;}
 listEl.insertBefore(li,listEl.firstChild);while(listEl.children.length>MAX)listEl.removeChild(listEl.lastChild);}
window.__cityLog=add;
function build(){
 var grid=document.getElementById("panel"),host=grid&&grid.parentNode;if(!host||!host.parentNode||document.getElementById("cx-convo"))return;
 var st=document.createElement("style");
 st.textContent="#cx-convo{margin:16px 0;padding:12px;background:#10172a;border:1px solid #2a3552;border-radius:10px}#cx-convo h2{margin:0 0 4px;font-size:18px}#cx-convo p{margin:4px 0;color:#a3aec6;font-size:13px}#cx-convo ol{list-style:none;margin:8px 0 0;padding:0;max-height:240px;overflow:auto;font-size:14px}#cx-convo li{padding:4px 0;border-bottom:1px solid #1d2742}";
 document.head.appendChild(st);
 var box=document.createElement("section");box.id="cx-convo";box.setAttribute("aria-label","Agent conversation log");
 var h=document.createElement("h2");h.textContent="Agent conversation (replay, illustration)";box.appendChild(h);
 var p=document.createElement("p");p.textContent="These lines replay handoff orders written in the Codex Resource X registry tables, and builds in the Workshop Yard are concept illustrations. They are not observed activity, running agents or real products. Recorded agent work appears only in the Build ledger below, and none is recorded yet.";box.appendChild(p);
 listEl=document.createElement("ol");listEl.setAttribute("aria-label","Replay lines, newest first");box.appendChild(listEl);
 host.parentNode.insertBefore(box,host);
 pending.reverse().forEach(function(li){listEl.insertBefore(li,listEl.firstChild);});pending=[];
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",build);else build();
window.fetch=function(u,o){
 if(u==="city.js"){return of.call(this,u,o).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var out;
  try{out=ap(t);new Function(out);}catch(e){console.warn("motion steps skipped: "+e.message);out=t;}
  return new Response(out,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
 return of.apply(this,arguments);};
})();
