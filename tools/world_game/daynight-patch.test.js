const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const P=require("./patch_daynight.js");
const ROOT=path.join(__dirname,"..","..");
const RD=path.join(ROOT,"docs","world","renderer.js"),SH=path.join(ROOT,"docs","world","shaders.js"),IX=path.join(ROOT,"docs","index.html");
test("all three real files take the patch, a second run changes nothing, and the patched renderer still parses",()=>{
 const before={r:fs.readFileSync(RD,"utf8"),s:fs.readFileSync(SH,"utf8"),i:fs.readFileSync(IX,"utf8")};
 const res=P.applyAll(ROOT);
 if(before.r.indexOf("LOTS-DAYNIGHT")>=0){assert.equal(res.ok,true);assert.equal(res.wrote,false);return;}
 assert.ok(res.ok,res.reason);assert.equal(res.wrote,true);
 const r2=fs.readFileSync(RD,"utf8"),s2=fs.readFileSync(SH,"utf8"),i2=fs.readFileSync(IX,"utf8");
 assert.ok(r2.indexOf("WorldLotsEnv")>0&&r2.indexOf("gl.uniform3fv(uK.uFog,fog)")>0);
 assert.equal(r2.split("gl.uniform3fv(uK.uSun,sun);").length-1,1);assert.equal(r2.split("gl.uniform3fv(uS.uSun,sun);").length-1,1);
 assert.equal(r2.split("gl.uniform3fv(uS.uFog,fog);").length-1,1);assert.ok(r2.indexOf("uFog\",\"uT\"]")>0);
 assert.ok(s2.indexOf("uniform vec3 uSun,uFog;")>0&&s2.indexOf("float dl=smoothstep(-.12,.18,S.y)")>0);
 assert.ok(i2.indexOf("world/lots/daynight.js")>0&&i2.indexOf("LotsDayNight.install(window)")>0);
 assert.ok(i2.indexOf("world/boot.js")>0&&i2.indexOf("LOTS-DAYNIGHT-LOADER")>i2.indexOf("world/boot.js"),"the loader sits after boot.js inside the world block");
 assert.doesNotThrow(()=>new Function(r2));assert.doesNotThrow(()=>new Function(s2));
 const again=P.applyAll(ROOT);assert.equal(again.ok,true);assert.equal(again.wrote,false);
 assert.equal(fs.readFileSync(RD,"utf8"),r2);
 fs.writeFileSync(RD,before.r);fs.writeFileSync(SH,before.s);fs.writeFileSync(IX,before.i);});
test("a missing anchor in any one file refuses the whole patch and writes nothing",()=>{
 const tmp=fs.mkdtempSync(path.join(require("os").tmpdir(),"dn-"));
 fs.mkdirSync(path.join(tmp,"docs","world"),{recursive:true});
 fs.writeFileSync(path.join(tmp,"docs","world","renderer.js"),"var x=1;");
 fs.copyFileSync(SH,path.join(tmp,"docs","world","shaders.js"));fs.copyFileSync(IX,path.join(tmp,"docs","index.html"));
 const res=P.applyAll(tmp);assert.equal(res.ok,false);assert.match(res.reason,/renderer\.js: anchor not found/);
 assert.equal(fs.readFileSync(path.join(tmp,"docs","world","shaders.js"),"utf8"),fs.readFileSync(SH,"utf8"),"nothing was written");
 assert.equal(fs.readFileSync(path.join(tmp,"docs","index.html"),"utf8"),fs.readFileSync(IX,"utf8"));});
test("the day/night module and the patch agree on the contract: fog arrays of length 3 and the noon default",()=>{
 const D=require("../../docs/world/lots/daynight.js");const e=D.env(.5);
 assert.equal(e.fog.length,3);assert.deepEqual(e.fog,D.DAY);
 const r=fs.readFileSync(RD,"utf8");
 if(r.indexOf("LOTS-DAYNIGHT")>=0)assert.ok(/E\.fog&&E\.fog\.length===3/.test(r),"the renderer only accepts length-3 fog");});
test("the patch tool uses no network, eval or storage",()=>{const t=fs.readFileSync(path.join(__dirname,"patch_daynight.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|localStorage|sessionStorage/.test(t));});
