/* city-stage.js: lets the city stage fill the content width and pick a height that fits the window.
   city.js sets the canvas height to width x 9/16. This layer changes that one expression to window.__cityStageH(w), which returns
   min(max(78% of the window height, 360px), 75% of the width). A 1200px stage in a 650px-tall window becomes 507px tall; on a 1080px-tall window, 842px.
   When the patch is applied it adds the class cx-stage-fit to the page, and visual.css then removes its old 125vh width cap.
   If the anchor text is missing or appears more than once, or the patched code does not parse, it logs "city stage: skipped ...",
   leaves city.js unchanged, and the page keeps its previous size. Add ?stage=classic to the address to turn it off.
   It changes no data, no evidence label and no shader. The camera's vertical field of view is unchanged, so the city grows in height only a little;
   a closer default camera is a separate change. Not yet checked in a real browser: other code that assumes 16:9 (picking, camera fit) has not been read. */
(function(){
"use strict";
if(!window.fetch||/[?&]stage=classic\b/.test(location.search))return;
var A="h=Math.round(w*9/16);",of=window.fetch;
window.__cityStageH=function(w){var vh=window.innerHeight||800;return Math.round(Math.min(Math.max(vh*0.78,360),w*0.75));};
function warn(m){try{console.warn("city stage: "+m);}catch(e){}}
function ap(src){var i=src.indexOf(A);if(i<0||src.indexOf(A,i+1)>=0)throw new Error("anchor not found exactly once");
 return src.slice(0,i)+"h=(window.__cityStageH?window.__cityStageH(w):Math.round(w*9/16));"+src.slice(i+A.length);}
window.fetch=function(u,o){
 if(u==="city.js"){return of.call(this,u,o).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var out;
  try{out=ap(t);new Function(out);document.documentElement.classList.add("cx-stage-fit");}catch(e){warn("skipped: "+e.message);out=t;}
  return new Response(out,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
 return of.apply(this,arguments);};
})();
