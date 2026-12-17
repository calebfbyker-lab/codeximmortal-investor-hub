const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),os=require("os"),path=require("path"),vm=require("node:vm");
const P=require("./patch_v2_graph.js");
const ROOT=path.join(__dirname,"..","..");
const CA=path.join(ROOT,"docs","city-agents.js"),API=path.join(ROOT,"docs","world","cityapi.js");
function patchedApi(){const r=P.apply(fs.readFileSync(API,"utf8"),P.FILES[1]);assert.ok(r.ok,r.reason);return r.text;}
function load(text,self){const m={exports:{}},geo={box(){},boxT(){},quad(){},prism(){},lineSeg(){},lineBox(){}};
 vm.runInNewContext(text,{module:m,require:()=>geo,self:self,console:{warn(){}},Float32Array:Float32Array},{filename:"cityapi.patched.js"});return m.exports;}
test("both real files take the patch, a second run changes nothing, and --check writes nothing",()=>{
 const a=fs.readFileSync(CA,"utf8"),b=fs.readFileSync(API,"utf8");
 if(a.indexOf(P.MARK)>=0&&b.indexOf(P.MARK)>=0){const again=P.applyAll(ROOT);assert.equal(again.ok,true);assert.equal(again.would,false);return;}
 const chk=P.applyAll(ROOT,true);assert.ok(chk.ok,chk.reason);assert.equal(chk.wrote,false);assert.equal(fs.readFileSync(CA,"utf8"),a);assert.equal(fs.readFileSync(API,"utf8"),b);
 const ra=P.apply(a,P.FILES[0]),rb=P.apply(b,P.FILES[1]);assert.ok(ra.ok&&ra.changed,ra.reason);assert.ok(rb.ok&&rb.changed,rb.reason);
 assert.equal(ra.text.split("verts:function(){return V.length;},").length-1,1);assert.ok(ra.text.indexOf("graph:function(){return V;}")>0);
 assert.ok(rb.text.indexOf("self.__crx.graph")>0);assert.doesNotThrow(()=>new Function(ra.text));assert.doesNotThrow(()=>new Function(rb.text));
 const again=P.apply(ra.text,P.FILES[0]);assert.equal(again.changed,false);assert.equal(again.text,ra.text);});
test("a missing or duplicated anchor in either file refuses the whole patch and writes nothing",()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"v2g-"));fs.mkdirSync(path.join(tmp,"docs","world"),{recursive:true});
 const good=fs.readFileSync(CA,"utf8");fs.writeFileSync(path.join(tmp,"docs","city-agents.js"),good);fs.writeFileSync(path.join(tmp,"docs","world","cityapi.js"),"var x=1;");
 const res=P.applyAll(tmp);assert.equal(res.ok,false);assert.match(res.reason,/cityapi\.js: anchor not found/);assert.equal(fs.readFileSync(path.join(tmp,"docs","city-agents.js"),"utf8"),good,"nothing was written");
 const dup=P.FILES[0].edits[0].find;const r2=P.apply("a"+dup+"b"+dup,P.FILES[0]);assert.equal(r2.ok,false);assert.match(r2.reason,/found 2 times/);});
test("the accessors read the live road graph (crxBuild reassigns V) and call the city's own functions",()=>{
 const body="var V=[{x:0,z:0,a:[]}],CMAP={A:{id:'A'}};var calls=[];function crxNear(x,z){calls.push(['near',x,z]);return 7;}function crxPath(a,b){calls.push(['path',a,b]);return [[1,2]];}function crxWalk(a,dt){calls.push(['walk',a,dt]);return true;}"+
  "var o={"+P.ACC+"};V=[{x:0,z:0,a:[]},{x:1,z:1,a:[]},{x:2,z:2,a:[]}];return {o:o,calls:calls};";
 const r=new Function(body)();assert.equal(r.o.graph().length,3,"the accessor sees the reassigned V");
 assert.equal(r.o.near(3,4),7);assert.deepEqual(r.o.path(1,2),[[1,2]]);assert.equal(r.o.walk({x:0},0.1),true);assert.deepEqual(r.o.agent("A"),{id:"A"});assert.equal(r.o.agent("zz"),null);
 assert.deepEqual(r.calls,[["near",3,4],["path",1,2],["walk",{x:0},0.1]]);});
test("patched v2 frame(): every hook sees the same ctx with V, near, path, walk and agent from __crx; role stays null",()=>{
 const V=[{x:0,z:0,a:[]}],crx={graph:()=>V,near:()=>1,path:()=>[],walk:()=>true,agent:()=>({id:"A"})},self={__crx:crx};
 const A=load(patchedApi(),self),inst=A.create(),seen=[];
 inst.api.onFrame("one",c=>seen.push(c));inst.api.onFrame("two",c=>seen.push(c));inst.frame({tm:1,dt:.1});
 assert.equal(seen.length,2);assert.equal(seen[0],seen[1]);const c=seen[0];
 assert.equal(c.V,V);assert.equal(c.near,crx.near);assert.equal(c.path,crx.path);assert.equal(c.walk,crx.walk);assert.equal(c.agent,crx.agent);assert.equal(c.role(),null);
 V.push({x:1,z:1,a:[]});inst.frame({tm:2,dt:.1});assert.equal(seen[2].V.length,2,"the live graph is re-read every frame");});
test("without __crx, or with a throwing graph(), the ctx is exactly what it was before the patch",()=>{
 const run=(self)=>{const A=load(patchedApi(),self),inst=A.create();let c=null;inst.api.onFrame("x",x=>{c=x;});inst.frame({tm:0,dt:0});return c;};
 for(const self of [{},{__crx:{}},{__crx:{graph:()=>{throw new Error("boom");}}}]){const c=run(self);assert.equal(c.V,null);assert.equal(c.walk,null);assert.equal(c.path,null);assert.equal(c.near,null);assert.equal(c.agent(),null);}});
test("the patch tool uses no network, eval or storage",()=>{const t=fs.readFileSync(path.join(__dirname,"patch_v2_graph.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|localStorage|sessionStorage/.test(t));});
