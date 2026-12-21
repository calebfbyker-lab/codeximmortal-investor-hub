/* tools/world_game/selftrain.js: the autonomous trainer-supervisor for the Lots brain. The nine-check no-regression gate (brain_gate.js) IS the approver:
   no human copies files, but nothing is adopted unless every check passes on held-out seeds, and a live brain that later regresses on fresh seeds is rolled back automatically.
   TRAINING PIPELINE (per round, escalating budgets):
     A. behaviour cloning: distil the utility AI's decisions into the transformer (the classic stage A);
     B. DAgger-style corrective passes: the NET drives the sim while the utility AI labels the states the net actually visits, and the net is retrained on those corrective labels;
        this closes the covariate-shift gap where a 0.97-accurate clone still starts evolution at fitness -3 (Ross et al., DAgger);
     C. hybrid evolution (EPO-style, Mustafaoglu et al. 2025): a population seeded from the distilled net, elitism, fitness-weighted crossover and adaptive mutation for exploration,
        plus per-offspring local refinement back toward the teacher on the corrective dataset for exploitation. Where EPO fine-tunes offspring with PPO gradients, this repo keeps the
        net black-boxed, so local refinement is a short supervised evolution on the DAgger batch - the same exploitation role, gradient-free.
     The training objective is OBJECTIVE-ALIGNED: fitness v2 plus explicit penalties for dropping below the utility AI's wishes/mood/pairs or above its critical-need/stuck levels
     (targets sit stricter than the gate's own thresholds, so the trainer optimizes toward passing the gate with margin instead of trading metrics away for a scalar score).
     A rollout cache memoizes utility-AI rollouts per seed (the sim is deterministic and the utility AI never changes), and --workers N evaluates rollouts on worker threads
     (tools/world_game/rollout_worker.js) with identical results regardless of worker count.
   GATE + ADOPTION: the candidate is gated on held-out seeds; a failing candidate rejects after a single gate run; a passing one walks a compression ladder
     (prune 25/50/75% of the smallest weights, quantize to 8-bit; every step must pass the same gate) and the most compressed passing variant is written to brain.json
     (same loader contract, so ?brain=on works unchanged). Every step is logged - including each failing gate check with its numbers - so nothing is silent;
   later rounds WARM-START from the best candidate so far, so rounds compound instead of restarting from a random net.
   LINEAGE: docs/world/lots/brain.lineage.json is an append-only hash chain; each entry hashes (parent + entry + exact weights), so edited history or edited weights break the chain
     and the tool refuses to run. Rollback restores the previous adopted entry; a rollback with no earlier entry writes adopt:false and the page keeps the utility AI in charge.
   Storage is local files only, written atomically. No network, no eval, no child process; the page stays offline. Everything is simulation.
   Run from the repo root:   node tools/world_game/selftrain.js --rounds 3
                             node tools/world_game/selftrain.js --quick                     (tiny budgets, full pipeline, never adopts)
                             node tools/world_game/selftrain.js --rounds 2 --workers 4     (parallel rollout evaluation)
   Nightly: tools/world_game/selftrain_task.ps1 registers a 3am Task Scheduler job that runs this tool and appends to docs/world/lots/reports/selftrain-nightly.log.
   Options: --rounds N --gens N --seeds N --pop N --dagger N --daggerSamples N --localGens N --workers N --evalSeeds N --evalStart N --days N --samples N --batch N --distillGens N --seed N --lineage PATH --out PATH
   Tests: node --test tools/world_game/selftrain.test.js */
"use strict";
const fs=require("fs"),Gate=require("./brain_gate.js");
const VERSION=1,LADDER=[{sparsity:0,quant:false},{sparsity:0,quant:true},{sparsity:.25,quant:false},{sparsity:.25,quant:true},{sparsity:.5,quant:true},{sparsity:.75,quant:true}];
const AW={wish:0.06,crit:8,mood:0.004,stuck:0.05,pairs:0.02};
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
async function compressBest(theta,gate,salt){
 const base=await gate(theta,salt);
 if(!(base&&base.adopt))return {theta:theta,sparsity:0,quant:false,ev:base};
 let best={theta:theta,sparsity:0,quant:false,ev:base},i;
 for(i=1;i<LADDER.length;i++){const st=LADDER[i];let t=theta;
  if(st.sparsity>0)t=prune(t,st.sparsity);
  if(st.quant)t=quantize(t,8).theta;
  const ev=await gate(t,salt);
  if(ev&&ev.adopt)best={theta:t,sparsity:st.sparsity,quant:st.quant,ev:ev};}
 return best;}
