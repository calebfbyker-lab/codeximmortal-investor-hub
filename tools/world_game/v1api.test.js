"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path"),vm=require("vm");
const V=require("../../docs/world/game/v1api.js"),SRC=path.join(__dirname,"../../docs/world/game/v1api.js");
const CITY='(function(){"use strict";var reduced=false,VP=new Float32Array(16),cw=800,ch=450;VP[0]=1;VP[5]=1;VP[10]=1;VP[15]=1;'+
 'function xf(m,x,y,z,w){return [m[0]*x+m[4]*y+m[8]*z+m[12]*w,m[1]*x+m[5]*y+m[9]*z+m[13]*w,m[2]*x+m[6]*y+m[10]*z+m[14]*w,m[3]*x+m[7]*y+m[11]*z+m[15]*w];}'+
 'function box(){}function boxT(){}function lineSeg(){}function flyTo(){}var D=[],DL=[],CH=[{role:{id:"r1"}}],calls=0;'+
 'function dynScene(tm){calls++;D.length=0;DL.length=0;}\n'+V.ANCHOR+'\nwindow.__test={step:function(t){dynScene(t);},calls:function(){return calls;}};})();';
function run(text,api,warn){const w={CityAPI:api,console:{warn:warn||function(){}}};w.window=w;vm.runInNewContext(text,w);return w;}

test("the hook is inserted once, after the camera line, and the text still parses",function(){
  const r=V.patch(CITY);assert.equal(r.ok,true);assert.equal(r.text.split("var dynCityApi=dynScene;").length-1,1);
  assert.ok(r.text.indexOf(V.ANCHOR)<r.text.indexOf("var dynCityApi"));new Function(r.text);});
test("without the anchor, or with it twice, the text is returned unchanged",function(){
  const none=V.patch("var x=1;"),twice=V.patch(CITY+"\n"+V.ANCHOR);
  assert.equal(none.ok,false);assert.equal(none.text,"var x=1;");assert.equal(twice.ok,false);assert.equal(twice.text,CITY+"\n"+V.ANCHOR);});
test("each frame still runs the original dynScene and also calls CityAPI._frame with a full context",function(){
  const seen=[],api={_frame:function(c){seen.push(c);}},w=run(V.patch(CITY).text,api);
  w.__test.step(1.5);w.__test.step(2);assert.equal(w.__test.calls(),2);assert.equal(seen.length,2);
  const c=seen[0];assert.equal(c.tm,1.5);assert.ok(Array.isArray(c.D)&&Array.isArray(c.DL));["box","boxT","lineSeg","proj","fly","agent","role"].forEach(k=>assert.equal(typeof c[k],"function",k));
  assert.equal(c.quad,null);assert.equal(c.walk,null);assert.equal(c.reduced,false);
  const p=c.proj(0,0,0);assert.equal(p[0],400);assert.equal(p[1],225);assert.equal(c.role("r1").role.id,"r1");assert.equal(c.agent("x"),null);});
test("with no CityAPI the frame still runs and nothing breaks; a throwing hook is warned once",function(){
  const w=run(V.patch(CITY).text,undefined);w.__test.step(1);assert.equal(w.__test.calls(),1);
  let warns=0;const ww=run(V.patch(CITY).text,{_frame(){throw new Error("boom");}},function(){warns++;});ww.__test.step(1);ww.__test.step(2);
  assert.equal(ww.__test.calls(),2);assert.equal(warns,1);});
test("install only wraps fetch with ?game=on, and only changes city.js",async function(){
  const calls=[],real=function(u){calls.push(u);return Promise.resolve({ok:true,text:()=>Promise.resolve(u==="city.js"?CITY:"other")});};
  global.Response=function(t,o){this.t=t;this.o=o;};
  const off={location:{search:"?world=on"},fetch:real};V.install(off);assert.equal(off.fetch,real);
  const on={location:{search:"?game=on"},fetch:real};V.install(on);assert.notEqual(on.fetch,real);
  const r=await on.fetch("city.js");assert.ok(r.t.indexOf("var dynCityApi")>0);assert.equal(on.__v1api.patched,true);
  const o2=await on.fetch("other.json");assert.equal(o2.ok,true);assert.deepEqual(calls,["city.js","other.json"]);
  const miss={location:{search:"?game=on"},fetch:()=>Promise.resolve({ok:true,text:()=>Promise.resolve("var y=2;")})};V.install(miss);
  const r2=await miss.fetch("city.js");assert.equal(r2.t,"var y=2;");assert.equal(miss.__v1api.patched,false);});
test("the source uses no innerHTML, eval or storage",function(){
  const src=fs.readFileSync(SRC,"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  ["innerHTML","eval(","localStorage","sessionStorage","XMLHttpRequest","document.write"].forEach(w=>assert.ok(!src.includes(w),w));});
