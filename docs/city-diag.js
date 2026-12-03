/* city-diag.js: on-page status panel and optional automatic quality step-down for the city.
   ?diag=on shows a small panel (bottom right) with the state of the layers, the frame time, and the "city ..." warnings the page printed. It reads; it changes nothing.
   ?autoq=on does one thing: if frames stay slow after the page has settled, it presses the existing "Quality: High" button once. It never presses it again and never
   presses it if the button already says Low. Neither flag does anything unless it is in the address. Numbers describe THIS browser on THIS device only. */
(function(){
"use strict";
var qs=location.search,wantPanel=/[?&]diag=on\b/.test(qs),wantAuto=/[?&]autoq=on\b/.test(qs);
if(!wantPanel&&!wantAuto)return;
var WARM=8000,SLOW=33.4,NEED=3,N=180,gaps=[],last=0,frames=0,t0=performance.now(),warns=[],errs=[],out=null,box=null;
var auto={on:wantAuto,state:wantAuto?"waiting for the page to settle":"off",slowChecks:0,tried:false};
try{var ow=console.warn;console.warn=function(){try{var m=Array.prototype.slice.call(arguments).join(" ");if(/^(city |model)/.test(m)){warns.push(m);if(warns.length>30)warns.shift();}}catch(e){}return ow.apply(console,arguments);};}catch(e){}
window.addEventListener("error",function(e){errs.push((e.message||"error")+(e.filename?" @ "+String(e.filename).split("/").pop()+":"+e.lineno:""));if(errs.length>10)errs.shift();});
function pct(a,p){if(!a.length)return 0;var s=a.slice().sort(function(x,y){return x-y;});return s[Math.min(s.length-1,Math.floor(s.length*p))];}
function avg(a){return a.length?a.reduce(function(x,y){return x+y;},0)/a.length:0;}
function qtext(){var q=document.getElementById("quality");return q?String(q.textContent).trim():"n/a";}
function call(f){try{return f();}catch(e){return null;}}
function snap(){var a=avg(gaps),api=window.CityAPI?call(function(){return window.CityAPI.stats();}):null,tk=window.__talk?call(function(){return window.__talk.state();}):null;
 return {url:qs||"(plain)",layers:/[?&]layers=on\b/.test(qs),seconds:+((performance.now()-t0)/1000).toFixed(1),frames:frames,window:gaps.length,
  fps:a?+(1000/a).toFixed(1):0,avg_ms:+a.toFixed(1),p95_ms:+pct(gaps,.95).toFixed(1),quality:qtext(),autoq:auto.state,
  api:api?{version:window.CityAPI.version,live:api.live,tickLive:api.tickLive,hooks:api.hooks,ticks:api.ticks,errors:api.errors}:"not loaded",
  talk:tk||"not loaded",city_ran:!!window.__city,upgrade_skipped:warns.some(function(w){return /city upgrade (skipped|fetch failed)/.test(w);}),
  warnings:warns.slice(-8),js_errors:errs.slice(-5),ua:navigator.userAgent,dpr:window.devicePixelRatio,cores:navigator.hardwareConcurrency||"n/a"};}
function line(s){var a=[];a.push(s.fps+" fps | avg "+s.avg_ms+" ms | p95 "+s.p95_ms+" ms | "+s.quality);
 a.push("layers "+(s.layers?"on":"off")+" | city "+(s.city_ran?"ran":"NOT run")+" | upgrade "+(s.upgrade_skipped?"SKIPPED":"ok"));
 a.push("api "+(s.api==="not loaded"?"not loaded":"v"+s.api.version+" frame "+(s.api.live?"live":"NOT live")+" tick "+(s.api.tickLive?"live":"NOT live")+" err "+s.api.errors));
 a.push("talk "+(s.talk==="not loaded"?"not loaded":"scene "+(s.talk.i+1)+"/"+s.talk.scenes+" "+s.talk.ph+" hook "+(s.talk.hook?"yes":"NO")));
 a.push("autoq: "+s.autoq);
 s.warnings.slice(-4).forEach(function(w){a.push("! "+w.slice(0,110));});s.js_errors.slice(-2).forEach(function(w){a.push("! JS "+w.slice(0,100));});return a.join("\n");}
function render(){if(out)out.textContent=line(snap());}
function autoStep(){if(!wantAuto||auto.tried)return;
 if(performance.now()-t0<WARM||gaps.length<120){return;}
 var q=qtext();if(q.indexOf("High")<0){auto.state=q.indexOf("Low")>=0?"already Low, nothing to do":"quality button not found";auto.tried=q.indexOf("Low")>=0;return;}
 if(avg(gaps)>SLOW){auto.slowChecks++;auto.state="slow "+auto.slowChecks+"/"+NEED+" (avg "+avg(gaps).toFixed(1)+" ms)";}else{auto.slowChecks=0;auto.state="fine (avg "+avg(gaps).toFixed(1)+" ms)";}
 if(auto.slowChecks>=NEED){auto.tried=true;var b=document.getElementById("quality"),before=avg(gaps);try{b.click();}catch(e){}
  gaps=[];last=0;setTimeout(function(){auto.state=qtext().indexOf("Low")>=0?"lowered to Low once (avg was "+before.toFixed(1)+" ms)":"pressed the button but it does not say Low; left as is";},300);}}
function tick(t){if(last){var g=t-last;if(g<500){gaps.push(g);if(gaps.length>N)gaps.shift();}}last=t;frames++;requestAnimationFrame(tick);}
function el(t,x){var e=document.createElement(t);if(x!==undefined)e.textContent=x;return e;}
function build(){if(!wantPanel)return;
 box=el("div");box.setAttribute("aria-label","City status panel");
 box.style.cssText="position:fixed;right:8px;bottom:8px;z-index:99998;background:rgba(10,14,26,.92);color:#e8ecf5;border:1px solid #e0b84a;border-radius:8px;padding:6px 8px;font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;max-width:min(560px,92vw)";
 out=el("pre");out.style.cssText="margin:0 0 4px;white-space:pre-wrap";box.appendChild(out);
 var b1=el("button","Copy report"),b2=el("button","Hide");
 [b1,b2].forEach(function(b){b.type="button";b.style.cssText="margin-right:4px;padding:2px 8px;font-size:11px;background:#141b2e;color:#e8ecf5;border:1px solid #33405f;border-radius:10px";box.appendChild(b);});
 b1.onclick=function(){var t=JSON.stringify(snap(),null,1),done=function(){b1.textContent="Copied";setTimeout(function(){b1.textContent="Copy report";},1500);};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,function(){window.prompt("Copy this report:",t);});else window.prompt("Copy this report:",t);};
 b2.onclick=function(){box.style.display="none";};
 document.body.appendChild(box);render();}
setInterval(function(){try{autoStep();render();}catch(e){}},1000);
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",build);else build();
requestAnimationFrame(tick);
window.__cityDiag={snapshot:snap,_auto:function(){return auto;},_gaps:function(){return gaps;}};
})();
