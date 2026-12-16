const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const P=require("./patch_hud_verbs.js");
const UI=path.join(__dirname,"..","..","docs","world","lots","ui"),HUD=path.join(UI,"hud.js");
function load(src){const m={exports:{}};vm.runInNewContext(src,{module:m,require:p=>require(path.join(UI,p)),console},{filename:"hud.patched.js"});return m.exports;}
test("the real hud.js takes the patch, and a second run changes nothing",()=>{
 const src=fs.readFileSync(HUD,"utf8"),r=P.apply(src);assert.ok(r.ok,r.reason);
 assert.ok(r.text.indexOf(P.MARK)>=0);
 const again=P.apply(r.text);assert.ok(again.ok);assert.equal(again.changed,false);assert.equal(again.text,r.text);});
test("each anchor is found exactly once in the unpatched text (or the file is already patched)",()=>{
 const src=fs.readFileSync(HUD,"utf8");if(src.indexOf(P.MARK)>=0)return;
 P.EDITS.forEach(e=>{let n=0,i=src.indexOf(e.find);while(i>=0){n++;i=src.indexOf(e.find,i+e.find.length);}assert.equal(n,1,e.name+" appears "+n+" times");});});
test("the patched HUD still loads and exposes mount",()=>{
 const r=P.apply(fs.readFileSync(HUD,"utf8"));assert.ok(r.ok,r.reason);
 const api=load(r.text);assert.equal(typeof api.mount,"function");});
test("the patched text knows the ten verbs, the verb module switch and the verb tile",()=>{
 const t=P.apply(fs.readFileSync(HUD,"utf8")).text;
 ["gather","invest","train","build","renovate","create","ally","trade","compete","report"].forEach(v=>assert.ok(t.indexOf('["'+v+'","')>=0,v));
 assert.ok(t.indexOf("root.__verbs.active()&&root.WorldGameVerbs")>=0);assert.ok(t.indexOf("function topVerb(s)")>=0);assert.ok(t.indexOf("best city verb now")>=0);
 const VB=require("../../docs/world/game/verbs.js");
 assert.deepEqual(VB.IDS,["gather","invest","train","build","renovate","create","ally","trade","compete","report"]);
 const m=/var VERBS=\[(.*?)\];/.exec(t);assert.ok(m);const ids=[...m[1].matchAll(/\["(\w+)","/g)].map(x=>x[1]);assert.deepEqual(ids,VB.IDS);});
test("every verb has a place to go (errands VENUE_FOR)",()=>{
 const E=require("../../docs/world/lots/errands.js"),VB=require("../../docs/world/game/verbs.js");
 VB.IDS.forEach(v=>assert.ok(E.VENUE_FOR[v],v+" has no venue"));});
test("the patch refuses a missing anchor, a repeated anchor and text that would not parse",()=>{
 assert.equal(P.apply("nothing here").ok,false);
 const a=P.EDITS[1].find,two=a+"\n"+a;assert.equal(P.apply(two).ok,false);
 const bad=P.EDITS.map(e=>e.find).join("\n")+"\n}}}";assert.equal(P.apply(bad).ok,false);});
test("the patch tool uses no network, eval or page access",()=>{
 const t=fs.readFileSync(path.join(__dirname,"patch_hud_verbs.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 assert.ok(!/fetch\(|XMLHttpRequest|require\("node:https?"\)|\beval\(|document\.|window\./.test(t));});
