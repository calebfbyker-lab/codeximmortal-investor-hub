"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),os=require("os"),path=require("path");
const S=require("./selftrain.js");
function tmp(){return fs.mkdtempSync(path.join(os.tmpdir(),"st-"));}
function mkDeps(script){const D={fs:fs,cfg:{d:16,heads:2,layers:1,ffn:32},now:()=>1700000000000,
 train(cfg){const t=D.__q.shift();return {theta:Float64Array.from(t),info:{round:cfg.round,gens:cfg.gens}};},
 gate(theta,salt){const a=D.__g(theta,salt);return {adopt:a,wins:a?32:0,of:32,margin:a?.05:-1,checks:[{name:"stub",pass:a,detail:"stub"}]};}};
 D.__q=script.queue.slice();D.__g=script.gate;return D;}
test("pruning zeros the smallest weights and keeps the large ones",()=>{
 const t=S.prune([5,-4,3,-2,1],.4);assert.deepEqual(Array.from(t),[5,-4,3,0,0]);
 assert.deepEqual(Array.from(S.prune([5,-4,3,-2,1],0)),[5,-4,3,-2,1]);
 assert.deepEqual(Array.from(S.prune([5],.75)),[5],"k rounds down to zero on a short theta");});
test("quantization puts every weight on an 8-bit grid and keeps the max",()=>{
 const q=S.quantize([0.1,-0.3,0.7],8);assert.equal(q.maxAbs,0.7);
 [0.1,-0.3,0.7].forEach((v,i)=>{const g=q.theta[i]/q.step;assert.ok(Math.abs(g-Math.round(g))<1e-9,"weight "+i+" is on the grid");});
 assert.deepEqual(Array.from(S.quantize([0,0],8).theta),[0,0]);});
test("the compression ladder keeps the most compressed variant that still passes the gate",()=>{
 const all=mkDeps({queue:[],gate:()=>true});
 const b=S.compressBest(Float64Array.from([3,2,1]),all.gate,1);
 assert.equal(b.sparsity,.75);assert.equal(b.quant,true);assert.equal(b.ev.adopt,true);
 let calls=0;const none=mkDeps({queue:[],gate:()=>{calls++;return false;}});
 assert.equal(S.compressBest(Float64Array.from([3,2,1]),none.gate,1),null);
 assert.equal(calls,1,"a failing candidate rejects after a single gate run: no ladder");
 const onlyFirstPrune=mkDeps({queue:[],gate:(t)=>t.length===4&&t[0]===4&&t[1]===3&&t[2]===2});
 const p=S.compressBest(Float64Array.from([4,3,2,1]),onlyFirstPrune.gate,1);
 assert.equal(p.sparsity,.25);assert.equal(p.quant,false,"the unquantized 25% prune is the most compressed passing step");
 assert.deepEqual(Array.from(p.theta),[4,3,2,0]);});
test("the budget escalates round over round",()=>{
 const b1=S.budget(1,{gens:10,seeds:4,pop:16,distillGens:30}),b3=S.budget(3,{gens:10,seeds:4,pop:16,distillGens:30});
 assert.ok(b3.gens>b1.gens);assert.ok(b3.seeds>b1.seeds);assert.ok(b3.pop>b1.pop);assert.equal(b1.distillGens,30);assert.equal(b3.distillGens,0,"only the first round distils");});
test("the lineage chain refuses edited history or edited weights",()=>{
 const d=tmp(),file=path.join(d,"l.json");
 S.appendEntry(file,{kind:"adopt",at:1,round:1,theta:[1,2,3]});
 S.appendEntry(file,{kind:"adopt",at:2,round:2,theta:[4,5,6]});
 assert.equal(S.loadLineage(file).ok,true);
 const j=JSON.parse(fs.readFileSync(file,"utf8"));
 j.entries[0].theta[0]=99;fs.writeFileSync(file,JSON.stringify(j));
 assert.equal(S.loadLineage(file).ok,false);assert.match(S.loadLineage(file).why,/hash mismatch/);
 const j2=JSON.parse(fs.readFileSync(file,"utf8"));j2.entries[0].theta[0]=1;j2.entries[1].parent="genesis";fs.writeFileSync(file,JSON.stringify(j2));
 assert.match(S.loadLineage(file).why,/does not chain/);
 fs.writeFileSync(file,"{not json");assert.match(S.loadLineage(file).why,/unreadable/);
 assert.equal(S.loadLineage(path.join(d,"none.json")).entries.length,0);});
