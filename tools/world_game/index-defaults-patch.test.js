const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const P=require("./patch_index_defaults.js");
const FILE=path.join(__dirname,"..","..","docs","index.html");
function run(search){const calls=[];const ctx={location:{search:search,pathname:"/codeximmortal-investor-hub/",hash:""},history:{replaceState:function(a,b,url){calls.push(url);}},URLSearchParams:URLSearchParams};vm.runInNewContext(P.BODY,ctx);return calls;}
test("the real index.html takes the patch, and a second run changes nothing",()=>{
 const r=P.apply(fs.readFileSync(FILE,"utf8"));assert.ok(r.ok,r.reason);assert.ok(r.text.indexOf(P.MARK)>=0);
 const again=P.apply(r.text);assert.ok(again.ok);assert.equal(again.changed,false);assert.equal(again.text,r.text);});
test("each anchor is found exactly once in the unpatched page (or the page is already patched)",()=>{
 const src=fs.readFileSync(FILE,"utf8");if(src.indexOf(P.MARK)>=0)return;
 P.EDITS.forEach(e=>{let n=0,i=src.indexOf(e.find);while(i>=0){n++;i=src.indexOf(e.find,i+e.find.length);}assert.equal(n,1,e.name+" appears "+n+" times");});});
test("the default-flags script runs before the first existing head script",()=>{
 const t=P.apply(fs.readFileSync(FILE,"utf8")).text,a=t.indexOf(P.MARK),b=t.indexOf("window.__lotsPerf=1;");
 assert.ok(a>=0&&b>a);assert.ok(t.indexOf("<script>",t.indexOf("</head>")>0?0:0)>=0);
 const head=t.slice(0,t.indexOf("</head>"));assert.ok(head.indexOf(P.MARK)>=0);});
test("plain game=on gets all five flags added and keeps the rest of the address",()=>{
 const c=run("?game=on&x=1");assert.equal(c.length,1);const u=new URLSearchParams(c[0].split("?")[1]);
 ["game","agents","gov","verbs","errands","bridge"].forEach(k=>assert.equal(u.get(k),"on",k));assert.equal(u.get("x"),"1");});
test("a flag the address already sets is left alone, and only the missing ones are added",()=>{
 const c=run("?game=on&agents=off&verbs=on");assert.equal(c.length,1);const u=new URLSearchParams(c[0].split("?")[1]);
 assert.equal(u.get("agents"),"off");assert.equal(u.get("verbs"),"on");assert.equal(u.get("gov"),"on");assert.equal(u.get("errands"),"on");assert.equal(u.get("bridge"),"on");});
test("flags=manual, no game flag, or all flags present change nothing",()=>{
 assert.equal(run("?game=on&flags=manual").length,0);assert.equal(run("").length,0);assert.equal(run("?world=on").length,0);
 assert.equal(run("?game=on&agents=on&gov=on&verbs=on&errands=on&bridge=on").length,0);});
test("leaving the game drops the seven default flags too (regions and ledger were added later)",()=>{
 const t=P.apply(fs.readFileSync(FILE,"utf8")).text;assert.ok(t.indexOf('["agents","gov","verbs","errands","bridge","regions","ledger"].forEach(function(k){u.delete(k);});')>=0);});
test("the patch tool uses no network, eval or storage",()=>{
 const t=fs.readFileSync(path.join(__dirname,"patch_index_defaults.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 assert.ok(!/fetch\(|XMLHttpRequest|require\("node:https?"\)|\beval\(|localStorage|sessionStorage/.test(t));});
