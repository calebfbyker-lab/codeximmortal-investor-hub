/* tools/world_game/selftrain.js: the autonomous trainer-supervisor for the Lots brain. The nine-check no-regression gate (brain_gate.js) IS the approver:
   no human copies files any more, but nothing is adopted unless every check passes on held-out seeds, and a live brain that later regresses on fresh seeds is rolled back automatically.
   LOOP (per round, budget escalating round over round so the search for a passing config is automated too):
     1. train a candidate: distil the utility AI into the net, then evolve it under fitness v2 (the same stages as train_brain_v2.js);
     2. gate the candidate on held-out seeds; if the unmodified candidate fails, the round rejects at once with no further gate runs; if it passes,
        walk a compression ladder (prune 25/50/75% of the smallest weights, quantize to 8-bit; every step must pass the same gate);
     Every step is logged (distill and evolve generations, every gate evaluation, every adoption and rollback), so a long round is never silent;
     3. adopt the most compressed passing variant: write brain.json (same loader contract as before, so ?brain=on works unchanged);
     4. append a hash-chained lineage entry; monitor the live brain on fresh seeds and roll back to the previous adopted entry on regression (append-only history, nothing is edited).
   LINEAGE: docs/world/lots/brain.lineage.json. Every entry stores the previous entry's hash and its own hash over (parent + entry + exact weights), so any later edit to history or weights breaks the chain and the tool refuses to run.
   If a rollback has no earlier adopted entry to return to, brain.json is written with adopt:false and the page's loader keeps the utility AI in charge.
   Storage is local files only, written atomically. The loop needs no network, no eval and no child process; the page stays offline. Everything is simulation.
   Run from the repo root:   node tools/world_game/selftrain.js --rounds 3        (each round is a full train + gate; a round is minutes to tens of minutes)
                             node tools/world_game/selftrain.js --quick          (tiny budgets, runs the whole pipeline, never adopts)
   Options: --rounds N --gens N --seeds N --pop N --evalSeeds N --evalStart N --days N --samples N --batch N --distillGens N --seed N --lineage PATH --out PATH
   Tests: node --test tools/world_game/selftrain.test.js */
"use strict";
const fs=require("fs"),Gate=require("./brain_gate.js");
const VERSION=1,LADDER=[{sparsity:0,quant:false},{sparsity:0,quant:true},{sparsity:.25,quant:false},{sparsity:.25,quant:true},{sparsity:.5,quant:true},{sparsity:.75,quant:true}];
function h(str){let x=2166136261;for(let i=0;i<str.length;i++){x^=str.charCodeAt(i);x=Math.imul(x,16777619);}return (x>>>0).toString(16);}
function thetaHash(theta){let s="",i;for(i=0;i<theta.length;i++)s+=(i?",":"")+theta[i];return h(s);}
function atomic(file,text,fsm){const f=fsm||fs,tmp=file+".tmp";f.writeFileSync(tmp,text);f.renameSync(tmp,file);}
function prune(theta,frac){const out=Float64Array.from(theta),n=out.length,k=Math.floor(n*frac);
 if(k>0){const idx=Array.from({length:n},function(_,i){return i;}).sort(function(a,b){return Math.abs(out[a])-Math.abs(out[b]);});
  for(let i=0;i<k;i++)out[idx[i]]=0;}
 return out;}
function quantize(theta,bits){const out=Float64Array.from(theta);let mx=0,i;
 for(i=0;i<out.length;i++)mx=Math.max(mx,Math.abs(out[i]));
 if(mx===0)return {theta:out,step:0,maxAbs:0};
 const step=mx/(Math.pow(2,bits-1)-1);
 for(i=0;i<out.length;i++)out[i]=Math.round(out[i]/step)*step;
 return {theta:out,step:step,maxAbs:mx};}
function compressBest(theta,gate,salt){
 const base=gate(theta,salt);
 if(!(base&&base.adopt))return null;
 let best={theta:theta,sparsity:0,quant:false,ev:base},i;
 for(i=1;i<LADDER.length;i++){const st=LADDER[i];let t=theta;
  if(st.sparsity>0)t=prune(t,st.sparsity);
  if(st.quant)t=quantize(t,8).theta;
  const ev=gate(t,salt);
  if(ev&&ev.adopt)best={theta:t,sparsity:st.sparsity,quant:st.quant,ev:ev};}
 return best;}
