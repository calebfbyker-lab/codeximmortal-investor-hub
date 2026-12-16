const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const P=require("./patch_hud_conflict.js");
const UI=path.join(__dirname,"..","..","docs","world","lots","ui"),HUD=path.join(UI,"hud.js");
function load(src){const m={exports:{}};vm.runInNewContext(src,{module:m,require:p=>require(path.join(UI,p)),console},{filename:"hud.patched.js"});return m.exports;}
const IDS=["campaign","rival","truce","fight","buildLab","buildMesh"];
test("the real hud.js takes the patch, and a second run changes nothing",()=>{
 const r=P.apply(fs.readFileSync(HUD,"utf8"));assert.ok(r.ok,r.reason);assert.ok(r.text.indexOf(P.MARK)>=0);
 const again=P.apply(r.text);assert.ok(again.ok);assert.equal(again.changed,false);assert.equal(again.text,r.text);});
test("each anchor is found exactly once (or the file is already patched)",()=>{
 const src=fs.readFileSync(HUD,"utf8");if(src.indexOf(P.MARK)>=0)return;
 P.EDITS.forEach(e=>{let n=0,i=src.indexOf(e.find);while(i>=0){n++;i=src.indexOf(e.find,i+e.find.length);}assert.equal(n,1,e.name+" appears "+n+" times");});});
test("the patched HUD still loads and exposes mount",()=>{
 const r=P.apply(fs.readFileSync(HUD,"utf8"));assert.ok(r.ok,r.reason);assert.equal(typeof load(r.text).mount,"function");});
test("the patched text lists the six conflict items, only with verbs on, and the menu opens with all of them",()=>{
 const t=P.apply(fs.readFileSync(HUD,"utf8")).text;
 ["Campaign","Rival","Truce","Fight","Weapon Lab","Watch Mesh"].forEach(l=>assert.ok(t.indexOf('"'+l+'"')>=0,l));
 assert.ok(t.indexOf("if(!verbsOn())return items;")>=0);assert.ok(t.indexOf('openMenu("City actions",allCity(s)')>=0);assert.ok(t.indexOf("function topVerb(s){var it=allCity(s)")>=0);
 assert.ok(t.indexOf("CONFLICT_IDS.indexOf(then.id)>=0")>=0);});
test("every conflict id is a real action in actions.js and has a place to go",()=>{
 const A=require("../../docs/world/game/actions.js"),E=require("../../docs/world/lots/errands.js");
 IDS.forEach(id=>{assert.ok(A.IDS.indexOf(id)>=0,id+" is not an action");assert.ok(E.VENUE_FOR[id],id+" has no venue");});});
test("the patch refuses when the verb patch has not been applied, and on a repeated anchor",()=>{
 const r=P.apply("nothing here");assert.equal(r.ok,false);assert.ok(/patch_hud_verbs/.test(r.reason));
 const a=P.EDITS[1].find;assert.equal(P.apply(a+"\n"+a).ok,false);});
test("the patch tool uses no network, eval or page access",()=>{
 const t=fs.readFileSync(path.join(__dirname,"patch_hud_conflict.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 assert.ok(!/fetch\(|XMLHttpRequest|require\("node:https?"\)|\beval\(|document\.|window\./.test(t));});
