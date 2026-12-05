/* world/layout.js: where each canon building stands. This is the placement code from docs/city.js (the LAY table and the grid loop), moved out and made pure.
   Given the nodes of graph-data.js it returns the same x, z, seed, height and footprint city.js gives them today, and it does not touch the nodes it is given.
   LAY includes the proto and civic districts that docs/graph-data.js and docs/city-growth.js add to city.js at run time by patching its text.
   A node whose district has no entry in LAY is not placed; it is listed in "skipped" instead of crashing the page.
   Loads as window.WorldLayout in the browser and with require() in Node. city.js does not use this file yet. */
(function(root,factory){
 var geo=(typeof module==="object"&&module.exports)?require("./primitives.js"):root.WorldGeo;
 var api=factory(geo);if(typeof module==="object"&&module.exports)module.exports=api;else root.WorldLayout=api;})(typeof self!=="undefined"?self:this,function(geo){
"use strict";
var LAY={warlab:{c:[0,-34],cols:4,sp:10.5},commercial:{c:[40,-2],cols:3,sp:13.5},research:{c:[27,34],cols:3,sp:11},infra:{c:[-17,33],cols:2,sp:11},web:{c:[-38,-3],cols:3,sp:10},proto:{c:[-50,-36],cols:3,sp:10},civic:{c:[66,40],cols:3,sp:10}};
function footprint(n,seed){
 var t=n.type,H=12+seed%7,o={w:7,d3:7,H:H,top:13};
 if(t==="repo"){o.w=7.5;o.d3=7.5;o.top=H+8;}
 else if(t==="module"){o.w=4.4;o.d3=4.4;o.H=17+seed%6;o.top=o.H+8;}
 else if(t==="product"){o.w=8.8;o.d3=6.4;o.top=11;}
 else if(t==="site"){o.w=4;o.d3=4;o.H=25;o.top=34;}
 return o;}
function layout(nodes,lay){
 lay=lay||LAY;var byD={},placed=[],lots={},skipped=[],i;
 for(i=0;i<nodes.length;i++){var n=nodes[i];if(!n||typeof n.id!=="string")continue;
  if(!lay[n.d]){skipped.push(n.id);continue;}(byD[n.d]=byD[n.d]||[]).push(n);}
 Object.keys(byD).forEach(function(k){
  var L=lay[k],arr=byD[k],cols=L.cols,rows=Math.ceil(arr.length/cols);
  arr.forEach(function(n,j){
   var c=j%cols,r=Math.floor(j/cols),seed=geo.hash(n.id)%997,f=footprint(n,seed);
   placed.push({id:n.id,node:n,x:L.c[0]+(c-(cols-1)/2)*L.sp,z:L.c[1]+(r-(rows-1)/2)*L.sp,seed:seed,H:f.H,w:f.w,d3:f.d3,top:f.top});});
  lots[k]={c:L.c.slice(),cols:cols,rows:rows,sp:L.sp,half:[Math.max(cols*L.sp/2+2,9),Math.max(rows*L.sp/2+2,9)]};});
 return {placed:placed,lots:lots,skipped:skipped};}
return {LAY:LAY,footprint:footprint,layout:layout};
});
