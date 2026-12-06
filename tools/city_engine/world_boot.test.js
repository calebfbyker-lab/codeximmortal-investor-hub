"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const docs=path.join(__dirname,"..","..","docs"),dir=path.join(docs,"world");
const PRE=["primitives","cityapi"],MAIN=["math","shaders","layout","model","camera","recipes","renderer","boot"],MODS=PRE.concat(MAIN);
const html=fs.existsSync(path.join(docs,"index.html"))?fs.readFileSync(path.join(docs,"index.html"),"utf8"):"";
function strip(s){var o="",i=0,a,b;while((a=s.indexOf("/*",i))>=0){o+=s.slice(i,a);b=s.indexOf("*/",a+2);i=b<0?s.length:b+2;}return o+s.slice(i);}
function loaders(){const out=[],mark="<script>if(/[?&]world=on";let i=-1;while((i=html.indexOf(mark,i+1))>=0)out.push(html.slice(i,html.indexOf("</script>",i)+9));return out;}
function names(line){return line.slice(line.indexOf('["')+1,line.indexOf('"]')+1).split(",").map(s=>s.split('"').join("").trim());}
test("every world module the page loaders name exists",()=>{MODS.forEach(m=>assert.ok(fs.existsSync(path.join(dir,m+".js")),"missing docs/world/"+m+".js"));});
test("index.html loads the world modules only with ?world=on: primitives and cityapi before city-sim3d.js, the rest after it, all before visual.js",()=>{
 const L=loaders();assert.equal(L.length,2,"expected exactly two world loaders");
 L.forEach(l=>{assert.ok(l.indexOf("document.write")>0&&l.indexOf("location.search")>0);});
 assert.deepEqual(names(L[0]),PRE);assert.deepEqual(names(L[1]),MAIN);
 const a=html.indexOf(L[0]),b=html.indexOf(L[1]),sim=html.indexOf('<script src="city-sim3d.js"></script>'),vis=html.indexOf('<script src="visual/visual.js"></script>');
 assert.ok(sim>0&&a>0&&a<sim&&sim<b&&b<vis,"loader order: cityapi before city-sim3d.js, boot after it, visual.js last");
 const srcs=[...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(x=>x[1]);assert.equal(srcs[srcs.length-1],"visual/visual.js");});
test("the preview button sends the page to ?world=on&sim3d=on and only shows in the classic view",()=>{
 const i=html.indexOf('id="world-try"')>=0?html.indexOf('id="world-try"'):html.indexOf('"world-try"');assert.ok(i>0,"button script missing");
 const s=html.lastIndexOf("<script>",i),e=html.indexOf("</script>",i),line=html.slice(s,e);
 assert.ok(line.indexOf('"world","on"')>0&&line.indexOf('"sim3d","on"')>0,"link must set world and sim3d");assert.ok(line.indexOf("if(!/[?&]world=on")>=0,"button only without the flag");});
test("boot.js does nothing unless the address has ?world=on",()=>{
 const src=fs.readFileSync(path.join(dir,"boot.js"),"utf8"),i=src.indexOf("(function(){"),u=src.indexOf('"use strict";',i);
 assert.ok(i>=0&&u>i);const next=src.slice(u+13,u+13+80);
 assert.ok(next.indexOf("if(")>=0&&next.indexOf("world=on")>0&&next.indexOf("return;")>0,"the flag check must be the first statement");});
test("the world modules make no network call, run no eval and store nothing",()=>{
 const banned=["fetch(","XMLHttpRequest","eval(","new Function","innerHTML","localStorage","sessionStorage","WebSocket","sendBeacon"];
 MODS.forEach(m=>{const s=strip(fs.readFileSync(path.join(dir,m+".js"),"utf8"));banned.forEach(w=>assert.ok(s.indexOf(w)<0,m+".js uses "+w));});});
test("the world modules load without a browser (no top-level DOM use) except boot.js",()=>{
 MODS.filter(m=>m!=="boot").forEach(m=>{assert.doesNotThrow(()=>require(path.join(dir,m+".js")),m);});});