function makeUCache(roll){const m=new Map(),o={hits:0,misses:0};
 o.roll=function(sd){const k=sd;if(m.has(k)){o.hits++;return m.get(k);}o.misses++;const r=roll(sd);m.set(k,r);return r;};
 return o;}
function alignedFit(r,u,W){W=W||AW;let s=Gate.fit2(r);
 if(u){if(r.wishes<u.wishes*0.9)s-=W.wish*(u.wishes*0.9-r.wishes);
  if(r.crit>u.crit*1.05+0.0005)s-=W.crit*(r.crit-(u.crit*1.05+0.0005));
  if(r.mood<u.mood-2)s-=W.mood*(u.mood-2-r.mood);
  if(r.stuck>u.stuck+0.5)s-=W.stuck*(r.stuck-u.stuck-0.5);
  if(r.pairs<u.pairs*0.95)s-=W.pairs*(u.pairs*0.95-r.pairs);}
 return s;}
function crossover(p1,p2,f1,f2){const a=f1/(f1+f2+1e-9),c=new Float64Array(p1.length);let i;
 for(i=0;i<p1.length;i++)c[i]=a*p1[i]+(1-a)*p2[i];return c;}
function mutationScale(f1,f2){return Math.max(0.01,Math.min(0.1,Math.abs(f1-f2)/Math.max(f1+f2,1e-9)));}
function mutate(theta,scale,randn){const o=new Float64Array(theta.length);let i;for(i=0;i<theta.length;i++)o[i]=theta[i]+scale*randn();return o;}
async function epo(theta0,fit,local,opt){
 const o=Object.assign({gens:12,pop:8,elites:3,mutProb:.3,randn:null,rand:null,log:null,evalPop:null},opt||{});
 if(!o.randn)o.randn=function(){let u=0;while(!u)u=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*Math.random());};
 if(!o.rand)o.rand=Math.random;
 const evalPop=o.evalPop||function(pop){return Promise.resolve(pop.map(function(m){return fit(m.theta);}));};
 let pop=[],i;for(i=0;i<o.pop;i++)pop.push({theta:Float64Array.from(theta0)});
 let bestT=Float64Array.from(theta0),bestF=-Infinity;
 for(let g=0;g<o.gens;g++){
  const pend=pop.filter(function(m){return m.f===undefined;});
  if(pend.length){const fs=await evalPop(pend);for(let j=0;j<pend.length;j++)pend[j].f=fs[j];}
  pop.sort(function(a,b){return b.f-a.f;});
  if(pop[0].f>bestF){bestF=pop[0].f;bestT=Float64Array.from(pop[0].theta);}
  if(o.log)o.log("epo gen "+(g+1)+"/"+o.gens+"  fitness "+pop[0].f.toFixed(4)+"  best "+bestF.toFixed(4));
  const elites=pop.slice(0,Math.min(o.elites,pop.length)),next=elites.map(function(e){return {theta:Float64Array.from(e.theta),f:e.f};});
  while(next.length<o.pop){
   const p1=elites[Math.floor(o.rand()*elites.length)],p2=elites[Math.floor(o.rand()*elites.length)];
   let child=crossover(p1.theta,p2.theta,p1.f,p2.f);
   if(o.rand()<o.mutProb)child=mutate(child,mutationScale(p1.f,p2.f),o.randn);
   else if(local)child=local(child);
   next.push({theta:child});}
  pop=next;}
 return {theta:bestT,fitness:bestF};}
