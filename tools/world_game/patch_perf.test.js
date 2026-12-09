"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path"),vm=require("vm");
const P=require("./patch_perf.js");
const PAGE=["<!doctype html>","<html><head><title>x</title></head><body>","<main>hello</main>","<script src=\"faq.js\"></script>","</body></html>"].join("\n");
const inner=s=>s.replace(/^<script>/,"").replace(/<\/script>$/,"");
function runHead(search){const links=[],ctx={window:{},location:{search},document:{createElement:t=>({tag:t}),head:{appendChild:l=>links.push(l)}}};vm.runInNewContext(inner(P.HEAD),ctx);return {links,ctx};}
function runBody(search){const added=[],timers=[],listeners={},logs=[],ctx={location:{search},performance:{now:()=>1000,getEntriesByType:()=>[{name:"http://h/world/boot.js",initiatorType:"script",duration:80,transferSize:2048},{name:"http://h/a/b.js",initiatorType:"script",duration:300,transferSize:0},{name:"http://h/img.png",initiatorType:"img",duration:900,transferSize:1}]},
 document:{createElement:t=>({tag:t,style:{},attrs:{},setAttribute(k,v){this.attrs[k]=v;},parentNode:null}),body:{appendChild(e){e.parentNode={removeChild(){e.removed=true;}};added.push(e);}}},
 setTimeout:(f,ms)=>{timers.push({f,ms});return timers.length;},clearTimeout:()=>{},addEventListener:(t,f)=>{listeners[t]=f;},console:{info:(...a)=>logs.push(a)}};
 vm.runInNewContext(inner(P.BODY),ctx);return {added,timers,listeners,logs};}
test("the head hints go directly before </head> and the loading screen directly after <body>, and nothing else changes",()=>{
 const r=P.patch(PAGE);assert.equal(r.error,null);assert.equal(r.changed,true);assert.ok(r.html.includes(P.HEAD+"\n</head>"));assert.ok(r.html.includes("<body>\n"+P.BODY));
 assert.equal(r.html.replace(P.HEAD+"\n","").replace("\n"+P.BODY,""),PAGE);});
test("running it twice changes nothing the second time",()=>{const a=P.patch(PAGE),b=P.patch(a.html);assert.equal(b.changed,false);assert.equal(b.html,a.html);assert.equal(b.error,null);});
test("Windows line endings are kept",()=>{const r=P.patch(PAGE.replace(/\n/g,"\r\n"));assert.equal(r.error,null);assert.ok(!/[^\r]\n/.test(r.html),"a bare LF was introduced");});
test("a page without </head> or without <body> after it is refused",()=>{
 assert.ok(/head/.test(P.patch("<html><body></body></html>").error));assert.ok(/body/.test(P.patch("<html><head></head></html>").error));assert.ok(/body/.test(P.patch("<body></body><head></head>").error));});
test("preload hints: always the static scripts, the world files only for world or game, the game files only for game",()=>{
 const n=P.FILES,none=runHead(""),world=runHead("?world=on"),game=runHead("?game=on&world=on");
 assert.equal(none.links.length,n.base.length);assert.equal(world.links.length,n.base.length+n.world.length);assert.equal(game.links.length,n.base.length+n.world.length+n.game.length);
 game.links.forEach(l=>{assert.equal(l.rel,"preload");assert.equal(l.as,"script");assert.ok(/^[a-z0-9\-\/]+\.js$/.test(l.href),l.href);});
 assert.equal(game.ctx.window.__lotsPerf,1);assert.equal(new Set(game.links.map(l=>l.href)).size,game.links.length,"no duplicates");});
test("every preloaded file exists in the repository",{skip:!fs.existsSync(path.join(__dirname,"..","..","docs","index.html"))},()=>{
 const docs=path.join(__dirname,"..","..","docs");[].concat(P.FILES.base,P.FILES.world,P.FILES.game).forEach(f=>assert.ok(fs.existsSync(path.join(docs,f+".js")),f+".js is missing"));});
test("loading screen: only with ?game=on, covers the page, goes away on load, and logs the five slowest files",()=>{
 assert.equal(runBody("").added.length,0);assert.equal(runBody("?world=on").added.length,0);
 const b=runBody("?game=on");assert.equal(b.added.length,1);const o=b.added[0];assert.equal(o.id,"lots-loading");assert.ok(/position:fixed/.test(o.style.cssText)&&/z-index:200000/.test(o.style.cssText));assert.equal(o.attrs.role,"status");assert.ok(/Loading/.test(o.textContent));
 const slow=b.timers.find(t=>t.ms===15000);assert.ok(slow,"a 15 second fallback message");slow.f();assert.ok(/F12/.test(o.textContent));
 b.listeners.load();assert.equal(o.removed,true);const after=b.timers.find(t=>t.ms===0);assert.ok(after);after.f();
 assert.equal(b.logs.length,1);assert.ok(/\[lots load\]/.test(b.logs[0][0]));const top=b.logs[0][1];assert.equal(top.length,2,"images are ignored");assert.equal(top[0].ms,300);assert.equal(top[1].file,"h/world/boot.js");});
test("the snippets load nothing from another site and use no eval, storage or network calls",()=>{
 const s=P.HEAD+P.BODY;assert.ok(!/https?:|\/\/[a-z]/i.test(s.replace(/<\/script>/g,"")));["eval(","fetch(","XMLHttpRequest","localStorage","sessionStorage","document.write","innerHTML"].forEach(w=>assert.ok(!s.includes(w),w));});