function gateSummary(ev){return {adopt:!!(ev&&ev.adopt),wins:ev?ev.wins:null,of:ev?ev.of:null,margin:ev?ev.margin:null,
 checks:(ev&&ev.checks?ev.checks:[]).map(function(c){return {name:c.name,pass:!!c.pass,detail:c.detail};})};}
function budget(r,o){return {round:r,gens:Math.max(1,Math.round(o.gens*Math.pow(1.5,r-1))),distillGens:r===1?o.distillGens:0,
 seeds:Math.min(o.seeds+r-1,12),pop:o.pop+2*(r-1),samples:o.samples,batch:o.batch,days:o.days,trainStart:o.trainStart};}
function entryHash(parent,entry,theta){return h(parent+JSON.stringify(entry)+thetaHash(theta||[]));}
function loadLineage(file,fsm){const f=fsm||fs;
 if(!f.existsSync(file))return {entries:[],ok:true};
 let raw;try{raw=JSON.parse(f.readFileSync(file,"utf8"));}catch(e){return {entries:[],ok:false,why:"lineage file unreadable"};}
 if(!raw||!Array.isArray(raw.entries))return {entries:[],ok:false,why:"lineage file malformed"};
 let parent="genesis",i;
 for(i=0;i<raw.entries.length;i++){const e=raw.entries[i];
  if(typeof e.parent!=="string"||e.parent!==parent)return {entries:[],ok:false,why:"lineage entry "+i+" does not chain to its parent"};
  const copy=Object.assign({},e),stored=copy.hash;delete copy.hash;
  if(typeof stored!=="string"||entryHash(parent,copy,e.theta)!==stored)return {entries:[],ok:false,why:"lineage entry "+i+" hash mismatch: history or weights were edited"};
  parent=stored;}
 return {entries:raw.entries,ok:true};}
function appendEntry(file,entry,fsm){const f=fsm||fs,L=loadLineage(file,f);
 if(!L.ok)throw new Error("refusing to append to the lineage: "+L.why);
 entry.parent=L.entries.length?L.entries[L.entries.length-1].hash:"genesis";
 entry.hash=entryHash(entry.parent,Object.assign({},entry),entry.theta||[]);
 L.entries.push(entry);
 atomic(file,JSON.stringify({version:VERSION,entries:L.entries},null,1),f);
 return entry;}
function writeBrain(file,theta,meta,cfg,fsm,adopt){const f=fsm||fs;
 atomic(file,JSON.stringify({version:1,adopt:adopt!==false,note:"simulation only; auto-adopted or rolled back by tools/world_game/selftrain.js through the no-regression gate",
  cfg:cfg,theta:Array.from(theta,function(v){return Math.round(v*1e5)/1e5;}),selftrain:meta||null}),f);}
function lastAdopted(entries){let i;const rolled={};for(i=entries.length-1;i>=0;i--){const e=entries[i];
 if(e.kind==="rollback"&&e.from!==null&&e.from!==undefined)rolled[e.from]=1;
 else if(e.kind==="adopt"&&!rolled[i])return {theta:Float64Array.from(e.theta),idx:i};}
 return null;}
