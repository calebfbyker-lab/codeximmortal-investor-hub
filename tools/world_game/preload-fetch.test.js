"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),os=require("os"),path=require("path"),vm=require("node:vm");
const P=require("./patch_preload_fetch.js"),More=require("./patch_preload_more.js"),ROOT=path.join(__dirname,"..",".."),REAL=path.join(ROOT,"docs","index.html");
const HEAD=String.raw`<script>window.__lotsPerf=1;(function(){var q=location.search,B=["faq","graph-data","city-agents","city-motion-steps","city-tool-finding","city-sites","city-motion-fix","city-growth","city-dpr","city-stage","city-upgrade","city-ui","city-ledger","city-pipeline","city-labels","city-engine","city-dock","city-console","city-sim3d","visual/visual","city"],W=["world/primitives","world/math","world/shaders","world/layout","world/model","world/camera","world/recipes","world/renderer","world/cityapi","world/boot","world/lots/daynight"],G=["city-api","world/game/v1api","world/game/tuning","world/game/kernel","world/game/persist","world/game/panel","world/game/select","world/lots/sim","world/lots/layer","world/lots/nav","world/lots/city-link","world/lots/errands","world/lots/regions","world/lots/transit","world/lots/trails","world/net/gateway","world/lots/ui/ui-core","world/lots/ui/icons","world/lots/ui/hud"],L=B.slice();if(/[?&](world|game)=on\b/.test(q))L=L.concat(W);if(/[?&]game=on\b/.test(q))L=L.concat(G);L.forEach(function(n){var l=document.createElement("link");l.rel="preload";l.as="script";l.href=n+".js";document.head.appendChild(l);});})();</script>`;
const PAGE="<!doctype html>\n<html><head><title>x</title>\n"+HEAD+"\n</head><body><script>document.write('<script src=\"city.js\"></'+'script>');</script></body></html>\n";
function links(html,search){const m=/<script>(window\.__lotsPerf[\s\S]*?)<\/script>/.exec(html),out=[],ctx={window:{},location:{search},document:{createElement:t=>({tag:t}),head:{appendChild:l=>out.push(l)}}};vm.runInNewContext(m[1],ctx);return out;}
const SEARCHES=["","?world=on","?game=on&world=on"];
test("the two edits apply to the page the earlier tools made, and only inside the head script",()=>{
 const r=P.patch(PAGE);assert.equal(r.error,null);assert.equal(r.changed,true);
 const strip=h=>h.replace(/<script>window\.__lotsPerf[\s\S]*?<\/script>/,"");assert.equal(strip(r.html),strip(PAGE),"nothing outside the head script changed");});
test("city.js is preloaded once, as a fetch with same-origin credentials, and never as a script; every other hint is unchanged and in the same order",()=>{
 const after=P.patch(PAGE).html;
 SEARCHES.forEach(s=>{const a=links(PAGE,s),b=links(after,s),c=b.filter(l=>l.href==="city.js");
  assert.equal(b.length,a.length,"same number of hints for "+JSON.stringify(s));assert.equal(c.length,1);
  assert.equal(c[0].rel,"preload");assert.equal(c[0].as,"fetch");assert.equal(c[0].crossOrigin,"anonymous");
  const rest=b.filter(l=>l.href!=="city.js"),was=a.filter(l=>l.href!=="city.js");
  assert.deepEqual(rest.map(l=>l.href),was.map(l=>l.href));rest.forEach(l=>{assert.equal(l.rel,"preload");assert.equal(l.as,"script");});
  assert.equal(new Set(b.map(l=>l.href)).size,b.length,"no duplicates");});});
test("running it twice changes nothing the second time",()=>{const a=P.patch(PAGE),b=P.patch(a.html);assert.equal(b.changed,false);assert.equal(b.html,a.html);assert.equal(b.error,null);});
test("the earlier preload tool is still a no-op on the patched page",()=>{const a=P.patch(PAGE),m=More.patch(a.html);assert.equal(m.error,null);assert.equal(m.changed,false);assert.equal(m.html,a.html);});
test("a page without the head script is refused and says what to run first",()=>{const r=P.patch("<html><head></head><body></body></html>");assert.ok(/patch_perf\.js/.test(r.error));assert.equal(r.changed,false);});
test("a page whose list has no city.js yet is refused and says to run the preload tool first",()=>{
 const r=P.patch(PAGE.replace(',"city"],W=[','],W=['));assert.ok(/patch_preload_more/.test(r.error),r.error);assert.equal(r.changed,false);});
test("a missing or repeated anchor refuses the whole patch and returns the page untouched",()=>{
 P.EDITS.forEach(e=>{const gone=PAGE.replace(e.find,"XX");const a=P.patch(gone);assert.ok(/found 0 times/.test(a.error),e.name);assert.equal(a.html,gone);
  const twice=PAGE.replace("</body>",e.find+"</body>");const b=P.patch(twice);assert.ok(/found 2 times/.test(b.error),e.name);assert.equal(b.html,twice);});});
test("run() writes only docs/index.html, and --check writes nothing",()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"pf-"));fs.mkdirSync(path.join(tmp,"docs"));const f=path.join(tmp,"docs","index.html");fs.writeFileSync(f,PAGE);
 let r=P.run(tmp,true);assert.equal(r.ok,true);assert.equal(r.changed,true);assert.equal(r.wrote,false);assert.equal(fs.readFileSync(f,"utf8"),PAGE);
 r=P.run(tmp,false);assert.equal(r.wrote,true);assert.ok(fs.readFileSync(f,"utf8").indexOf(P.MARK)>=0);assert.deepEqual(fs.readdirSync(path.join(tmp,"docs")),["index.html"]);
 assert.equal(P.run(tmp,false).changed,false);assert.equal(P.run(path.join(tmp,"nope"),false).ok,false);});
test("Windows line endings elsewhere in the page are kept",()=>{const crlf=PAGE.replace(/\n/g,"\r\n"),r=P.patch(crlf);assert.equal(r.error,null);assert.ok(!/[^\r]\n/.test(r.html));});
test("on the real page: it takes the patch (or is already patched), city.js is hinted once as a fetch, and the earlier preload tool stays a no-op",{skip:!fs.existsSync(REAL)||fs.readFileSync(REAL,"utf8").indexOf("__lotsPerf")<0},()=>{
 const r=P.patch(fs.readFileSync(REAL,"utf8"));assert.equal(r.error,null,r.error);
 SEARCHES.forEach(s=>{const b=links(r.html,s),c=b.filter(l=>l.href==="city.js");assert.equal(c.length,1,"city.js once for "+JSON.stringify(s));assert.equal(c[0].as,"fetch");assert.equal(new Set(b.map(l=>l.href)).size,b.length);});
 const g=links(r.html,"?game=on&world=on").map(l=>l.href);More.ADDED.forEach(f=>assert.ok(g.indexOf(f+".js")>=0,f));
 const m=More.patch(r.html);assert.equal(m.error,null);assert.equal(m.changed,false);});
test("the tool uses no network, eval or storage",()=>{const t=fs.readFileSync(path.join(__dirname,"patch_preload_fetch.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["eval(","fetch(","XMLHttpRequest","localStorage","http.","child_process"].forEach(w=>assert.ok(t.indexOf(w)<0,w));});
