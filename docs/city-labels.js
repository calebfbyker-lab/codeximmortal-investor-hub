/* city-labels.js: declutters the building and figure labels in the city view.
   Two rules. (1) When two labels would overlap, the lower-priority one is hidden until the overlap goes away (zoom in, orbit, or select it).
   (2) At most MAXV labels other than district names are shown at once, so a zoomed-out view shows the main ones and zooming in reveals more.
   Priority: district names, then the six landmarks listed in LM (docs/DESIGN.md), then towers, then building names, then walking figures; ties go to the earlier label in the page.
   The check runs about four times a second, not every frame, so it does not slow the city. Between checks it only
   re-hides the labels it hid. The list view below the city always names every building. Add ?labels=all to the address to turn
   this off. It changes no data and no evidence label, and it does not edit city.js. Load it after city.js.
   Not yet checked in a real browser: the cap of 8 is a starting value to tune from a screenshot. */
(function(){
"use strict";
if(/[?&]labels=all(&|$)/.test(location.search))return;
var FLAG="cxLabelHidden",PREV="cxLabelPrev",EVERY=250,MAXV=8,shown=0,hidden=0,last=-1e9,held=[];
var LM=["Investor hub docs","codeximmortalmaster","codeximmortalagent","codex-local-llm","codeximmortal-homelab-starter","codeximmortal.com"];
function landmark(el){var t=(el.textContent||"").trim(),i,n;for(i=0;i<LM.length;i++){n=LM[i];if(t.indexOf(n)===0&&(t.length===n.length||t.charAt(n.length)===" "))return true;}return false;}
function rank(el){var c=el.classList;return c.contains("dist")?0:landmark(el)?1:c.contains("tw")?2:c.contains("nd")?3:c.contains("ch")?4:5;}
function hit(a,b){return Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;}
function inside(r,s){return r.right>s.left&&r.left<s.right&&r.bottom>s.top&&r.top<s.bottom;}
function run(){
 var box=document.getElementById("labels"),stage=document.getElementById("stage");if(!box||!stage)return;
 var els=box.querySelectorAll(".lb"),i,e,list=[],sr=stage.getBoundingClientRect();
 for(i=0;i<els.length;i++){e=els[i];
  if(e.dataset[FLAG]==="1"){if(e.style.display==="none")e.style.display=e.dataset[PREV]||"";delete e.dataset[FLAG];delete e.dataset[PREV];}}
 for(i=0;i<els.length;i++){e=els[i];if(e.style.display==="none")continue;
  var r=e.getBoundingClientRect();if(!(r.width>0)||!inside(r,sr))continue;list.push({e:e,r:r,k:rank(e),i:i});}
 list.sort(function(a,b){return a.k-b.k||a.i-b.i;});
 var placed=[],j,ok,solid=0;shown=0;hidden=0;held=[];
 for(i=0;i<list.length;i++){ok=true;
  if(list[i].k>0&&solid>=MAXV)ok=false;
  if(ok)for(j=0;j<placed.length;j++)if(hit(list[i].r,placed[j])){ok=false;break;}
  if(ok){placed.push(list[i].r);shown++;if(list[i].k>0)solid++;}
  else{e=list[i].e;e.dataset[PREV]=e.style.display||"";e.dataset[FLAG]="1";e.style.display="none";held.push(e);hidden++;}}
}
function keep(){var i,e;for(i=0;i<held.length;i++){e=held[i];if(e.dataset[FLAG]==="1"&&e.style.display!=="none"){e.dataset[PREV]=e.style.display;e.style.display="none";}}}
function tick(now){if(now-last>=EVERY){last=now;run();}else keep();}
function loop(now){if(!document.hidden)tick(now||0);window.requestAnimationFrame(loop);}
function note(){var l=document.querySelector(".legend");if(!l||document.getElementById("cx-labels-note"))return;var s=document.createElement("span");s.id="cx-labels-note";
 s.textContent=" Only the main labels show at once, and any that would overlap are hidden until you zoom in or orbit; the list view below names every building. Add ?labels=all to the address to show them all.";l.appendChild(s);}
window.__labels={run:run,tick:tick,stats:function(){return {shown:shown,hidden:hidden};}};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){note();window.requestAnimationFrame(loop);});else{note();window.requestAnimationFrame(loop);}
})();
