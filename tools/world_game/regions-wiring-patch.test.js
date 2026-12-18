const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const P=require("./patch_regions_wiring.js");
const DOCS=path.join(__dirname,"..","..","docs"),LOTS=path.join(DOCS,"world","lots");
function texts(){const o={};P.FILES.forEach(f=>{o[f.file]=fs.readFileSync(path.join(DOCS,f.file),"utf8");});return o;}
function load(src){const m={exports:{}};vm.runInNewContext(src,{module:m,require:p=>require(path.join(LOTS,p)),console},{filename:"patched.js"});return m.exports;}
test("the three real files take the patch, and a second run changes nothing",()=>{
 const r=P.apply(texts());assert.ok(r.ok,r.reason);
 P.FILES.forEach(f=>assert.ok(r.files[f.file].text.indexOf("LOTS-REGIONS-WIRING")>=0,f.file));
 const t2={};P.FILES.forEach(f=>{t2[f.file]=r.files[f.file].text;});const again=P.apply(t2);assert.ok(again.ok);
 P.FILES.forEach(f=>{assert.equal(again.files[f.file].changed,false);assert.equal(again.files[f.file].text,t2[f.file]);});});
test("every anchor is found the stated number of times in the unpatched files",()=>{
 const tx=texts();P.FILES.forEach(f=>{const src=tx[f.file];if(src.indexOf("LOTS-REGIONS-WIRING")>=0)return;
  f.edits.forEach(e=>{let n=0,i=src.indexOf(e.find);while(i>=0){n++;i=src.indexOf(e.find,i+e.find.length);}assert.equal(n,e.count||1,f.file+": "+e.name);});});});
test("nothing is written when one file does not match",()=>{
 const tx=texts();tx["world/lots/errands.js"]="no anchors here";const r=P.apply(tx);assert.equal(r.ok,false);assert.ok(/errands\.js/.test(r.reason));});
test("the patched layer and errands still load",()=>{
 const r=P.apply(texts());assert.ok(r.ok,r.reason);
 assert.equal(typeof load(r.files["world/lots/layer.js"].text).create,"function");
 assert.equal(typeof load(r.files["world/lots/errands.js"].text).create,"function");});
test("layer without regions is unchanged: linear map, and posOf falls back to toWorld",()=>{
 const r=P.apply(texts()),Layer=load(r.files["world/lots/layer.js"].text),Old=require(path.join(LOTS,"layer.js"));
 const L=Layer.create({seed:7}),O=Old.create({seed:7}),s={px:10.5,py:20.5};
 assert.equal(JSON.stringify(L.toWorld(10.5,20.5)),JSON.stringify(O.toWorld(10.5,20.5)));assert.equal(JSON.stringify(L.posOf(s)),JSON.stringify(L.toWorld(10.5,20.5)));
 assert.deepEqual(L.posOf({px:1,py:1,xw:[7,9]}),[7,9]);assert.equal(L.regions(),null);});
test("with regions set, the map, the pads and the stamps follow them",()=>{
 const r=P.apply(texts()),Layer=load(r.files["world/lots/layer.js"].text),L=Layer.create({seed:7});
 const fake={placed:()=>true,toWorld:(x,y)=>[x+1000,y-1000],origin:()=>({x:0,z:0}),regions:[{id:"home0",kind:"home",tw:9,th:8},{id:"zone0",kind:"zone",tw:8,th:5}]};
 assert.equal(L.setRegions(fake),true);assert.deepEqual(L.toWorld(1,2),[1001,-998]);assert.equal(L.regions(),fake);
 const c={D:[],box(D){D.push(1);},prism(D){D.push(1);},tm:0};const n0=c.D.length;L.drawWorld(c);assert.ok(c.D.length>n0);
 const before=L.stamped();L.stamp([{x:0,z:0,w:5,d3:5}]);assert.ok(L.stamped()>=before);
 assert.equal(L.setRegions(null),false);assert.notDeepEqual(L.toWorld(1,2),[1001,-998]);});
test("the patched errands leave by the exit hook when one is given, and write the world position",()=>{
 const r=P.apply(texts()),t=r.files["world/lots/errands.js"].text;
 assert.ok(t.indexOf("exitFn=typeof o.exit===\"function\"")>=0);assert.ok(t.indexOf("s.xw=[x,z];")>=0);assert.ok(t.indexOf("delete s.errand;delete s.xw;")>=0);
 assert.ok(t.indexOf("T.exitFor(s)")>=0);});
test("the index loads regions and transit only inside the game block, after the errands install",()=>{
 const t=P.apply(texts()).files["index.html"].text,a=t.indexOf("LotsErrands.install(window)"),b=t.indexOf("world/lots/regions.js"),c=t.indexOf("LotsTransit.install(window)");
 assert.ok(a>0&&b>a&&c>b);});
test("the patch tool uses no network, eval or storage",()=>{
 const t=fs.readFileSync(path.join(__dirname,"patch_regions_wiring.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|localStorage|sessionStorage/.test(t));});
