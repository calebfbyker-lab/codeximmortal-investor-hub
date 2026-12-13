/* city-labels.js: declutters the building, figure and floating chip labels in the city view.
   Rules. (1) A label that is not fully inside the stage is hidden (no cut-off names at the edges).
   (2) When two labels would overlap or sit within 4px of each other, the lower-priority one is hidden.
   (3) At most MAXV labels other than district names and pinned chips are shown at once, so a zoomed-out view shows the main ones and zooming in reveals more.
   Priority, highest first: district names; pinned chips (the selected sim and the crown, from the CityAPI layer); the six landmarks listed in LM (docs/DESIGN.md); towers; building names;
   zone chips; other chips; the other sim chips; walking figures. Ties go to the earlier label in the page.
   The floating chips drawn by city-api.js (class cx-chip, data-cid = label id) are now ranked together with the classic labels. Before, the two sets were decluttered separately and overlapped each other.
   The check runs every animation frame. A hidden label gets visibility:hidden (an attribute plus an inline style), not display:none, so it keeps its size and can be re-measured,
   and a rewrite of its position by city.js cannot un-hide it for more than one frame. The list view below the city always names every building.
   Add ?labels=all to the address to turn this off. It changes no data and no evidence label, and it does not edit city.js. Load it after city.js.
   window.__labels.stats() returns {shown,hidden,total,err}. MAXV is 6 (was 8, which still looked crowded in an owner screenshot on 2026-12-12). Not yet checked in a real browser after this change.
   Node-testable: rank(info) and plan(items,stageRect) are pure and exported. */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else api.install(root);})(typeof self!=="undefined"?self:this,function(){
"use strict";
var MAXV=6,GAP=4,shown=0,hidden=0,total=0,lastErr="";
var LM=["Investor hub docs","codeximmortalmaster","codeximmortalagent","codex-local-llm","codeximmortal-homelab-starter","codeximmortal.com"];
function landmark(t){var i,n;t=String(t||"").trim();for(i=0;i<LM.length;i++){n=LM[i];if(t.indexOf(n)===0&&(t.length===n.length||t.charAt(n.length)===" "))return true;}return false;}
function rank(info){var c=" "+(info.cls||"")+" ",cid=info.cid||"";
 if(c.indexOf(" dist ")>=0)return {k:0,pin:false};
 if(cid){
  if(cid==="lots-crown"||(info.sel&&cid==="lots-"+info.sel))return {k:.5,pin:true};
  if(cid.indexOf("lots-zone-")===0)return {k:3.5,pin:false};
  return {k:4.5,pin:false};}
 if(landmark(info.text))return {k:1,pin:false};
 if(c.indexOf(" tw ")>=0)return {k:2,pin:false};
 if(c.indexOf(" nd ")>=0)return {k:3,pin:false};
 if(c.indexOf(" ch ")>=0)return {k:4,pin:false};
 return {k:5,pin:false};}
function hit(a,b,gap){return Math.min(a.right,b.right)-Math.max(a.left,b.left)>-gap&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>-gap;}
function inside(r,s){return r.left>=s.left&&r.right<=s.right&&r.top>=s.top&&r.bottom<=s.bottom;}
function plan(items,stage,maxv,gap){
 maxv=maxv===undefined?MAXV:maxv;gap=gap===undefined?GAP:gap;
 var keep={},placed=[],solid=0,list=[],out=0;
 items.forEach(function(it){if(inside(it.r,stage))list.push(it);else out++;});
 list.sort(function(a,b){return a.k-b.k||a.i-b.i;});
 list.forEach(function(it){var ok=true,j,counts=it.k>0&&!it.pin;
  if(counts&&solid>=maxv)ok=false;
  if(ok)for(j=0;j<placed.length;j++)if(hit(it.r,placed[j],gap)){ok=false;break;}
  if(ok){placed.push(it.r);if(counts)solid++;keep[it.i]=true;}});
 return {keep:keep,solid:solid,outside:out};}
function install(root){
 var doc=root.document;
 if(!doc||/[?&]labels=all(&|$)/.test((root.location&&root.location.search)||""))return;
 function setHide(e,h){
  if(h){e.setAttribute("data-cx-hide","1");e.style.setProperty("visibility","hidden","important");}
  else if(e.hasAttribute("data-cx-hide")){e.removeAttribute("data-cx-hide");e.style.removeProperty("visibility");}}
 function run(){
  var box=doc.getElementById("labels"),stage=doc.getElementById("stage");if(!box||!stage)return;
  var els=Array.prototype.slice.call(box.querySelectorAll(".lb")).concat(Array.prototype.slice.call(stage.querySelectorAll(".cx-chip"))),
   sr=stage.getBoundingClientRect(),items=[],sel=null,i,e,r,rk,res;
  try{sel=root.LotsCity&&typeof root.LotsCity.selected==="function"?root.LotsCity.selected():null;}catch(x){sel=null;}
  shown=0;hidden=0;total=els.length;
  for(i=0;i<els.length;i++){e=els[i];
   if(e.style.display==="none")continue;
   r=e.getBoundingClientRect();if(!(r.width>0))continue;
   rk=rank({cls:e.className,text:e.textContent,cid:e.getAttribute("data-cid"),sel:sel});
   items.push({i:i,e:e,k:rk.k,pin:rk.pin,r:r});}
  res=plan(items,sr);
  items.forEach(function(it){var keep=!!res.keep[it.i];setHide(it.e,!keep);if(keep)shown++;else hidden++;});}
 function loop(){if(!doc.hidden){try{run();}catch(x){lastErr=String(x&&x.message||x);}}root.requestAnimationFrame(loop);}
 function note(){var l=doc.querySelector(".legend");if(!l||doc.getElementById("cx-labels-note"))return;var s=doc.createElement("span");s.id="cx-labels-note";
  s.textContent=" Only the main labels show at once, and any that would overlap are hidden until you zoom in or orbit; the list view below names every building. Add ?labels=all to the address to show them all.";l.appendChild(s);}
 root.__labels={run:run,tick:run,stats:function(){return {shown:shown,hidden:hidden,total:total,err:lastErr};}};
 if(doc.readyState==="loading")doc.addEventListener("DOMContentLoaded",function(){note();root.requestAnimationFrame(loop);});else{note();root.requestAnimationFrame(loop);}}
return {rank:rank,plan:plan,landmark:landmark,install:install,MAXV:MAXV,GAP:GAP};
});
