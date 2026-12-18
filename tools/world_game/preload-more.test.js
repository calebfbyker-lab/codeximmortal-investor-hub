"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),os=require("os"),path=require("path"),vm=require("node:vm");
const P=require("./patch_preload_more.js"),ROOT=path.join(__dirname,"..",".."),REAL=path.join(ROOT,"docs","index.html");
const HEAD=String.raw`<script>window.__lotsPerf=1;(function(){var q=location.search,B=["faq","graph-data","city-agents","city-motion-steps","city-tool-finding","city-sites","city-motion-fix","city-growth","city-dpr","city-stage","city-upgrade","city-ui","city-ledger","city-pipeline","city-labels","city-engine","city-dock","city-console","city-sim3d","visual/visual"],W=["world/primitives","world/math","world/shaders","world/layout","world/model","world/camera","world/recipes","world/renderer","world/cityapi","world/boot"],G=["city-api","world/game/v1api","world/game/tuning","world/game/kernel","world/game/persist","world/game/panel","world/game/select","world/lots/sim","world/lots/layer"],L=B.slice();if(/[?&](world|game)=on\b/.test(q))L=L.concat(W);if(/[?&]game=on\b/.test(q))L=L.concat(G);L.forEach(function(n){var l=document.createElement("link");l.rel="preload";l.as="script";l.href=n+".js";document.head.appendChild(l);});})();</script>`;
const PAGE="<!doctype html>\n<html><head><title>x</title>\n"+HEAD+"\n</head><body><script>document.write('<script src=\"world/boot.js\"></'+'script>');document.write('<script src=\"world/lots/layer.js\"></'+'script>');</script></body></html>\n";
function links(html,search){const m=/<script>(window\.__lotsPerf[\s\S]*?)<\/script>/.exec(html),out=[],ctx={window:{},location:{search},document:{createElement:t=>({tag:t}),head:{appendChild:l=>out.push(l.href)}}};vm.runInNewContext(m[1],ctx);return out;}
test("the three edits apply to the page the earlier tool made, and only inside the head script",()=>{
 const r=P.patch(PAGE);assert.equal(r.error,null);assert.equal(r.changed,true);
 assert.equal(r.html.replace(/<script>window\.__lotsPerf[\s\S]*?<\/script>/,""),PAGE.replace(/<script>window\.__lotsPerf[\s\S]*?<\/script>/,""),"nothing outside the head script changed");});
test("the browser now preloads city.js always, daynight for world or game, and the Lots scripts only for game, with no duplicates",()=>{
 const before=PAGE,after=P.patch(PAGE).html;
 const n0=links(before,""),n1=links(after,""),w0=links(before,"?world=on"),w1=links(after,"?world=on"),g0=links(before,"?game=on&world=on"),g1=links(after,"?game=on&world=on");
 assert.equal(n1.length,n0.length+1);assert.ok(n1.indexOf("city.js")>=0);
 assert.equal(w1.length,w0.length+2);assert.ok(w1.indexOf("world/lots/daynight.js")>=0);assert.equal(w1.indexOf("world/lots/nav.js"),-1,"game files stay out of a world-only page");
 assert.equal(g1.length,g0.length+12);P.ADDED.forEach(f=>assert.ok(g1.indexOf(f+".js")>=0,f));
 [n1,w1,g1].forEach(l=>{assert.equal(new Set(l).size,l.length,"no duplicates");l.forEach(h=>assert.ok(/^[a-z0-9\-\/]+\.js$/.test(h),h));});
 P.ADDED.forEach(f=>assert.ok(/^[a-z0-9\-\/]+$/.test(f)));});
test("running it twice changes nothing the second time",()=>{const a=P.patch(PAGE),b=P.patch(a.html);assert.equal(b.changed,false);assert.equal(b.html,a.html);assert.equal(b.error,null);});
test("a page without the earlier head script is refused and says what to run first",()=>{const r=P.patch("<html><head></head><body></body></html>");assert.ok(/patch_perf\.js/.test(r.error));assert.equal(r.changed,false);});
test("a missing or repeated anchor refuses the whole patch and returns the page untouched",()=>{
 P.EDITS.forEach(e=>{const gone=PAGE.replace(e.find,"XX");const a=P.patch(gone);assert.ok(/found 0 times/.test(a.error),e.name);assert.equal(a.html,gone);
  const twice=PAGE.replace("</body>",e.find+"</body>");const b=P.patch(twice);assert.ok(/found 2 times/.test(b.error),e.name);assert.equal(b.html,twice);});});
test("run() writes only docs/index.html, and --check writes nothing",()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"pre-"));fs.mkdirSync(path.join(tmp,"docs"));const f=path.join(tmp,"docs","index.html");fs.writeFileSync(f,PAGE);
 let r=P.run(tmp,true);assert.equal(r.ok,true);assert.equal(r.changed,true);assert.equal(r.wrote,false);assert.equal(fs.readFileSync(f,"utf8"),PAGE);
 r=P.run(tmp,false);assert.equal(r.wrote,true);assert.ok(fs.readFileSync(f,"utf8").indexOf(P.MARK)>=0);assert.deepEqual(fs.readdirSync(path.join(tmp,"docs")),["index.html"]);
 assert.equal(P.run(tmp,false).changed,false);assert.equal(P.run(path.join(tmp,"nope"),false).ok,false);});
test("Windows line endings elsewhere in the page are kept",()=>{const crlf=PAGE.replace(/\n/g,"\r\n"),r=P.patch(crlf);assert.equal(r.error,null);assert.ok(!/[^\r]\n/.test(r.html));});
test("on the real page: it takes the patch (or is already patched), and every added file exists",{skip:!fs.existsSync(REAL)||fs.readFileSync(REAL,"utf8").indexOf("__lotsPerf")<0},()=>{
 const src=fs.readFileSync(REAL,"utf8"),r=P.patch(src);assert.equal(r.error,null,r.error);
 P.ADDED.forEach(f=>assert.ok(fs.existsSync(path.join(ROOT,"docs",f+".js")),f+".js is missing"));
 const g=links(r.html,"?game=on&world=on");assert.equal(new Set(g).size,g.length);P.ADDED.forEach(f=>assert.ok(g.indexOf(f+".js")>=0,f));});
test("the tool uses no network, eval or storage",()=>{const t=fs.readFileSync(path.join(__dirname,"patch_preload_more.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");["eval(","fetch(","XMLHttpRequest","localStorage","http.","child_process"].forEach(w=>assert.ok(t.indexOf(w)<0,w));});
