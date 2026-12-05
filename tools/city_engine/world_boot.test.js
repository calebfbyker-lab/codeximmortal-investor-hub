"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const docs=path.join(__dirname,"..","..","docs"),dir=path.join(docs,"world");
const MODS=["primitives","math","shaders","layout","model","camera","recipes","renderer","boot"];
const html=fs.existsSync(path.join(docs,"index.html"))?fs.readFileSync(path.join(docs,"index.html"),"utf8"):"";
function strip(s){var o="",i=0,a,b;while((a=s.indexOf("/*",i))>=0){o+=s.slice(i,a);b=s.indexOf("*/",a+2);i=b<0?s.length:b+2;}return o+s.slice(i);}
test("every world module the page loader names exists",()=>{MODS.forEach(m=>assert.ok(fs.existsSync(path.join(dir,m+".js")),"missing docs/world/"+m+".js"));});
test("index.html loads the world modules only with ?world=on, in dependency order, after the sim layers and before visual.js",()=>{
 const s=html.indexOf("world=on"),a=html.lastIndexOf("<script>",s),b=html.indexOf("</script>",s)+9;
 assert.ok(s>0&&a>=0,"world loader not found");const line=html.slice(a,b);
 assert.ok(line.indexOf("document.write")>0&&line.indexOf("location.search")>0);
 let last=-1;MODS.forEach(m=>{const k=line.indexOf('"'+m+'"');assert.ok(k>last,"loader order: "+m);last=k;});
 const sim=html.indexOf('<script src="city-sim3d.js"></script>'),vis=html.indexOf('<script src="visual/visual.js"></script>');
 assert.ok(sim>=0&&a>sim&&vis>a,"loader must sit between city-sim3d.js and visual/visual.js");
 const srcs=[...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(x=>x[1]);assert.equal(srcs[srcs.length-1],"visual/visual.js");});
test("boot.js does nothing unless the address has ?world=on",()=>{
 const src=fs.readFileSync(path.join(dir,"boot.js"),"utf8"),i=src.indexOf("(function(){"),u=src.indexOf('"use strict";',i);
 assert.ok(i>=0&&u>i);const next=src.slice(u+13,u+13+80);
 assert.ok(next.indexOf("if(")>=0&&next.indexOf("world=on")>0&&next.indexOf("return;")>0,"the flag check must be the first statement");});
test("the world modules make no network call, run no eval and store nothing",()=>{
 const banned=["fetch(","XMLHttpRequest","eval(","new Function","innerHTML","localStorage","sessionStorage","WebSocket","sendBeacon"];
 MODS.forEach(m=>{const s=strip(fs.readFileSync(path.join(dir,m+".js"),"utf8"));banned.forEach(w=>assert.ok(s.indexOf(w)<0,m+".js uses "+w));});});
test("the world modules load without a browser (no top-level DOM use) except boot.js",()=>{
 MODS.filter(m=>m!=="boot").forEach(m=>{assert.doesNotThrow(()=>require(path.join(dir,m+".js")),m);});});