function daggerBatch(Sim,Brain,theta,n,rng,teacher,seedStart){
 const data=[];let seed=seedStart||6000000;
 while(data.length<n){Sim.newGame(seed++);
  Sim.setBrain(function(s,cs){const c=teacher(s,cs);
   if(cs.length&&rng()<.3&&data.length<n)data.push({sv:Brain.stateVec(Sim,s),cm:Brain.candMatrix(Sim,s,cs),y:c?cs.indexOf(c):cs.length});
   return Brain.pick(Brain.CFG,theta,Sim,s,cs);});
  for(let k=0;k<48*3&&data.length<n;k++)Sim.advance(30);}
 Sim.setBrain(null);return data;}
function gateSummary(ev){return {adopt:!!(ev&&ev.adopt),wins:ev?ev.wins:null,of:ev?ev.of:null,margin:ev?ev.margin:null,
 checks:(ev&&ev.checks?ev.checks:[]).map(function(c){return {name:c.name,pass:!!c.pass,detail:c.detail};})};}
function budget(r,o){return {round:r,gens:Math.max(1,Math.round(o.gens*Math.pow(1.5,r-1))),distillGens:r===1?o.distillGens:0,
 dagger:o.dagger,daggerSamples:o.daggerSamples,localGens:o.localGens,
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
async function supervise(deps,opt){
 const o=Object.assign({rounds:3,monitorEvery:1,quick:false,lineage:"brain.lineage.json",brain:"brain.json",
  gens:12,seeds:4,pop:8,distillGens:30,dagger:2,daggerSamples:500,localGens:3,samples:1500,batch:150,days:2,trainStart:100},opt||{});
 const lin=loadLineage(o.lineage,deps.fs);
 if(!lin.ok)return {ok:false,why:lin.why};
 const report={ok:true,quick:o.quick,rounds:[],adoptions:0,rejections:0,rollbacks:0};
 let live=lastAdopted(lin.entries),r;
 for(r=1;r<=o.rounds;r++){
  const cfg=budget(r,o),cand=await deps.train(cfg),salt=r,rr={round:r,adopted:false,rolledBack:false,train:cand.info||null};
  let comp=null;
  if(o.quick)comp={theta:cand.theta,sparsity:0,quant:false,ev:await deps.gate(cand.theta,salt)};
  else comp=(await compressBest(cand.theta,deps.gate,salt))||{theta:cand.theta,sparsity:0,quant:false,ev:null};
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
   const m=await deps.gate(live.theta,1000+r);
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
function args(argv){const o={rounds:3,gens:12,seeds:4,pop:8,evalSeeds:32,evalStart:5000,days:2,samples:1500,batch:150,distillGens:30,seed:1,
  dagger:2,daggerSamples:500,localGens:3,workers:1,
  lineage:"docs/world/lots/brain.lineage.json",out:"docs/world/lots/brain.json",quick:false};
 for(let i=0;i<argv.length;i++){const a=argv[i];
  if(a==="--quick"){o.quick=true;o.rounds=1;o.gens=1;o.distillGens=2;o.pop=4;o.seeds=1;o.samples=100;o.batch=50;o.evalSeeds=4;o.dagger=1;o.daggerSamples=40;o.localGens=1;continue;}
  if(!a.startsWith("--"))continue;const k=a.slice(2),v=argv[++i];
  o[k]=(k==="lineage"||k==="out")?v:Number(v);}
 return o;}
function makePool(o,seq){
 if(!(o.workers>1)){const st={baseline:o.baseline||null};
  return {setBaseline:function(u){st.baseline=u;},baseline:function(){return st.baseline;},
  fitnesses:function(ts,seeds){return Promise.resolve(ts.map(function(t){return seq.fit(t,seeds);}));},
  rowsBatch:function(t,seeds){return Promise.resolve(seq.rowsBatch(t,seeds));},close:function(){}};}
 const wt=require("worker_threads"),wp=require("path").join(__dirname,"rollout_worker.js");
 const ws=[],jobs=new Map(),state={baseline:o.baseline||null};let id=0,rr=0;
 for(let i=0;i<o.workers;i++){const w=new wt.Worker(wp);
  w.on("message",function(m){const j=jobs.get(m.id);jobs.delete(m.id);j(m);});ws.push(w);}
 function send(msg){return new Promise(function(res){msg.id=++id;jobs.set(msg.id,res);ws[rr++%ws.length].postMessage(msg);});}
 return {
  setBaseline:function(u){state.baseline=u;},
  baseline:function(){return state.baseline;},
  fitnesses:function(ts,seeds){return Promise.all(ts.map(function(t){
   return send({cmd:"fit",theta:Array.from(t),seeds:seeds,days:o.days,u:state.baseline}).then(function(m){return m.fitness;});}));},
  rowsBatch:function(t,seeds){return send({cmd:"rows",theta:t?Array.from(t):null,seeds:seeds,days:o.days}).then(function(m){return m.rows;});},
  close:function(){for(let i=0;i<ws.length;i++)ws[i].postMessage({cmd:"close"});}};}
async function run(){
 const o=args(process.argv.slice(2)),path=require("path"),root=path.join(__dirname,"..","..");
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
 const uCache=makeUCache(function(sd){return LR.rollout(Sim,Brain,null,sd,o.days);});
 const pool=makePool({workers:o.workers,days:o.days},{fit:function(theta,seeds){let t=0;
   for(const sd of seeds){const r=LR.rollout(Sim,Brain,theta,sd,o.days);if(r.bad)return -1e9;t+=alignedFit(r,pool.baseline());}return t/seeds.length;},
  rowsBatch:function(theta,seeds){return seeds.map(function(sd){return LR.rollout(Sim,Brain,theta,sd,o.days);});}});
 const deps={fs:fs,cfg:Brain.CFG,now:function(){return Date.now();}};
 let warmT=null,warmF=-Infinity;
 deps.train=async function(cfg){
   console.log("round "+cfg.round+": training (distill "+cfg.distillGens+" gens, "+cfg.dagger+" DAgger pass(es) of "+cfg.daggerSamples+", EPO "+cfg.gens+" gens, pop "+cfg.pop+", "+cfg.seeds+" seeds"+(warmT?", warm-started from the best candidate so far":"")+")...");
   let theta=warmT?Float64Array.from(warmT):Brain.init(Brain.CFG,randn),dataAll=[],batch=[];
   if(cfg.distillGens>0){const data=collect(cfg.samples);dataAll=dataAll=data;
    batch=data.slice(0,Math.floor(data.length*.8)).slice(0,cfg.batch);
    console.log("round "+cfg.round+": collected "+data.length+" decisions from the utility AI");
    theta=T.es(theta,function(t){return logLik(t,batch);},cfg.distillGens,cfg.pop,.08,.05,"distill",console.log).theta;}
   const refine=Math.max(2,Math.ceil(cfg.distillGens/3));
   for(let d=0;d<cfg.dagger;d++){
    const dd=daggerBatch(Sim,Brain,theta,cfg.daggerSamples,rng,teacher,7000000+d);
    dataAll=dataAll.concat(dd);batch=dataAll.slice(-cfg.batch);
    console.log("round "+cfg.round+": DAgger pass "+(d+1)+"/"+cfg.dagger+": the net drove, the teacher labeled "+dd.length+" corrective decisions");
    theta=T.es(theta,function(t){return logLik(t,batch);},refine,cfg.pop,.08,.05,"dagger",null).theta;}
   const seeds=[...Array(cfg.seeds)].map(function(_,i){return cfg.trainStart+i;}),
    u=Gate.summarize(seeds.map(uCache.roll));
   pool.setBaseline({mood:u.mood,crit:u.crit,pairs:u.pairs,wishes:u.wishes,stuck:u.stuck});
   console.log("round "+cfg.round+": distill+DAgger done; evolving under the aligned objective (EPO: elitism, weighted crossover, adaptive mutation, local refinement)...");
   const res=await epo(theta,null,function(child){
     return T.es(child,function(t){return logLik(t,batch);},cfg.localGens,Math.max(4,cfg.pop>>1),.08,.05,"local",null).theta;},
    {gens:cfg.gens,pop:cfg.pop,elites:Math.min(3,cfg.pop-1),mutProb:.3,randn:randn,rand:rng,log:console.log,
     evalPop:function(pend){return pool.fitnesses(pend.map(function(m){return m.theta;}),seeds);}});
   if(res.fitness>warmF){warmF=res.fitness;warmT=Float64Array.from(res.theta);
    console.log("round "+cfg.round+": new best candidate (aligned fitness "+warmF.toFixed(4)+"); later rounds warm-start from it");}
   console.log("round "+cfg.round+": training done, best aligned fitness "+res.fitness.toFixed(4));
   return {theta:res.theta,info:{round:cfg.round,gens:cfg.gens,distillGens:cfg.distillGens,dagger:cfg.dagger,seeds:cfg.seeds,pop:cfg.pop,fitness:res.fitness,warmStart:!!warmT}};};
 deps.gate=async function(theta,salt){
   const evalSeeds=[...Array(o.evalSeeds)].map(function(_,i){return o.evalStart+salt*10000+i;}),rowsU=[],rowsB=[];
   console.log("  gate: evaluating on "+evalSeeds.length+" held-out seeds (from "+evalSeeds[0]+"; utility rollouts cached)...");
   for(const sd of evalSeeds)rowsU.push(uCache.roll(sd));
   const rb=await pool.rowsBatch(theta,evalSeeds);
   for(const r of rb)rowsB.push(r);
   const ev=Gate.evaluate(rowsU,rowsB,{minSeeds:o.evalSeeds});
   console.log("  gate: "+(ev.adopt?"PASS":"fail")+" ("+ev.checks.filter(function(c){return c.pass;}).length+"/"+ev.checks.length+" checks)");
   if(!ev.adopt)for(const c of ev.checks)if(!c.pass)console.log("    FAIL "+c.name+": "+c.detail);
   return ev;};
 const rep=await supervise(deps,{rounds:o.rounds,quick:o.quick,lineage:o.lineage,brain:o.out,monitorEvery:1,
  gens:o.gens,seeds:o.seeds,pop:o.pop,distillGens:o.distillGens,dagger:o.dagger,daggerSamples:o.daggerSamples,localGens:o.localGens,
  samples:o.samples,batch:o.batch,days:o.days,trainStart:100});
 pool.close();
 if(!rep.ok){console.error("selftrain: "+rep.why);process.exit(1);}
 rep.rounds.forEach(function(r){console.log("round "+r.round+": "+(r.adopted?"ADOPTED":"rejected")+(r.rolledBack?", then rolled back to the previous brain":"")+" ("+(r.gate?r.gate.checks.filter(function(c){return c.pass;}).length+"/"+r.gate.checks.length+" gate checks":"no gate")+")");});
 console.log("selftrain: "+rep.adoptions+" adoption(s), "+rep.rejections+" rejection(s), "+rep.rollbacks+" rollback(s); live lineage entry "+rep.liveIdx+"; lineage "+o.lineage+(o.quick?"; quick run: nothing was adopted":""));
 console.log("selftrain: utility rollout cache "+uCache.hits+" hit(s)/"+uCache.misses+" miss(es); workers "+(o.workers>1?o.workers:"off (use --workers 4 to parallelize rollouts)"));
 if(rep.adoptions)console.log("brain.json now holds a gate-passing brain (?brain=on uses it; without it the utility AI runs).");}
if(require.main===module)run().catch(function(e){console.error("selftrain: "+((e&&e.message)||e));process.exit(1);});
module.exports={VERSION:VERSION,LADDER:LADDER,AW:AW,h:h,thetaHash:thetaHash,prune:prune,quantize:quantize,compressBest:compressBest,makeUCache:makeUCache,
 alignedFit:alignedFit,crossover:crossover,mutationScale:mutationScale,mutate:mutate,epo:epo,daggerBatch:daggerBatch,gateSummary:gateSummary,budget:budget,
 loadLineage:loadLineage,appendEntry:appendEntry,writeBrain:writeBrain,lastAdopted:lastAdopted,previousAdopted:previousAdopted,supervise:supervise,args:args,makePool:makePool};
