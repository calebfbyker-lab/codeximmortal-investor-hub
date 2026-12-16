const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const P=require("./patch_travel_label.js");
const LOTS=path.join(__dirname,"..","..","docs","world","lots"),FILE=path.join(LOTS,"layer.js");
function load(src){const m={exports:{}};vm.runInNewContext(src,{module:m,require:p=>require(path.join(LOTS,p)),console},{filename:"patched.js"});return m.exports;}
test("the real layer takes the patch, and a second run changes nothing",()=>{
 const r=P.apply(fs.readFileSync(FILE,"utf8"));assert.ok(r.ok,r.reason);assert.ok(r.text.indexOf("LOTS-TRAVEL-LABEL")>=0);
 const again=P.apply(r.text);assert.ok(again.ok);assert.equal(again.changed,false);assert.equal(again.text,r.text);});
test("each anchor is found exactly once (or the file is already patched)",()=>{
 const src=fs.readFileSync(FILE,"utf8");if(src.indexOf("LOTS-TRAVEL-LABEL")>=0)return;
 P.EDITS.forEach(e=>{let n=0,i=src.indexOf(e.find);while(i>=0){n++;i=src.indexOf(e.find,i+e.find.length);}assert.equal(n,1,e.name);});});
test("without the travel patch the tool refuses and says so",()=>{
 const r=P.apply("function actLabel(s){if(s.chat)return 1;}");assert.equal(r.ok,false);assert.ok(/patch_travel_busy/.test(r.reason));});
test("a travelling sim's label names the place and the minutes left, a waiting sim says Leaving, an old trip says Travelling",()=>{
 const r=P.apply(fs.readFileSync(FILE,"utf8")),Layer=load(r.text),L=Layer.create({seed:7}),s=L.sim.simBy("S0");
 s.chat={with:null,transit:true};s.tr={name:"Research Lab",eta:11.2,hold:0};assert.equal(L.agent("S0").action,"Travelling to Research Lab \u00b7 12 min");
 s.tr={name:"Research Lab",eta:23.4,hold:20};assert.equal(L.agent("S0").action,"Leaving for Research Lab \u00b7 24 min");
 delete s.tr;assert.equal(L.agent("S0").action,"Travelling");s.chat={with:"S1"};assert.equal(L.agent("S0").action,"Chatting");});
test("the patch tool uses no network, eval or storage",()=>{
 const t=fs.readFileSync(path.join(__dirname,"patch_travel_label.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|localStorage|sessionStorage/.test(t));});
