/* city-dpr.js: caps the pixel ratio of the city canvas so retina screens do not draw four times the pixels.
   city.js sets the canvas size from min(devicePixelRatio, 2). This layer changes that one number to 1.5 on High quality and 1 on Low quality
   (the page's own hiQ flag decides which). Nothing else in city.js changes. Add ?dpr=full to the address to keep the original cap of 2.
   After the Quality button is pressed it sends one resize event so the new cap is used straight away. If the anchor text is missing or appears
   more than once, or the patched code does not parse, it logs "city dpr: skipped ..." and leaves city.js unchanged.
   Effect on speed is NOT measured yet: fewer pixels should help, but only a ?perf=on or ?diag=on report from a real device can say by how much. */
(function(){
"use strict";
if(!window.fetch||/[?&]dpr=full\b/.test(location.search))return;
var HI=1.5,LO=1,of=window.fetch,A="var dpr=Math.min(window.devicePixelRatio||1,2),";
window.__cityDprCap=function(hi){return hi?HI:LO;};
function warn(m){try{console.warn("city dpr: "+m);}catch(e){}}
function ap(src){var i=src.indexOf(A);if(i<0||src.indexOf(A,i+1)>=0)throw new Error("anchor not found exactly once");
 return src.slice(0,i)+"var dpr=Math.min(window.devicePixelRatio||1,window.__cityDprCap?window.__cityDprCap(hiQ):2),"+src.slice(i+A.length);}
window.fetch=function(u,o){
 if(u==="city.js"){return of.call(this,u,o).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var out;
  try{out=ap(t);new Function(out);}catch(e){warn("skipped: "+e.message);out=t;}
  return new Response(out,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
 return of.apply(this,arguments);};
function hook(){var q=document.getElementById("quality");if(!q)return;
 q.addEventListener("click",function(){setTimeout(function(){try{window.dispatchEvent(new Event("resize"));}catch(e){}},60);});}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",hook);else hook();
})();
