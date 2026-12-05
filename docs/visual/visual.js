/* visual.js: moves the guided demo into the city stage, groups the toolbar, adds a Motion toggle, moves the district filters onto the stage
   on wide screens (901px and up; on narrower screens they stay in a row above it), and highlights the current section in the "On this page" rail and the site bar links.
   Motion starts Reduced if the system asks for reduced motion and Full otherwise. The button overrides that, and the choice
   is saved in this browser. city-motion-fix.js passes the setting on to the city, which animates only when it is Full.
   After the filters move it sends one resize event so city-stage.js recomputes the stage height from the stage's final top edge; it sends one more when the page has loaded.
   Hides no notice, label or legend. No network, eval or innerHTML. Fails quietly if elements are missing. */
(function(){
"use strict";
var KEY="cx-motion",mq=window.matchMedia?window.matchMedia("(prefers-reduced-motion: reduce)"):null;
var osReduce=!!(mq&&mq.matches),pref=osReduce?"reduced":"full",saved=false;
try{var s=localStorage.getItem(KEY);if(s==="full"||s==="reduced"){pref=s;saved=true;}}catch(e){}
function reduced(){return pref!=="full";}
function apply(btn){
 var r=reduced();
 document.documentElement.setAttribute("data-motion",r?"reduced":"full");
 window.__cityMotion={reduced:r};
 if(btn){btn.setAttribute("aria-pressed",String(r));btn.textContent=r?"Motion: Reduced":"Motion: Full";btn.disabled=false;
  btn.title=osReduce&&r?"Your system asks for reduced motion. Click to turn full motion on.":"Switch between reduced and full motion";}
 try{document.dispatchEvent(new CustomEvent("citymotion",{detail:{reduced:r}}));}catch(e){}
 var l=document.getElementById("live");if(l&&btn&&btn.__ann)l.textContent=r?"Reduced motion on.":"Full motion on.";
}
var tools,motion,done={demo:false};
function build(){
 var stage=document.getElementById("stage");if(!stage||tools)return;
 tools=document.createElement("div");tools.id="cx-tools";tools.setAttribute("role","group");tools.setAttribute("aria-label","View controls");
 stage.appendChild(tools);
 motion=document.createElement("button");motion.id="motion";motion.type="button";tools.appendChild(motion);
 motion.addEventListener("click",function(){pref=reduced()?"full":"reduced";saved=true;try{localStorage.setItem(KEY,pref);}catch(e){}motion.__ann=true;apply(motion);});
 apply(motion);
 if(mq&&mq.addEventListener)mq.addEventListener("change",function(e){osReduce=e.matches;if(!saved){pref=osReduce?"reduced":"full";}apply(motion);});
}
function gather(){
 var stage=document.getElementById("stage");if(!stage)return;build();if(!tools)return;
 ["lens","quality","home"].forEach(function(id){var b=document.getElementById(id);if(b&&b.parentNode!==tools)tools.insertBefore(b,motion);});
 var d=document.getElementById("citydemo");
 if(d&&!done.demo){
  if(d.parentNode!==stage)stage.appendChild(d);
  var h=d.querySelector("h2");
  var c=document.createElement("button");c.id="cx-collapse";c.type="button";c.setAttribute("aria-expanded","true");c.textContent="Collapse";
  c.addEventListener("click",function(){var x=d.classList.toggle("cx-collapsed");c.setAttribute("aria-expanded",String(!x));c.textContent=x?"Expand":"Collapse";});
  if(h)h.parentNode.insertBefore(c,h);else d.insertBefore(c,d.firstChild);
  done.demo=true;
 }
}
var mqF=window.matchMedia?window.matchMedia("(min-width:901px)"):null;
function resized(){try{window.dispatchEvent(new Event("resize"));}catch(e){}}
function placeFilters(){
 var f=document.getElementById("filters"),st=document.getElementById("stage");if(!f||!st)return;
 var want=!mqF||mqF.matches;
 if(want&&f.parentNode!==st){st.appendChild(f);resized();}
 else if(!want&&f.parentNode===st&&st.parentNode){st.parentNode.insertBefore(f,st);resized();}
}
function navHighlight(){
 var links=document.querySelectorAll('.rail a[href^="#"], .sitebar nav a[href^="#"]');if(!links.length||!window.IntersectionObserver)return;
 var map={},vis={},keys=[],i,id,t;
 for(i=0;i<links.length;i++){id=links[i].getAttribute("href").slice(1);t=document.getElementById(id);
  if(!t)continue;if(!map[id]){map[id]={a:[],t:t};keys.push(id);}map[id].a.push(links[i]);}
 if(!keys.length)return;
 var io=new IntersectionObserver(function(es){
  es.forEach(function(e){vis[e.target.id]=e.isIntersecting;});
  var cur=null;keys.forEach(function(k){if(vis[k]&&!cur)cur=k;});
  keys.forEach(function(k){map[k].a.forEach(function(a){if(k===cur)a.setAttribute("aria-current","true");else a.removeAttribute("aria-current");});});
 },{rootMargin:"-20% 0px -55% 0px"});
 keys.forEach(function(k){io.observe(map[k].t);});
}
function start(){
 gather();
 placeFilters();
 if(mqF&&mqF.addEventListener)mqF.addEventListener("change",placeFilters);
 window.addEventListener("load",resized);
 try{navHighlight();}catch(e){}
 if(window.MutationObserver){
  var n=0,mo=new MutationObserver(function(){gather();if(++n>400)mo.disconnect();});
  mo.observe(document.body,{childList:true,subtree:true});
  setTimeout(function(){mo.disconnect();},15000);
 }
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