test("the loop adopts only gate-passing brains, writes the loader contract, and rolls back on regression",()=>{
 const d=tmp(),lin=path.join(d,"l.json"),br=path.join(d,"brain.json");
 const D=mkDeps({queue:[[1],[7],[42]],
  gate:(t,salt)=>salt>=1000?(t[0]===7):(t[0]===7||t[0]===42)});
 const rep=S.supervise(D,{lineage:lin,brain:br,rounds:3,gens:1,seeds:1,pop:2});
 assert.equal(rep.ok,true);assert.equal(rep.adoptions,2);assert.equal(rep.rejections,1);assert.equal(rep.rollbacks,1);
 const j=JSON.parse(fs.readFileSync(br,"utf8"));
 assert.equal(j.version,1);assert.equal(j.adopt,true);assert.equal(JSON.stringify(j.cfg),JSON.stringify(D.cfg));
 assert.equal(j.theta.length,1);assert.equal(j.theta[0],7,"after the round-3 regression the live brain is the round-2 one");
 const L=S.loadLineage(lin);assert.equal(L.ok,true);
 assert.deepEqual(L.entries.map(e=>e.kind),["reject","adopt","adopt","rollback"]);
 assert.equal(L.entries[3].from,L.entries.length-2);assert.equal(L.entries[3].to,1);
 assert.equal(S.lastAdopted(L.entries).idx,1,"a rolled-back entry is never the live one again");
 assert.equal(S.previousAdopted(L.entries,2).idx,1,"the entry before the rolled-back one");});
test("a rollback with no earlier brain writes adopt:false so the page keeps the utility AI",()=>{
 const d=tmp(),lin=path.join(d,"l.json"),br=path.join(d,"brain.json");
 const D=mkDeps({queue:[[7]],gate:(t,salt)=>salt<1000});
 const rep=S.supervise(D,{lineage:lin,brain:br,rounds:1,gens:1,seeds:1,pop:2});
 assert.equal(rep.adoptions,1);assert.equal(rep.rollbacks,1);
 const j=JSON.parse(fs.readFileSync(br,"utf8"));assert.equal(j.adopt,false,"not adopted: the loader refuses it and the utility AI stays in charge");
 const L=S.loadLineage(lin);assert.deepEqual(L.entries.map(e=>e.kind),["adopt","rollback"]);assert.equal(L.entries[1].to,null);});
test("quick mode runs the pipeline but adopts nothing",()=>{
 const d=tmp(),lin=path.join(d,"l.json"),br=path.join(d,"brain.json");
 const D=mkDeps({queue:[[7]],gate:()=>({adopt:true,wins:32,of:32,margin:.1,checks:[]})});
 const rep=S.supervise(D,{lineage:lin,brain:br,rounds:1,quick:true,gens:1,seeds:1,pop:2});
 assert.equal(rep.quick,true);assert.equal(rep.adoptions,0);assert.equal(fs.existsSync(br),false);
 assert.deepEqual(S.loadLineage(lin).entries.map(e=>e.kind),["reject"]);});
test("a second run continues the same chain and keeps it valid",()=>{
 const d=tmp(),lin=path.join(d,"l.json"),br=path.join(d,"brain.json");
 const A=mkDeps({queue:[[7]],gate:(t,salt)=>salt<1000});
 S.supervise(A,{lineage:lin,brain:br,rounds:1,gens:1,seeds:1,pop:2});
 const B=mkDeps({queue:[[42]],gate:()=>({adopt:true,wins:32,of:32,margin:.1,checks:[]})});
 const rep=S.supervise(B,{lineage:lin,brain:br,rounds:1,gens:1,seeds:1,pop:2});
 const L=S.loadLineage(lin);assert.equal(L.ok,true);assert.equal(L.entries.length,3);
 assert.equal(rep.adoptions,1);assert.equal(JSON.parse(fs.readFileSync(br,"utf8")).theta[0],42);
 assert.deepEqual(fs.readdirSync(d).filter(n=>n.endsWith(".tmp")),[]);});
test("the tool uses no network, eval or child process",()=>{
 const t=fs.readFileSync(path.join(__dirname,"selftrain.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["eval(","new Function","child_process","fetch(","XMLHttpRequest","localStorage","WebSocket","http.request","https.request"].forEach(w=>assert.ok(t.indexOf(w)<0,w));});
