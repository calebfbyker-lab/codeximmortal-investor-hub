const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const P=require("./patch_ledger_loader.js");
const FILE=path.join(__dirname,"..","..","docs","world","game","agents-wire.js");
test("the real agents-wire.js takes the patch, still parses, and a second run changes nothing",()=>{
 const r=P.apply(fs.readFileSync(FILE,"utf8"));assert.ok(r.ok,r.reason);assert.ok(r.text.indexOf("world/game/ledger.js")>=0);assert.doesNotThrow(()=>new Function(r.text));
 const again=P.apply(r.text);assert.equal(again.ok,true);assert.equal(again.changed,false);assert.equal(again.text,r.text);});
test("the anchor is found exactly once (or the file is already patched)",()=>{const s=fs.readFileSync(FILE,"utf8");if(s.indexOf("LOTS-LEDGER-LOADER")>=0)return;let n=0,i=s.indexOf(P.ANCHOR);while(i>=0){n++;i=s.indexOf(P.ANCHOR,i+P.ANCHOR.length);}assert.equal(n,1);});
test("the loader line adds a ledger script only with verbs and ledger on, and not twice",()=>{
 const run=(search,have)=>{const added=[],doc={body:{appendChild:e=>added.push(e.src)},createElement:()=>({})},root=have?{WorldGameLedger:{}}:{};
  const code='var search='+JSON.stringify(search)+',doc=__doc,root=__root;'+P.PUT.slice(P.PUT.indexOf("/* LOTS-LEDGER-LOADER */"));vm.runInNewContext(code,{__doc:doc,__root:root});return added;};
 assert.deepEqual(run("?game=on&agents=on&verbs=on&ledger=on",false),["world/game/ledger.js"]);assert.deepEqual(run("?game=on&agents=on&verbs=on",false),[]);assert.deepEqual(run("?game=on&agents=on&ledger=on",false),[]);assert.deepEqual(run("?game=on&agents=on&verbs=on&ledger=on",true),[]);});
test("without the verbs loader line the tool refuses",()=>{const r=P.apply("var a=1;");assert.equal(r.ok,false);assert.match(r.reason,/anchor not found/);});
