/* city-labels.js: declutters the building and figure labels in the city view.
   Rules. (1) A label that is not fully inside the stage is hidden (no cut-off names at the edges).
   (2) When two labels would overlap or sit within 4px of each other, the lower-priority one is hidden.
   (3) At most MAXV labels other than district names are shown at once, so a zoomed-out view shows the main ones and zooming in reveals more.
   Priority: district names, then the six landmarks listed in LM (docs/DESIGN.md), then towers, then building names, then walking figures; ties go to the earlier label in the page.
   The check runs every animation frame. A hidden label gets visibility:hidden (an attribute plus an inline style), not display:none, so it keeps its size and can be re-measured,
   and a rewrite of its position by city.js cannot un-hide it for more than one frame. The list view below the city always names every building.
   Add ?labels=all to the address to turn this off. It changes no data and no evidence label, and it does not edit city.js. Load it after city.js.
   window.__labels.stats() returns {shown,hidden,total,err}. Not yet checked in a real browser: the cap of 8 is a starting value to tune from a screenshot. */
(function(){
'use strict';
if(/[?&]labels=all(&|$)/.test(location.search))return;
var MAXV=8,GAP=4,shown=0,hidden=0,total=0,lastErr='';
var LM=['Investor hub docs','codeximmortalmaster','codeximmortalagent','codex-local-llm','codeximmortal-homelab-starter','codeximmortal.com'];
function landmark(el){var t=(el.textContent||'').trim(),i,n;for(i=0;i<LM.length;i++){n=LM[i];if(t.indexOf(n)===0&&(t.length===n.length||t.charAt(n.length)===' '))return true;}return false;}
function rank(el){var c=el.classList;return c.contains('dist')?0:landmark(el)?1:c.contains('tw')?2:c.contains('nd')?3:c.contains('ch')?4:5;}
function hit(a,b){return Math.min(a.right,b.right)-Math.max(a.left,b.left)>-GAP&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>-GAP;}
function inside(r,s){return r.left>=s.left&&r.right<=s.right&&r.top>=s.top&&r.bottom<=s.bottom;}
function setHide(e,h){
 if(h){e.setAttribute('data-cx-hide','1');e.style.setProperty('visibility','hidden','important');}
 else if(e.hasAttribute('data-cx-hide')){e.removeAttribute('data-cx-hide');e.style.removeProperty('visibility');}}
function run(){
 var box=document.getElementById('labels'),stage=document.getElementById('stage');if(!box||!stage)return;
 var els=box.querySelectorAll('.lb'),sr=stage.getBoundingClientRect(),list=[],placed=[],i,j,e,r,ok,solid=0;
 shown=0;hidden=0;total=els.length;
 for(i=0;i<els.length;i++){e=els[i];
  if(e.style.display==='none')continue;
  r=e.getBoundingClientRect();if(!(r.width>0))continue;
  if(!inside(r,sr)){setHide(e,true);hidden++;continue;}
  list.push({e:e,r:r,k:rank(e),i:i});}
 list.sort(function(a,b){return a.k-b.k||a.i-b.i;});
 for(i=0;i<list.length;i++){ok=true;
  if(list[i].k>0&&solid>=MAXV)ok=false;
  if(ok)for(j=0;j<placed.length;j++)if(hit(list[i].r,placed[j])){ok=false;break;}
  if(ok){placed.push(list[i].r);shown++;if(list[i].k>0)solid++;setHide(list[i].e,false);}
  else{setHide(list[i].e,true);hidden++;}}
}
function loop(){if(!document.hidden){try{run();}catch(x){lastErr=String(x&&x.message||x);}}window.requestAnimationFrame(loop);}
function note(){var l=document.querySelector('.legend');if(!l||document.getElementById('cx-labels-note'))return;var s=document.createElement('span');s.id='cx-labels-note';
 s.textContent=' Only the main labels show at once, and any that would overlap are hidden until you zoom in or orbit; the list view below names every building. Add ?labels=all to the address to show them all.';l.appendChild(s);}
window.__labels={run:run,tick:run,stats:function(){return {shown:shown,hidden:hidden,total:total,err:lastErr};}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){note();window.requestAnimationFrame(loop);});else{note();window.requestAnimationFrame(loop);}
})();
