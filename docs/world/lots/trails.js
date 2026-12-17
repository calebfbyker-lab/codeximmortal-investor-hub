/* world/lots/trails.js: trip trails in the city. A sim that is travelling between regions (transit.js) gets a teal line along the rest of its road and a beacon at the door it is heading for; a sim still waiting at home for its staggered start gets an amber line.
   Lines only, drawn with the same CityAPI frame hook and lineSeg call as the rivalry lines (rivalry.js draw). Nothing solid, nothing stored, no DOM, no network, no randomness. Simulation only.
   Loads only with ?game=on&regions=on (regions=off or trails=off turns it off). Reads window.LotsTransitInstance (set by transit.js when regions start) and window.LotsSim; does nothing until both exist.
   A trip's route is its walker (sim.tr.w.pts, w.i, w.x, w.z); only the part still ahead of the sim is drawn, so a trail shortens as the sim walks. At most MAX_SEG segments are drawn per frame.
   Loads as window.LotsTrails and with require() in Node. Tests: node --test tools/world_game/trails.test.js */
(function(root,factory){var a=factory();if(typeof module==="object"&&module.exports)module.exports=a;else root.LotsTrails=a;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var GO=[.15,.75,.7],WAIT=[.95,.7,.2],BEACON=[.98,.9,.35],Y=0.7,TALL=7,MAX_SEG=700,STEP=3;
function ahead(w){var pts=[[w.x,w.z]],i;for(i=w.i+1;i<w.pts.length;i++)pts.push(w.pts[i]);return pts;}
function usable(s){return !!(s&&s.tr&&s.tr.w&&Array.isArray(s.tr.w.pts)&&s.tr.w.pts.length>1&&isFinite(s.tr.w.x)&&isFinite(s.tr.w.z)&&s.tr.w.i>=0);}
function drawTrips(c,sims){var n=0,i,s,p,col,k,a,b,end,r=0;if(!c||typeof c.lineSeg!=="function"||!sims)return 0;
 for(i=0;i<sims.length&&n<MAX_SEG;i++){s=sims[i];if(!usable(s))continue;p=ahead(s.tr.w);if(p.length<2)continue;col=s.tr.hold>0?WAIT:GO;
  for(k=1;k<p.length&&n<MAX_SEG;k++){a=p[k-1];b=p[k];c.lineSeg(c.DL,[a[0],Y,a[1]],[b[0],Y,b[1]],col);n++;}
  end=p[p.length-1];c.lineSeg(c.DL,[end[0],Y,end[1]],[end[0],Y+TALL,end[1]],BEACON);c.lineSeg(c.DL,[end[0]-1.2,Y+TALL,end[1]],[end[0]+1.2,Y+TALL,end[1]],BEACON);c.lineSeg(c.DL,[end[0],Y+TALL,end[1]-1.2],[end[0],Y+TALL,end[1]+1.2],BEACON);n+=3;}
 return n;}
function enabled(search){var s=String(search||"");return /[?&]game=on\b/.test(s)&&/[?&]regions=on\b/.test(s)&&!/[?&]trails=off\b/.test(s);}
function install(root){root=root||(typeof window!=="undefined"?window:self);var api=root.CityAPI;
 if(!enabled(root.location&&root.location.search))return null;
 if(!api||typeof api.onFrame!=="function")return null;
 api.onFrame("lots-trails",function(c){var T=root.LotsTransitInstance,Sim=root.LotsSim,S;if(!T||!Sim||typeof Sim.state!=="function")return;S=Sim.state();if(!S||!S.sims)return;try{drawTrips(c,S.sims);}catch(e){}});
 return true;}
return {GO:GO,WAIT:WAIT,BEACON:BEACON,MAX_SEG:MAX_SEG,ahead:ahead,usable:usable,drawTrips:drawTrips,enabled:enabled,install:install};
});
