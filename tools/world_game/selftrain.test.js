"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),os=require("os"),path=require("path");
const S=require("./selftrain.js"),T=require("./train_brain.js");
const Sim=require("../../docs/world/lots/sim.js"),Brain=require("../../docs/world/lots/brain.js"),LR=require("./lib_rollout.js");
LR.need(Sim);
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
test("the compression ladder keeps the most compressed variant that still passes the gate",async()=>{
 const all=mkDeps({queue:[],gate:()=>true});
 const b=await S.compressBest(Float64Array.from([3,2,1]),all.gate,1);
 assert.equal(b.sparsity,.75);assert.equal(b.quant,true);assert.equal(b.ev.adopt,true);
 let calls=0;const none=mkDeps({queue:[],gate:()=>{calls++;return false;}});
 const nb=await S.compressBest(Float64Array.from([3,2,1]),none.gate,1);
 assert.equal(nb.ev.adopt,false,"the failing gate result is kept, not thrown away");
 assert.deepEqual(Array.from(nb.theta),[3,2,1]);
 assert.equal(calls,1,"a failing candidate rejects after a single gate run: no ladder");
 const onlyFirstPrune=mkDeps({queue:[],gate:(t)=>t.length===4&&t[0]===4&&t[1]===3&&t[2]===2});
 const p=await S.compressBest(Float64Array.from([4,3,2,1]),onlyFirstPrune.gate,1);
 assert.equal(p.sparsity,.25);assert.equal(p.quant,false,"the unquantized 25% prune is the most compressed passing step");
 assert.deepEqual(Array.from(p.theta),[4,3,2,0]);});
test("the budget escalates round over round",()=>{
 const b1=S.budget(1,{gens:10,seeds:4,pop:8,distillGens:30,dagger:2,daggerSamples:500,localGens:3}),b3=S.budget(3,{gens:10,seeds:4,pop:8,distillGens:30,dagger:2,daggerSamples:500,localGens:3});
 assert.ok(b3.gens>b1.gens);assert.ok(b3.seeds>b1.seeds);assert.ok(b3.pop>b1.pop);assert.equal(b1.distillGens,30);assert.equal(b3.distillGens,0,"only the first round distils");
 assert.equal(b3.dagger,2,"every round gets fresh corrective DAgger data");});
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
test("the loop adopts only gate-passing brains, writes the loader contract, and rolls back on regression",async()=>{
 const d=tmp(),lin=path.join(d,"l.json"),br=path.join(d,"brain.json");
 const D=mkDeps({queue:[[1],[7],[42]],
  gate:(t,salt)=>salt>=1000?(t[0]===7):(t[0]===7||t[0]===42)});
 const rep=await S.supervise(D,{lineage:lin,brain:br,rounds:3,gens:1,seeds:1,pop:2});
 assert.equal(rep.ok,true);assert.equal(rep.adoptions,2);assert.equal(rep.rejections,1);assert.equal(rep.rollbacks,1);
 const j=JSON.parse(fs.readFileSync(br,"utf8"));
 assert.equal(j.version,1);assert.equal(j.adopt,true);assert.equal(JSON.stringify(j.cfg),JSON.stringify(D.cfg));
 assert.equal(j.theta.length,1);assert.equal(j.theta[0],7,"after the round-3 regression the live brain is the round-2 one");
 const L=S.loadLineage(lin);assert.equal(L.ok,true);
 assert.deepEqual(L.entries.map(e=>e.kind),["reject","adopt","adopt","rollback"]);
 assert.equal(L.entries[3].from,L.entries.length-2);assert.equal(L.entries[3].to,1);
 assert.equal(S.lastAdopted(L.entries).idx,1,"a rolled-back entry is never the live one again");
 assert.equal(S.previousAdopted(L.entries,2).idx,1,"the entry before the rolled-back one");});