function previousAdopted(entries,beforeIdx){let i;for(i=beforeIdx-1;i>=0;i--)if(entries[i].kind==="adopt")return {theta:Float64Array.from(entries[i].theta),idx:i};return null;}
function supervise(deps,opt){
 const o=Object.assign({rounds:3,monitorEvery:1,quick:false,lineage:"brain.lineage.json",brain:"brain.json",
  gens:12,seeds:4,pop:16,distillGens:30,samples:1500,batch:150,days:2,trainStart:100},opt||{});
 const lin=loadLineage(o.lineage,deps.fs);
 if(!lin.ok)return {ok:false,why:lin.why};
 const report={ok:true,quick:o.quick,rounds:[],adoptions:0,rejections:0,rollbacks:0};
 let live=lastAdopted(lin.entries),r;
 for(r=1;r<=o.rounds;r++){
  const cfg=budget(r,o),cand=deps.train(cfg),salt=r,rr={round:r,adopted:false,rolledBack:false,train:cand.info||null};
  let comp=null;
  if(o.quick)comp={theta:cand.theta,sparsity:0,quant:false,ev:deps.gate(cand.theta,salt)};
  else comp=compressBest(cand.theta,deps.gate,salt)||{theta:cand.theta,sparsity:0,quant:false,ev:null};
  rr.gate=comp.ev?gateSummary(comp.ev):null;rr.compression={sparsity:comp.sparsity,quant:comp.quant};
  if(!o.quick&&comp.ev&&comp.ev.adopt){
   writeBrain(o.brain,comp.theta,{round:r,salt:salt,gate:gateSummary(comp.ev)},deps.cfg,deps.fs,true);
   appendEntry(o.lineage,{kind:"adopt",at:deps.now(),round:r,salt:salt,compression:{sparsity:comp.sparsity,quant:comp.quant},gate:gateSummary(comp.ev),theta:Array.from(comp.theta)},deps.fs);
   lin.entries=loadLineage(o.lineage,deps.fs).entries;
   live={theta:comp.theta,idx:lin.entries.length-1};report.adoptions++;rr.adopted=true;
  }else{
   appendEntry(o.lineage,{kind:"reject",at:deps.now(),round:r,salt:salt,gate:comp.ev?gateSummary(comp.ev):null,theta:Array.from(cand.theta)},deps.fs);
   lin.entries=loadLineage(o.lineage,deps.fs).entries;
   report.rejections++;
  }
  if(!o.quick&&live&&r%o.monitorEvery===0){
   const m=deps.gate(live.theta,1000+r);
   if(!m.adopt){
    const fromIdx=live.idx,prev=previousAdopted(lin.entries,fromIdx);
    if(prev){writeBrain(o.brain,prev.theta,{round:r,rolledBackTo:prev.idx},deps.cfg,deps.fs,true);live={theta:prev.theta,idx:prev.idx};}
    else{writeBrain(o.brain,live.theta,{round:r,rolledBackTo:null},deps.cfg,deps.fs,false);live=null;}
    appendEntry(o.lineage,{kind:"rollback",at:deps.now(),round:r,from:fromIdx,to:prev?prev.idx:null,reason:gateSummary(m)},deps.fs);
    lin.entries=loadLineage(o.lineage,deps.fs).entries;
    report.rollbacks++;rr.rolledBack=true;
   }
  }
  report.rounds.push(rr);
 }
 report.liveIdx=live?live.idx:null;
 return report;}
function args(argv){const o={rounds:3,gens:12,seeds:4,pop:16,evalSeeds:32,evalStart:5000,days:2,samples:1500,batch:150,distillGens:30,seed:1,
  lineage:"docs/world/lots/brain.lineage.json",out:"docs/world/lots/brain.json",quick:false};
 for(let i=0;i<argv.length;i++){const a=argv[i];
  if(a==="--quick"){o.quick=true;o.rounds=1;o.gens=1;o.distillGens=2;o.pop=4;o.seeds=1;o.samples=100;o.batch=50;o.evalSeeds=4;continue;}
  if(!a.startsWith("--"))continue;const k=a.slice(2),v=argv[++i];
  o[k]=(k==="lineage"||k==="out")?v:Number(v);}
 return o;}
