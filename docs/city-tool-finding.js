/* city-tool-finding.js: loads after city-motion-steps.js and before city-upgrade.js. Wraps fetch("city.js") like the other layers.
   While roaming, the registry figures sometimes walk to a building (a "station" taken from NODES, so nothing is hard-coded or
   invented), look at it, and when two figures who saw different stations are near each other they note an idea to explore.
   Lines go through crxSay, so they appear in the ticker and the conversation log. Everything is a replay of registry roles,
   not observed activity, and nothing is built, saved or claimed. If an anchor is missing it warns and leaves city.js unchanged. */
(function(){
"use strict";
var of=window.fetch;if(!of)return;
function rep(src,o,n){var i=src.indexOf(o);if(i<0||src.indexOf(o,i+1)>=0)throw new Error("anchor mismatch: "+o.slice(0,40));return src.split(o).join(n);}
var VISIT=[
"var crxVisits=0;",
"function crxVisit(a,n){crxVisits++;var nm=String(n.name||n.id),ev=String(n.ev||\"unlabeled\"),k,j,c,other;",
" a.seen=a.seen||[];if(a.seen.indexOf(nm)<0){a.seen.push(nm);if(a.seen.length>4)a.seen.shift();}",
" crxSay(a.id+\" \"+a.name+\" looks at \"+nm+\" (evidence label: \"+ev+\"). Illustration of a registry role, not observed activity.\");",
" if(a.ic!==undefined&&crxVisits-a.ic<8)return;",
" for(k=0;k<CRX.length;k++){c=CRX[k];if(c===a||c.busy||c.post||!c.seen||!c.seen.length)continue;if(Math.hypot(c.x-a.x,c.z-a.z)>45)continue;",
"  other=null;for(j=0;j<c.seen.length;j++){if(c.seen[j]!==nm){other=c.seen[j];break;}}",
"  if(other){a.ic=crxVisits;c.ic=crxVisits;crxSay(a.id+\" and \"+c.id+\" compare notes on \"+nm+\" and \"+other+\". Idea to explore, an illustration and not a plan or a product: combine the two. Nothing is built or saved.\");return;}}}",
""].join("\n");
function ap(src){
 src=rep(src,"function crxRoam(a){var vi=Math.floor(Math.random()*V.length);crxGoto(a,vi,\"idle\");a.act=\"walking between roads\";}",
  "function crxRoam(a){if(typeof NODES!==\"undefined\"&&NODES.length&&Math.random()<.55){var n=NODES[Math.floor(Math.random()*NODES.length)];if(n&&typeof n.x===\"number\"&&typeof n.z===\"number\"){crxGoto(a,crxNear(n.x,n.z),\"idle\");a.visit=n;a.act=\"visiting \"+String(n.name||n.id);return;}}var vi=Math.floor(Math.random()*V.length);crxGoto(a,vi,\"idle\");a.visit=null;a.act=\"walking between roads\";}");
 src=rep(src,"if(crxWalk(a,dt)){a.st=\"idle\";a.t=1+Math.random()*3;a.act=\"standing on a road\";}",
  "if(crxWalk(a,dt)){a.st=\"idle\";a.t=1+Math.random()*3;a.act=\"standing on a road\";if(a.visit){var vn=a.visit;a.visit=null;try{crxVisit(a,vn);}catch(e){}}}");
 src=rep(src,"function crxLogic(dt){",VISIT+"function crxLogic(dt){");
 return src;}
window.fetch=function(u,o){
 if(u==="city.js"){return of.call(this,u,o).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var out;
  try{out=ap(t);new Function(out);}catch(e){console.warn("tool finding skipped: "+e.message);out=t;}
  return new Response(out,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
 return of.apply(this,arguments);};
})();
