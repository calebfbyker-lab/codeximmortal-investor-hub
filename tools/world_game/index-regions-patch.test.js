const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const P=require("./patch_index_regions.js");
const FILE=path.join(__dirname,"..","..","docs","index.html");
test("the real index.html takes the patch, a second run changes nothing, and the loader line parses",()=>{
 const src=fs.readFileSync(FILE,"utf8"),r=P.apply(src);if(src.indexOf(P.MARK)>=0){assert.equal(r.changed,false);return;}
 assert.ok(r.ok,r.reason);assert.ok(r.text.indexOf("world/lots/trails.js")>=0);assert.equal(r.text.split(P.NEW).length-1,2);assert.equal(r.text.split(P.OLD).length-1,0);
 const again=P.apply(r.text);assert.equal(again.ok,true);assert.equal(again.changed,false);assert.equal(again.text,r.text);assert.doesNotThrow(()=>new Function(P.PUT));});
test("the default-flags script adds regions and ledger on a plain game=on address, leaves regions=off alone, and does nothing with flags=manual or without game=on",()=>{
 const body=require("./patch_index_defaults.js").BODY.replace(P.OLD,P.NEW);
 const run=(search)=>{const calls=[],loc={search:search,pathname:"/p",hash:""},ctx={location:loc,URLSearchParams:URLSearchParams,history:{replaceState:(a,b,u)=>calls.push(u)}};vm.runInNewContext(body,ctx);return calls[0]||null;};
 const a=run("?game=on");assert.ok(/regions=on/.test(a)&&/ledger=on/.test(a)&&/agents=on/.test(a)&&/verbs=on/.test(a));
 const b=run("?game=on&regions=off");assert.ok(/regions=off/.test(b)&&/ledger=on/.test(b));assert.equal(run("?game=on&flags=manual"),null);assert.equal(run("?x=1"),null);});
test("the trails loader writes two script tags and nothing else",()=>{const out=[];const code=P.PUT.slice(P.ANCHOR.length).replace("/*"+P.MARK+"*/","");vm.runInNewContext(code,{document:{write:s=>out.push(s)},window:{}});
 assert.equal(out.length,2);assert.ok(/world\/lots\/trails\.js/.test(out[0]));assert.ok(/LotsTrails\.install/.test(out[1]));});
test("without the earlier default-flags patch, or without the transit line, the tool refuses and says why",()=>{const a=P.apply("var x=1;");assert.equal(a.ok,false);assert.match(a.reason,/patch_index_defaults/);
 const b=P.apply("a "+P.OLD+" b "+P.OLD);assert.equal(b.ok,false);assert.match(b.reason,/anchor not found/);});
test("the tool uses no network, eval or storage",()=>{const t=fs.readFileSync(path.join(__dirname,"patch_index_regions.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|localStorage|sessionStorage/.test(t));});