test("a rollback with no earlier brain writes adopt:false so the page keeps the utility AI",async()=>{
 const d=tmp(),lin=path.join(d,"l.json"),br=path.join(d,"brain.json");
 const D=mkDeps({queue:[[7]],gate:(t,salt)=>salt<1000});
 const rep=await S.supervise(D,{lineage:lin,brain:br,rounds:1,gens:1,seeds:1,pop:2});
 assert.equal(rep.adoptions,1);assert.equal(rep.rollbacks,1);
 const j=JSON.parse(fs.readFileSync(br,"utf8"));assert.equal(j.adopt,false,"not adopted: the loader refuses it and the utility AI stays in charge");
 const L=S.loadLineage(lin);assert.deepEqual(L.entries.map(e=>e.kind),["adopt","rollback"]);assert.equal(L.entries[1].to,null);});
test("quick mode runs the pipeline but adopts nothing",async()=>{
 const d=tmp(),lin=path.join(d,"l.json"),br=path.join(d,"brain.json");
 const D=mkDeps({queue:[[7]],gate:()=>({adopt:true,wins:32,of:32,margin:.1,checks:[]})});
 const rep=await S.supervise(D,{lineage:lin,brain:br,rounds:1,quick:true,gens:1,seeds:1,pop:2});
 assert.equal(rep.quick,true);assert.equal(rep.adoptions,0);assert.equal(fs.existsSync(br),false);
 assert.deepEqual(S.loadLineage(lin).entries.map(e=>e.kind),["reject"]);});
test("a second run continues the same chain and keeps it valid",async()=>{
 const d=tmp(),lin=path.join(d,"l.json"),br=path.join(d,"brain.json");
 const A=mkDeps({queue:[[7]],gate:(t,salt)=>salt<1000});
 await S.supervise(A,{lineage:lin,brain:br,rounds:1,gens:1,seeds:1,pop:2});
 const B=mkDeps({queue:[[42]],gate:()=>({adopt:true,wins:32,of:32,margin:.1,checks:[]})});
 const rep=await S.supervise(B,{lineage:lin,brain:br,rounds:1,gens:1,seeds:1,pop:2});
 const L=S.loadLineage(lin);assert.equal(L.ok,true);assert.equal(L.entries.length,3);
 assert.equal(rep.adoptions,1);assert.equal(JSON.parse(fs.readFileSync(br,"utf8")).theta[0],42);
 assert.deepEqual(fs.readdirSync(d).filter(n=>n.endsWith(".tmp")),[]);});
test("the utility rollout cache memoizes per seed",()=>{
 let calls=0;const c=S.makeUCache(function(sd){calls++;return {seed:sd,f:calls};});
 assert.deepEqual(c.roll(11),{seed:11,f:1});assert.deepEqual(c.roll(12),{seed:12,f:2});
 assert.deepEqual(c.roll(11),{seed:11,f:1},"the cached row comes back, not a re-roll");
 assert.equal(c.hits,1);assert.equal(c.misses,2);assert.equal(calls,2);});
test("crossover weights children toward the fitter parent, mutation adapts to agreement",()=>{
 const c=S.crossover(Float64Array.from([2,2]),Float64Array.from([0,0]),3,1);
 assert.ok(Math.abs(c[0]-1.5)<1e-6&&Math.abs(c[1]-1.5)<1e-6,"fitness 3:1 parents give a 3:1 weighted child");
 const strong=S.crossover(Float64Array.from([2,2]),Float64Array.from([0,0]),1,0);
 assert.ok(strong[0]>1.9,"a much fitter parent dominates the child");
 assert.equal(S.mutationScale(1,1),0.01,"agreeing parents: minimum noise");
 assert.equal(S.mutationScale(1,-1),0.1,"disagreeing parents: maximum noise");});
test("the aligned objective penalizes exactly the regressions the gate rejects",()=>{
 const u={mood:77,pairs:8.2,wishes:5.5,crit:0.0166,stuck:0.1};
 const good={mood:78,pairs:8,wishes:5.5,crit:0.015,stuck:0.1};
 assert.equal(S.alignedFit(good,u),S.alignedFit(good,null),"a clean row carries no penalty");
 const noWish={mood:78,pairs:8,wishes:0,crit:0.015,stuck:0.1};
 assert.ok(S.alignedFit(noWish,u)<S.alignedFit(good,u)-0.2,"dropping all wishes costs more than their fitness-v2 weight");
 const critRow={mood:78,pairs:8,wishes:5.5,crit:0.05,stuck:0.1};
 assert.ok(S.alignedFit(critRow,u)<S.alignedFit(good,u)-0.2,"excess critical need is punished");
 const sad={mood:60,pairs:8,wishes:5.5,crit:0.015,stuck:0.1};
 assert.ok(S.alignedFit(sad,u)<S.alignedFit(good,u),"low mood is punished");
 assert.ok(S.alignedFit(good,u)>0.9,"a utility-level row still scores near fitness v2");});
