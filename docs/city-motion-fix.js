/* city-motion-fix.js: keeps the walking figures moving at a steady speed and un-sticks a replay that stalls.
   Load it after city-sites.js and before city-upgrade.js. It wraps fetch("city.js") like the other layers.
   0) The city takes its Motion setting from the Motion button (visual.js), not only from the system setting.
   1) Agent time follows the real clock, in steps of at most 0.1 s, so a slow frame rate no longer slows the walk.
   2) If one replayed handoff chain runs longer than 240 s of walking time it is reset: its figures are freed, an
      unfinished concept build is cleared, and a line is written to the ticker and conversation log saying so.
   All three are display fixes. Nothing here is observed activity, and no evidence label changes.
   If an anchor is missing it logs a warning and leaves city.js unchanged. */
(function(){
"use strict";
var of=window.fetch;if(!of)return;
function rep(src,o,n){var i=src.indexOf(o);if(i<0||src.indexOf(o,i+1)>=0)throw new Error("anchor mismatch: "+o.slice(0,40));return src.split(o).join(n);}
var ABORT=[
"function crxAbortRun(r){var i,a,k;",
" for(i=0;i<r.A.length;i++){a=r.A[i];a.busy=0;a.path=[];a.pi=0;a.mv=0;a.st=a.post?\"post\":\"idle\";a.t=1+Math.random()*2;if(!a.post)a.act=\"standing on a road\";}",
" if(r.lot){r.lot.busy=0;if(r.item&&r.item.stage<3)r.lot.item=null;}",
" r.tok=null;k=RUN.indexOf(r);if(k>=0)RUN.splice(k,1);",
" crxSay(\"A replayed handoff ran too long and was reset: \"+r.ch.n+\". This is a display fix, not agent activity.\");}",
""].join("\n");
function ap(src){
 src=rep(src,"var reduced=mq.matches,dirty=true;","var reduced=(window.__cityMotion?!!window.__cityMotion.reduced:mq.matches),dirty=true;document.addEventListener(\"citymotion\",function(e){reduced=!!(e&&e.detail&&e.detail.reduced);dirty=true;});");
 src=rep(src,"var dt=crxLast<0?0:Math.min(.1,tm-crxLast);crxLast=tm;if(!reduced)crxLogic(dt);",
  "var nw=performance.now()/1000,dt=crxLast<0?0:Math.min(1,nw-crxLast);crxLast=nw;if(!reduced){while(dt>0){var sd=Math.min(.1,dt);crxLogic(sd);dt-=sd;}}");
 src=rep(src,"if(r.ph===0)g.mv=0;crxRunStep(r,dt);","if(r.ph===0)g.mv=0;r.age=(r.age||0)+dt;if(r.age>240){crxAbortRun(r);return;}crxRunStep(r,dt);");
 src=rep(src,"function crxLogic(dt){",ABORT+"function crxLogic(dt){");
 return src;}
window.fetch=function(u,o){
 if(u==="city.js"){return of.call(this,u,o).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var out;
  try{out=ap(t);new Function(out);}catch(e){console.warn("motion fix skipped: "+e.message);out=t;}
  return new Response(out,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
 return of.apply(this,arguments);};
})();