function main(){
 const o=args(process.argv.slice(2)),root=require("path").join(__dirname,"..","..");
 const Sim=require(root+"/docs/world/lots/sim.js"),Brain=require(root+"/docs/world/lots/brain.js"),
  T=require("./train_brain.js"),LR=require("./lib_rollout.js");
 LR.need(Sim);
 const rng=T.mulberry(o.seed);
 function randn(){let u=0;while(!u)u=rng();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*rng());}
 function teacher(s,cs){let best=null,bs=.07;for(const c of cs){const sc=Sim.score(s,c.id,c.o);if(sc>bs){bs=sc;best=c;}}return best;}
 function collect(n){const data=[];let seed=5000000;
  while(data.length<n){Sim.newGame(seed++);
   Sim.setBrain(function(s,cs){const c=teacher(s,cs);if(cs.length&&rng()<.3&&data.length<n)data.push({sv:Brain.stateVec(Sim,s),cm:Brain.candMatrix(Sim,s,cs),y:c?cs.indexOf(c):cs.length});return c;});
   for(let k=0;k<48*3&&data.length<n;k++)Sim.advance(30);}
  Sim.setBrain(null);return data;}
 function logLik(theta,batch){let t=0;for(const d of batch){const z=Brain.forward(Brain.CFG,theta,d.sv,d.cm);let mx=-1e9;for(const v of z)if(v>mx)mx=v;let s=0;for(const v of z)s+=Math.exp(v-mx);t+=z[d.y]-mx-Math.log(s);}return t/batch.length;}
 function meanFit2(theta,seeds,days){let t=0;for(const sd of seeds){const r=LR.rollout(Sim,Brain,theta,sd,days);if(r.bad)return -1e9;t+=Gate.fit2(r);}return t/seeds.length;}
 const deps={fs:fs,cfg:Brain.CFG,now:function(){return Date.now();},
  train:function(cfg){let theta=Brain.init(Brain.CFG,randn);
   console.log("round "+cfg.round+": training (distill "+cfg.distillGens+" gens, evolve "+cfg.gens+" gens, "+cfg.seeds+" seeds, pop "+cfg.pop+")...");
   if(cfg.distillGens>0){const data=collect(cfg.samples),cut=Math.floor(data.length*.8),batch=data.slice(0,cut).slice(0,cfg.batch);
    console.log("round "+cfg.round+": collected "+data.length+" decisions from the utility AI");
    theta=T.es(theta,function(t){return logLik(t,batch);},cfg.distillGens,cfg.pop,.08,.05,"distill",console.log).theta;
    console.log("round "+cfg.round+": distill done; now evolving under fitness v2 (each generation runs "+(cfg.pop*cfg.seeds)+" sim rollouts, so gen 1 takes up to a minute: not frozen)");}
   const seeds=[...Array(cfg.seeds)].map(function(_,i){return cfg.trainStart+i;}),
    res=T.es(theta,function(t){return meanFit2(t,seeds,cfg.days);},cfg.gens,cfg.pop,.08,.05,"evolve",console.log);
   console.log("round "+cfg.round+": training done, evolved fitness "+res.fitness.toFixed(4));
   return {theta:res.theta,info:{round:cfg.round,gens:cfg.gens,distillGens:cfg.distillGens,seeds:cfg.seeds,pop:cfg.pop,fitness:res.fitness}};},
  gate:function(theta,salt){const evalSeeds=[...Array(o.evalSeeds)].map(function(_,i){return o.evalStart+salt*10000+i;}),rowsU=[],rowsB=[];
   console.log("  gate: evaluating on "+evalSeeds.length+" held-out seeds (from "+evalSeeds[0]+")...");
   for(const sd of evalSeeds){rowsU.push(LR.rollout(Sim,Brain,null,sd,o.days));rowsB.push(LR.rollout(Sim,Brain,theta,sd,o.days));}
   const ev=Gate.evaluate(rowsU,rowsB,{minSeeds:o.evalSeeds});
   console.log("  gate: "+(ev.adopt?"PASS":"fail")+" ("+ev.checks.filter(function(c){return c.pass;}).length+"/"+ev.checks.length+" checks)");
   return ev;}};
 const rep=supervise(deps,{rounds:o.rounds,quick:o.quick,lineage:o.lineage,brain:o.out,monitorEvery:1,
  gens:o.gens,seeds:o.seeds,pop:o.pop,distillGens:o.distillGens,samples:o.samples,batch:o.batch,days:o.days,trainStart:100});
 if(!rep.ok){console.error("selftrain: "+rep.why);process.exit(1);}
 rep.rounds.forEach(function(r){console.log("round "+r.round+": "+(r.adopted?"ADOPTED":"rejected")+(r.rolledBack?", then rolled back to the previous brain":"")+" ("+(r.gate?r.gate.checks.filter(function(c){return c.pass;}).length+"/"+r.gate.checks.length+" gate checks":"no gate")+")");});
 console.log("selftrain: "+rep.adoptions+" adoption(s), "+rep.rejections+" rejection(s), "+rep.rollbacks+" rollback(s); live lineage entry "+rep.liveIdx+"; lineage "+o.lineage+(o.quick?"; quick run: nothing was adopted":""));
 if(rep.adoptions)console.log("brain.json now holds a gate-passing brain (?brain=on uses it; without it the utility AI runs).");}
if(require.main===module)main();
module.exports={VERSION:VERSION,LADDER:LADDER,h:h,thetaHash:thetaHash,prune:prune,quantize:quantize,compressBest:compressBest,gateSummary:gateSummary,budget:budget,
 loadLineage:loadLineage,appendEntry:appendEntry,writeBrain:writeBrain,lastAdopted:lastAdopted,previousAdopted:previousAdopted,supervise:supervise,args:args};
