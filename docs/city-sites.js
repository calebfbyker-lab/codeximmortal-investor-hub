/* city-sites.js: lets Resource X figures build the concept illustration of a catalog item beside the building named in city-sites.json,
   instead of only in the Workshop Yard. Load it after city-tool-finding.js and before city-upgrade.js. Wraps fetch("city.js") like the other layers.
   Everything stays a replay of registry chains and a concept illustration: nothing is built, saved or sold, and no revenue is shown.
   Only buildings that city-sites.json lists, with boundary commercial or shared-public, get a plot. A human approves that file.
   If any anchor is missing, or the patched code does not parse, it warns and leaves city.js unchanged. */
(function(){
"use strict";
var of=window.fetch;if(!of)return;
function rep(src,o,n){var i=src.indexOf(o);if(i<0||src.indexOf(o,i+1)>=0)throw new Error("anchor mismatch: "+o.slice(0,40));return src.split(o).join(n);}
var SITES=String.raw`var SITEC=null,SITEL=[],SITEW=[],SITEN=[],crxSitesDone=false;
function crxSitesInit(){
 if(crxSitesDone||!SITEC||!V.length||!Array.isArray(SITEC.sites))return;
 crxSitesDone=true;SITEL=[];SITEW=[];SITEN=[];
 SITEC.sites.forEach(function(s){
  var n=null,i;
  for(i=0;i<NODES.length;i++)if(NODES[i].id===s.node){n=NODES[i];break;}
  if(!n){SITEW.push("no such building: "+s.node);return;}
  if(s.boundary!=="commercial"&&s.boundary!=="shared-public"){SITEW.push(s.node+": boundary "+s.boundary+" is closed to Resource X figures");return;}
  var vi=crxNear(n.x,n.z),base=Math.atan2(V[vi].z-n.z,V[vi].x-n.x),offs=[0,.785,-.785,1.571,-1.571,2.356,-2.356,3.1416],dist=Math.max(n.w,n.d3)/2+6.8,k,x=0,z=0,j,bad=true;
  for(k=0;k<offs.length&&bad;k++){
   x=n.x+Math.cos(base+offs[k])*dist;z=n.z+Math.sin(base+offs[k])*dist;bad=false;
   if(Math.hypot(x,z)<24||z>62)bad=true;
   for(j=0;j<NODES.length&&!bad;j++){var m=NODES[j];if(Math.abs(x-m.x)<m.w/2+3.6&&Math.abs(z-m.z)<m.d3/2+3.6)bad=true;}
   for(j=0;j<LOTS.length&&!bad;j++)if(Math.hypot(x-LOTS[j].x,z-LOTS[j].z)<7)bad=true;}
  if(bad){SITEW.push(s.node+": no free spot beside the building");return;}
  var lot={x:x,z:z,sv:crxNear(x,z),item:null,busy:0,done:0,site:n.name,node:n.id,chains:s.chains||[]},gap=Math.hypot(V[lot.sv].x-x,V[lot.sv].z-z);
  if(gap>20)SITEN.push(s.node+": plot is "+Math.round(gap)+" units from the nearest road, so the build beam will be long");
  LOTS.push(lot);SITEL.push(lot);});
 if(SITEW.length)console.warn("city sites: "+SITEW.join("; "));
 dirty=true;}
function crxSiteLot(ch){var i,l;for(i=0;i<SITEL.length;i++){l=SITEL[i];if(l.chains.indexOf(ch.n)>=0&&!l.busy)return l;}return null;}
fetch("city-sites.json").then(function(r){return r.ok?r.json():null;}).then(function(d){SITEC=d;crxSitesInit();}).catch(function(e){console.warn("city sites: "+e.message);});
window.__sites={lots:function(){return SITEL.map(function(l){return [l.node,l.x,l.z,l.item?l.item.stage:-1,l.busy];});},warnings:function(){return SITEW.slice();},notes:function(){return SITEN.slice();},loaded:function(){return !!SITEC;}};
`;
function ap(src){
 src=rep(src,"function crxLot(){",SITES+"function crxLot(){");
 src=rep(src,"item:null,busy:0,done:0});}","item:null,busy:0,done:0});crxSitesDone=false;crxSitesInit();}");
 src=rep(src,"lot=crxLot();if(!lot)return false;","lot=crxSiteLot(ch)||crxLot();if(!lot)return false;");
 src=rep(src,"lot.item=r.item;","lot.item=r.item;if(lot.site)r.item.site=lot.site;");
 src=rep(src,"\"Build started in the Workshop Yard: \"","\"Build started \"+(lot.site?\"beside \"+lot.site:\"in the Workshop Yard\")+\": \"");
 src=rep(src,"\" in the Workshop Yard. It is a concept item","(r.lot.site?\" beside \"+r.lot.site:\" in the Workshop Yard\")+\". It is a concept item");
 src=rep(src,"\"walking to the Workshop Yard to finish a build\"","(r.lot.site?\"walking to \"+r.lot.site+\" to finish a build\":\"walking to the Workshop Yard to finish a build\")");
 src=rep(src,"<p class=meta>Workshop Yard \u00b7 \"+esc(o.cat)","<p class=meta>\"+(o.site?\"Beside \"+esc(o.site):\"Workshop Yard\")+\" \u00b7 \"+esc(o.cat)");
 return src;}
window.fetch=function(u,o){
 if(u==="city.js"){return of.call(this,u,o).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var out;
  try{out=ap(t);new Function(out);}catch(e){console.warn("city sites skipped: "+e.message);out=t;}
  return new Response(out,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
 return of.apply(this,arguments);};
function note(){var l=document.querySelector(".legend");if(!l||document.getElementById("cx-sites-note"))return;var s=document.createElement("span");s.id="cx-sites-note";
 s.textContent=" Where city-sites.json names a building, the agents build the concept illustration beside that building instead of in the Workshop Yard. The building is a human-approved mapping, not a sign that any work happened there.";l.appendChild(s);}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",note);else note();
})();
