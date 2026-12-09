/* tools/world_game/patch_perf.js: speeds up and instruments the page load. Adds two inline snippets to docs/index.html. Safe to run twice. Keeps line endings.
   Run from the repository root:  node tools/world_game/patch_perf.js
   1. In <head>: preload hints so the browser starts downloading every script at once instead of one after another (the scripts still run in the same order).
   2. After <body>, only with ?game=on: a "Loading the city simulation" screen that is removed on the load event, plus a console report of the five slowest files.
   No other site is contacted and no behaviour of the page itself changes. */
const fs=require("fs"),path=require("path");
const FILES={
 base:["faq","graph-data","city-agents","city-motion-steps","city-tool-finding","city-sites","city-motion-fix","city-growth","city-dpr","city-stage","city-upgrade","city-ui","city-ledger","city-pipeline","city-labels","city-engine","city-dock","city-console","city-sim3d","visual/visual"],
 world:["world/primitives","world/math","world/shaders","world/layout","world/model","world/camera","world/recipes","world/renderer","world/cityapi","world/boot"],
 game:["city-api","world/game/v1api","world/game/tuning","world/game/kernel","world/game/panel","world/lots/sim","world/lots/layer"]};
const J=JSON.stringify,CLOSE="<"+"/script>";
const HEAD="<script>window.__lotsPerf=1;(function(){var q=location.search,B="+J(FILES.base)+",W="+J(FILES.world)+",G="+J(FILES.game)+",L=B.slice();if(/[?&](world|game)=on\\b/.test(q))L=L.concat(W);if(/[?&]game=on\\b/.test(q))L=L.concat(G);L.forEach(function(n){var l=document.createElement(\"link\");l.rel=\"preload\";l.as=\"script\";l.href=n+\".js\";document.head.appendChild(l);});})();"+CLOSE;
const BODY="<script>(function(){if(!/[?&]game=on\\b/.test(location.search))return;var d=document,t0=performance.now(),o=d.createElement(\"div\");o.id=\"lots-loading\";o.setAttribute(\"role\",\"status\");o.style.cssText=\"position:fixed;left:0;top:0;right:0;bottom:0;z-index:200000;display:flex;align-items:center;justify-content:center;background:#141826;color:#f2f4fa;font:600 16px system-ui,sans-serif\";o.textContent=\"Loading the city simulation...\";d.body.appendChild(o);var slow=setTimeout(function(){o.textContent=\"Still loading. If this stays, press F12 and look at the Console and Network tabs.\";},15000);addEventListener(\"load\",function(){clearTimeout(slow);if(o.parentNode)o.parentNode.removeChild(o);setTimeout(function(){var r=performance.getEntriesByType(\"resource\").filter(function(e){return e.initiatorType===\"script\"||e.initiatorType===\"link\"||e.initiatorType===\"css\";}),top=r.slice().sort(function(a,b){return b.duration-a.duration;}).slice(0,5).map(function(e){return {file:e.name.split(\"/\").slice(-3).join(\"/\"),ms:Math.round(e.duration),kb:Math.round((e.transferSize||0)/1024)};});console.info(\"[lots load] \"+Math.round(performance.now()-t0)+\" ms from body start; \"+r.length+\" scripts and styles; slowest:\",top);},0);});})();"+CLOSE;
function patch(html){
 if(html.indexOf("__lotsPerf")>=0&&html.indexOf("lots-loading")>=0)return {html:html,error:null,changed:false};
 const eol=html.indexOf("\r\n")>=0?"\r\n":"\n",h=html.indexOf("</head>"),b=/<body[^>]*>/i.exec(html);
 if(h<0)return {html:html,error:"no </head> found",changed:false};
 if(!b||b.index<h)return {html:html,error:"no <body> found after </head>",changed:false};
 let out=html.slice(0,h)+HEAD+eol+html.slice(h);const be=b.index+HEAD.length+eol.length+b[0].length;
 out=out.slice(0,be)+eol+BODY+out.slice(be);return {html:out,error:null,changed:true};}
if(require.main===module){
 const file=path.join(__dirname,"..","..","docs","index.html"),src=fs.readFileSync(file,"utf8"),r=patch(src);
 if(r.error){console.error("not patched: "+r.error);process.exit(1);}
 if(!r.changed)console.log("already patched, nothing to do");else{fs.writeFileSync(file,r.html);console.log("patched docs/index.html");}}
module.exports={patch:patch,HEAD:HEAD,BODY:BODY,FILES:FILES};
