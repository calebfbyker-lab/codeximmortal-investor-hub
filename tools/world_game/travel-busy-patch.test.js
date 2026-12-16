const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const P=require("./patch_travel_busy.js");
const DOCS=path.join(__dirname,"..","..","docs"),LOTS=path.join(DOCS,"world","lots");
function texts(){const o={};P.FILES.forEach(f=>{o[f.file]=fs.readFileSync(path.join(DOCS,f.file),"utf8");});return o;}
function load(src){const m={exports:{}};vm.runInNewContext(src,{module:m,require:p=>require(path.join(LOTS,p)),console},{filename:"patched.js"});return m.exports;}
test("the real files take the patch, and a second run changes nothing",()=>{
 const r=P.apply(texts());assert.ok(r.ok,r.reason);
 const t2={};P.FILES.forEach(f=>{t2[f.file]=r.files[f.file].text;assert.ok(t2[f.file].indexOf("LOTS-TRAVEL-FREE")>=0,f.file);});
 const again=P.apply(t2);assert.ok(again.ok);P.FILES.forEach(f=>{assert.equal(again.files[f.file].changed,false);assert.equal(again.files[f.file].text,t2[f.file]);});});
test("every anchor is found exactly once in the unpatched files",()=>{
 const tx=texts();P.FILES.forEach(f=>{const src=tx[f.file];if(src.indexOf("LOTS-TRAVEL-FREE")>=0)return;
  f.edits.forEach(e=>{let n=0,i=src.indexOf(e.find);while(i>=0){n++;i=src.indexOf(e.find,i+e.find.length);}assert.equal(n,1,f.file+": "+e.name);});});});
test("nothing is written when one file does not match, and the message says to run the wiring patch first",()=>{
 const tx=texts();tx["world/lots/errands.js"]="nothing";const r=P.apply(tx);assert.equal(r.ok,false);assert.ok(/patch_regions_wiring/.test(r.reason));});
test("the patched layer calls a travelling sim Travelling, a chatting one Chatting, an errand one On a city errand",()=>{
 const r=P.apply(texts()),Layer=load(r.files["world/lots/layer.js"].text),L=Layer.create({seed:7}),s=L.sim.simBy("S0");
 s.chat={with:null,transit:true};assert.equal(L.agent("S0").action,"Travelling");
 s.chat={with:"S1"};assert.equal(L.agent("S0").action,"Chatting");
 s.chat={with:null,errand:true};s.errand={};assert.equal(L.agent("S0").action,"On a city errand");});
test("the patched errands still load and carry the free hook",()=>{
 const r=P.apply(texts()),t=r.files["world/lots/errands.js"].text;
 assert.equal(typeof load(t).create,"function");
 assert.ok(t.indexOf("if(s.chat&&!(freeFn&&freeFn(s)))")>=0);assert.ok(t.indexOf("T.cancel(s)")>=0);});
test("the patch tool uses no network, eval or storage",()=>{
 const t=fs.readFileSync(path.join(__dirname,"patch_travel_busy.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|localStorage|sessionStorage/.test(t));});
