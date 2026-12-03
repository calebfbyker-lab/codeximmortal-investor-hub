/* city-perf.js: frame-time readout for the city. Loaded only when the address has ?perf=on (see the gate in index.html).
   It measures; it changes nothing in the city. It reads requestAnimationFrame gaps, long tasks (over 50 ms) and JS errors on this page.
   Numbers describe THIS browser on THIS device. They are not benchmarks and not evidence about any other machine. */
(function(){
"use strict";
if(!/[?&]perf=on\b/.test(location.search))return;
var N=300,gaps=[],last=0,errs=[],longs=0,longMax=0,t0=performance.now(),frames=0,box,out,paused=false;
function el(t,x){var e=document.createElement(t);if(x!==undefined)e.textContent=x;return e;}
window.addEventListener("error",function(e){errs.push((e.message||"error")+(e.filename?" @ "+String(e.filename).split("/").pop()+":"+e.lineno:""));if(errs.length>20)errs.shift();});
window.addEventListener("unhandledrejection",function(e){errs.push("promise: "+String(e.reason&&e.reason.message||e.reason));if(errs.length>20)errs.shift();});
try{new PerformanceObserver(function(l){l.getEntries().forEach(function(en){longs++;if(en.duration>longMax)longMax=en.duration;});}).observe({entryTypes:["longtask"]});}catch(e){}
function pct(a,p){if(!a.length)return 0;var s=a.slice().sort(function(x,y){return x-y;});return s[Math.min(s.length-1,Math.floor(s.length*p))];}
function snap(){
 var avg=gaps.length?gaps.reduce(function(a,b){return a+b;},0)/gaps.length:0;
 var q=document.getElementById("quality"),m=document.getElementById("motion")||document.querySelector("[id*=motion]");
 return {url:location.search||"(plain)",quality:q?q.textContent.trim():"n/a",motion:m?m.textContent.trim():"n/a",
  seconds:+((performance.now()-t0)/1000).toFixed(1),frames:frames,window:gaps.length,
  avg_ms:+avg.toFixed(1),fps:avg?+(1000/avg).toFixed(1):0,p95_ms:+pct(gaps,.95).toFixed(1),worst_ms:+Math.max.apply(null,gaps.concat([0])).toFixed(1),
  long_tasks:longs,longest_task_ms:+longMax.toFixed(0),js_errors:errs.length,errors:errs.slice(-5),
  ua:navigator.userAgent,dpr:window.devicePixelRatio,cores:navigator.hardwareConcurrency||"n/a"};}
function render(){if(!out)return;var s=snap();
 out.textContent=s.fps+" fps | avg "+s.avg_ms+" ms | p95 "+s.p95_ms+" ms | worst "+s.worst_ms+" ms\nlong tasks "+s.long_tasks+" (max "+s.longest_task_ms+" ms) | JS errors "+s.js_errors+"\n"+s.url+" | "+s.quality+" | "+s.motion;}
function tick(t){if(last&&!paused){gaps.push(t-last);if(gaps.length>N)gaps.shift();}last=t;frames++;requestAnimationFrame(tick);}
function build(){
 box=el("div");box.setAttribute("aria-label","Frame time readout");
 box.style.cssText="position:fixed;left:8px;bottom:8px;z-index:99999;background:rgba(10,14,26,.92);color:#e8ecf5;border:1px solid #7fa2ff;border-radius:8px;padding:6px 8px;font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;max-width:92vw";
 out=el("pre");out.style.cssText="margin:0 0 4px;white-space:pre-wrap";box.appendChild(out);
 var b1=el("button","Copy report"),b2=el("button","Reset"),b3=el("button","Hide");
 [b1,b2,b3].forEach(function(b){b.type="button";b.style.cssText="margin-right:4px;padding:2px 8px;font-size:11px;background:#141b2e;color:#e8ecf5;border:1px solid #33405f;border-radius:10px";box.appendChild(b);});
 b1.onclick=function(){var t=JSON.stringify(snap(),null,1);var done=function(){b1.textContent="Copied";setTimeout(function(){b1.textContent="Copy report";},1500);};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,function(){window.prompt("Copy this report:",t);});else window.prompt("Copy this report:",t);};
 b2.onclick=function(){gaps=[];longs=0;longMax=0;errs=[];frames=0;t0=performance.now();last=0;};
 b3.onclick=function(){box.style.display="none";};
 document.body.appendChild(box);setInterval(render,500);render();}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",build);else build();
requestAnimationFrame(tick);
window.__cityPerf={snapshot:snap,_gaps:function(){return gaps;}};
})();