test("DAgger collects teacher labels on states the net actually visits",()=>{
 const rng=T.mulberry(5);
 function randn(){let u=0;while(!u)u=rng();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*rng());}
 const theta=Brain.init(Brain.CFG,randn);
 function teacher(s,cs){let best=null,bs=.07;for(const c of cs){const sc=Sim.score(s,c.id,c.o);if(sc>bs){bs=sc;best=c;}}return best;}
 const data=S.daggerBatch(Sim,Brain,theta,15,rng,teacher,6000000);
 assert.equal(data.length,15);
 for(const d of data){
  assert.ok(d.sv instanceof Float64Array&&d.sv.length===Brain.DS,"state vector shape");
  assert.ok(Array.isArray(d.cm)&&d.cm.length>=2,"candidate matrix shape");
  assert.ok(Number.isInteger(d.y)&&d.y>=0&&d.y<d.cm.length,"label is a candidate index (or idle)");
  for(const row of d.cm)assert.equal(row.length,Brain.DF);}});
test("EPO keeps the best member and improves it over generations",async()=>{
 const target=Float64Array.from([1,-1,0.5]);
 function fit(t){let s=0;for(let i=0;i<3;i++)s+=(t[i]-target[i])*(t[i]-target[i]);return -s;}
 const rng=T.mulberry(9);
 function randn(){let u=0;while(!u)u=rng();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*rng());}
 const logs=[];
 const res=await S.epo(Float64Array.from([0,0,0]),fit,function(child){return Float64Array.from(child);},
  {gens:8,pop:6,elites:2,mutProb:.5,randn:randn,rand:rng,log:function(l){logs.push(l);}});
 assert.ok(res.fitness>=fit(Float64Array.from([0,0,0])),"never worse than the seed policy");
 const bests=logs.map(l=>parseFloat(l.split("best ")[1]));
 for(let i=1;i<bests.length;i++)assert.ok(bests[i]>=bests[i-1]-1e-12,"elitism: the logged best never regresses");
 assert.equal(res.theta.length,3);assert.ok(isFinite(res.fitness));});
test("the worker pool returns identical fitness to the main thread",async()=>{
 const rng=T.mulberry(3);
 function randn(){let u=0;while(!u)u=rng();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*rng());}
 const theta=Brain.init(Brain.CFG,randn),seeds=[21,22],days=1;
 const pool=S.makePool({workers:2,days:days},{fit:function(){throw new Error("sequential fallback must not run with workers on");},
  rowsBatch:function(){throw new Error("sequential fallback must not run with workers on");}});
 try{
  const w=await pool.fitnesses([theta],seeds);
  let t=0;for(const sd of seeds){const r=LR.rollout(Sim,Brain,theta,sd,days);t+=S.alignedFit(r,null);}
  assert.ok(isFinite(w[0]));
  assert.ok(Math.abs(w[0]-t/seeds.length)<1e-12,"worker fitness equals main-thread fitness for the same theta and seeds");
  const rows=await pool.rowsBatch(theta,[21]);
  assert.equal(rows.length,1);assert.ok(typeof rows[0].f==="number"||rows[0].bad===1);
 }finally{pool.close();}});
test("the tool uses no network, eval or child process",()=>{
 ["selftrain.js","rollout_worker.js"].forEach(function(f){
  const t=fs.readFileSync(path.join(__dirname,f),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  ["eval(","new Function","child_process","fetch(","XMLHttpRequest","localStorage","WebSocket","http.request","https.request"].forEach(w=>assert.ok(t.indexOf(w)<0,f+" contains "+w));});});
