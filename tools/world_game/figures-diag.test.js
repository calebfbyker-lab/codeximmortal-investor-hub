"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),os=require("os"),path=require("path"),vm=require("node:vm");
const P=require("./patch_figures_diag.js"),ROOT=path.join(__dirname,"..",".."),REAL=path.join(ROOT,"docs","city-agents.js");
const SRC=String.raw`var crxData=null,dyn0=dynScene,pick0=pick,select0=select,bl0=buildList;
function crxOn(){return CRX.length&&V.length&&(filter==="all"||filter==="commercial"||filter==="crx");}
dynScene=function(tm){var sv=null;if(typeof AMB!=="undefined"){sv=AMB;AMB=[];}
 try{dyn0(tm);}finally{if(sv)AMB=sv;}
 try{var dt=crxLast<0?0:Math.min(.1,tm-crxLast);crxLast=tm;if(!reduced)crxLogic(dt);
  if(crxOn()){crxDraw(tm);}
 }catch(e){}};
pick=function(mx,my){try{if(crxOn()){}}catch(e){}return pick0(mx,my);};
var GATE80=0,GATE81=0;
if(typeof welcome==="function"){welcome=function(){};}
window.__crx={count:function(){return CRX.length;},stats:function(){return {};}};
function resize(){`;
function world(o){const warns=[],ctx={window:{},console:{warn:m=>warns.push(m),info(){}},setTimeout:f=>0,CRX:o.crx||[],V:o.v||[],RUN:[],crxHand:2,crxBuilt:1,filter:o.filter||"all",reduced:false,crxLast:-1,AMB:[1,2,3],seen:-1,
 pick:()=>0,select:()=>0,buildList:()=>0,welcome:null,throwOnDraw:!!o.boom,crxLogic(){},crxDraw(){if(ctx.throwOnDraw)throw new Error("boom");}};
 ctx.window=ctx;ctx.dynScene=function(){ctx.seen=ctx.AMB.length;};
 ctx.__city={movers:()=>7,dynVerts:()=>1234.6};vm.createContext(ctx);vm.runInContext(P.patch(SRC).text+"\n}",ctx);return {ctx,warns};}
test("the three edits apply, once each, and a second run changes nothing",()=>{const a=P.patch(SRC);assert.equal(a.error,null);assert.equal(a.changed,true);assert.ok(a.text.indexOf(P.MARK)>=0);
 const b=P.patch(a.text);assert.equal(b.changed,false);assert.equal(b.text,a.text);});
test("outside the registry view the ambient walkers are kept; inside it they are blanked for the frame and restored after",()=>{
 const off=world({filter:"warlab",crx:[1],v:[1]});off.ctx.dynScene(0);assert.equal(off.ctx.seen,3,"filtered view keeps its walkers");
 const none=world({filter:"all",crx:[],v:[]});none.ctx.dynScene(0);assert.equal(none.ctx.seen,3,"registry not loaded keeps its walkers");
 const on=world({filter:"all",crx:[1],v:[1]});on.ctx.dynScene(0);assert.equal(on.ctx.seen,0,"registry figures replace the walkers");assert.equal(on.ctx.AMB.length,3,"restored after the frame");});
test("a drawing error is logged once and kept, and the frame carries on",()=>{
 const w=world({filter:"all",crx:[1],v:[1],boom:true});w.ctx.dynScene(0);w.ctx.dynScene(1);w.ctx.dynScene(2);
 assert.equal(w.warns.length,1);assert.ok(/boom/.test(w.warns[0]));assert.equal(w.ctx.__crxErr.message,"boom");});
test("__crxDiag reports the counts, the view, the upgrade layer and the first error",()=>{
 const w=world({filter:"all",crx:[1,2],v:[1,2,3],boom:true});w.ctx.dynScene(0);const d=w.ctx.__crxDiag();
 assert.deepEqual(JSON.parse(JSON.stringify(d)),{agents:2,graph:3,runs:0,handoffs:2,built:1,crxOn:true,filter:"all",reduced:false,movers:7,dynVerts:1235,drawError:"boom"});});
test("the anchors the other layers rely on are untouched",()=>{const t=P.patch(SRC).text;
 ["window.__crx={count:","var dt=crxLast<0?0:Math.min(.1,tm-crxLast);crxLast=tm;if(!reduced)crxLogic(dt);","function resize(){","pick=function(mx,my){try{if(crxOn())"].forEach(a=>assert.equal(t.split(a).length-1,1,a));});
test("a missing or repeated anchor refuses the whole patch and returns the text untouched",()=>{
 P.EDITS.forEach(e=>{const gone=SRC.replace(e.find,"XX");const a=P.patch(gone);assert.ok(/found 0 times/.test(a.error),e.name);assert.equal(a.text,gone);
  const twice=SRC+"\n"+e.find;const b=P.patch(twice);assert.ok(/found 2 times/.test(b.error),e.name);assert.equal(b.text,twice);});});
test("run() writes only docs/city-agents.js, and --check writes nothing",()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"fd-"));fs.mkdirSync(path.join(tmp,"docs"));const f=path.join(tmp,"docs","city-agents.js");fs.writeFileSync(f,SRC);
 let r=P.run(tmp,true);assert.equal(r.ok,true);assert.equal(r.changed,true);assert.equal(r.wrote,false);assert.equal(fs.readFileSync(f,"utf8"),SRC);
 r=P.run(tmp,false);assert.equal(r.wrote,true);assert.ok(fs.readFileSync(f,"utf8").indexOf(P.MARK)>=0);assert.deepEqual(fs.readdirSync(path.join(tmp,"docs")),["city-agents.js"]);
 assert.equal(P.run(tmp,false).changed,false);assert.equal(P.run(path.join(tmp,"nope"),false).ok,false);});
test("Windows line endings are kept",()=>{const r=P.patch(SRC.replace(/\n/g,"\r\n"));assert.equal(r.error,null);assert.ok(!/[^\r]\n/.test(r.text));});
test("on the real file: it takes the patch (or is already patched), parses, and keeps every anchor the motion layers need",{skip:!fs.existsSync(REAL)},()=>{
 const r=P.patch(fs.readFileSync(REAL,"utf8"));assert.equal(r.error,null,r.error);assert.doesNotThrow(()=>new Function(r.text));
 ["window.__crx={count:","function crxLogic(dt){","function crxSay(t){","var DC={};DISTRICTS.forEach(","function resize(){"].forEach(a=>assert.ok(r.text.indexOf(a)>=0,a));
 assert.equal(r.text.split("var dt=crxLast<0?0:Math.min(.1,tm-crxLast);crxLast=tm;if(!reduced)crxLogic(dt);").length-1,1);});
test("the tool uses no network, eval or storage",()=>{const t=fs.readFileSync(path.join(__dirname,"patch_figures_diag.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["eval(","fetch(","XMLHttpRequest","localStorage","http.","child_process"].forEach(w=>assert.ok(t.indexOf(w)<0,w));});
