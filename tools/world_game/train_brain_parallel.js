/* tools/world_game/train_brain_parallel.js: the same training as train_brain.js, with stage B (whole-game evolution) spread across CPU threads.
   Node only, no dependencies, no network. Simulation only. Run from the repo root:
     node tools/world_game/train_brain_parallel.js --gens 20 --pop 16 --seeds 3 --days 2 [--workers N]
     node tools/world_game/train_brain_parallel.js --bench     (times one game, then a batch across the workers, and prints the speedup)
   Same options, same random numbers and same adoption gate as train_brain.js, so for the same settings it should write the same weights (the test checks this on the sim it can load).
   Each worker thread loads its own copy of sim.js and brain.js. Needs the sim.js hooks from tools/world_game/patch_sim_brain.js. Writes docs/world/lots/brain.json unless --out says otherwise. */
"use strict";
const fs=require("fs"),path=require("path"),os=require("os");
const {Worker,isMainThread,parentPort,workerData}=require("worker_threads");
const ROOT=path.join(__dirname,"..",".."),SIMP=path.join(ROOT,"docs","world","lots","sim.js"),BRAINP=path.join(ROOT,"docs","world","lots","brain.js");
function mulberry(seed){let t=seed>>>0;return()=>{t=(t+0x6D2B79F5)>>>0;let r=Math.imul(t^(t>>>15),1|t);r=(r+Math.imul(r^(r>>>7),61|r))^r;return((r^(r>>>14))>>>0)/4294967296;};}
/* one seeded game; theta=null plays today's utility AI. Identical to the rollout in train_brain.js. */
function rollout(Sim,Brain,theta,seed,days){
 const CFG=Brain.CFG;Sim.newGame(seed);Sim.setBrain(theta?((s,cs)=>Brain.pick(CFG,theta,Sim,s,cs)):null);
 const S=Sim.state();let mood=0,n=0,crit=0;
 for(let i=0;i<days*48;i++){Sim.advance(30);
  for(const s of S.sims){if(!(s.mood>=0&&s.mood<=100))return {bad:1};mood+=s.mood;n++;let c=false;
   for(const k of Sim.NK){const v=s.needs[k];if(!(v>=0&&v<=100))return {bad:1};if(v<10)c=true;}if(c)crit++;}}
 let pairs=0,pts=0;for(const k in S.rel)if(S.rel[k].f>=20)pairs++;for(const s of S.sims)pts+=s.pts;
 return {f:mood/n/100-2*crit/n+.01*pairs+.01*pts/50,mood:mood/n,crit:crit/n,pairs,wishes:pts/50};}
function fitFrom(rs){let t=0;for(const r of rs){if(r.bad)return -1e9;t+=r.f;}return t/rs.length;}
/* a pool of worker threads; n<1 runs the same tasks one after another on this thread (used by the tests and as a fallback) */
function makePool(n){
 if(n<1){const Sim=require(SIMP),Brain=require(BRAINP);return {size:0,run:tasks=>Promise.resolve(tasks.map(t=>rollout(Sim,Brain,t.theta,t.seed,t.days))),close:()=>Promise.resolve()};}
 const workers=[],free=[],queue=[],open=new Set();let dead=null,closing=false;
 function fail(e){dead=dead||e;for(const t of open)t.reject(dead);open.clear();queue.length=0;}
 function pump(){while(free.length&&queue.length){const w=free.pop(),t=queue.shift();w.cur=t;w.postMessage({theta:t.theta,seed:t.seed,days:t.days});}}
 for(let i=0;i<n;i++){const w=new Worker(__filename,{workerData:{role:"rollout"}});w.cur=null;
  w.on("message",r=>{const t=w.cur;w.cur=null;if(t)t.resolve(r);free.push(w);pump();});
  w.on("error",e=>fail(e));
  w.on("exit",code=>{if(!closing&&code!==0)fail(new Error("a worker thread stopped with code "+code));});
  workers.push(w);free.push(w);}
 return {size:n,
  run(tasks){if(dead)return Promise.reject(dead);
   const ps=tasks.map(t=>new Promise((resolve,reject)=>{const task={theta:t.theta,seed:t.seed,days:t.days,resolve:r=>{open.delete(task);resolve(r);},reject:e=>{open.delete(task);reject(e);}};open.add(task);queue.push(task);}));
   pump();return Promise.all(ps);},
  close(){closing=true;return Promise.all(workers.map(w=>w.terminate()));}};}
/* mean fitness over the same seeds for each candidate, in the same order as the serial version */
async function evalMany(pool,thetas,seeds,days){
 const tasks=[];for(const th of thetas)for(const sd of seeds)tasks.push({theta:th,seed:sd,days});
 const rs=await pool.run(tasks),out=[];for(let i=0;i<thetas.length;i++)out.push(fitFrom(rs.slice(i*seeds.length,(i+1)*seeds.length)));return out;}
/* the serial evolution strategy from train_brain.js, kept for stage A (cheap, no games) and for the equality test */
function es(theta,fit,gens,pop,sigma,lr,tag,log,randn){
 const n=theta.length,m=pop>>1;let best=theta.slice(),bestF=fit(theta);
 for(let g=0;g<gens;g++){
  const E=[],R=[];
  for(let i=0;i<m;i++){const e=new Float64Array(n);for(let j=0;j<n;j++)e[j]=randn();E.push(e);R.push(fit(theta.map((v,j)=>v+sigma*e[j])),fit(theta.map((v,j)=>v-sigma*e[j])));}
  const idx=R.map((_,i)=>i).sort((a,b)=>R[a]-R[b]),rk=new Float64Array(R.length);idx.forEach((ix,r)=>{rk[ix]=r/(R.length-1)-.5;});
  const grad=new Float64Array(n);
  for(let i=0;i<m;i++){const w=rk[2*i]-rk[2*i+1];for(let j=0;j<n;j++)grad[j]+=w*E[i][j];}
  for(let j=0;j<n;j++)theta[j]+=lr*grad[j]/(m*sigma);
  const f=fit(theta);if(f>bestF){bestF=f;best=theta.slice();}
  if(log)log(tag+" gen "+(g+1)+"/"+gens+"  fitness "+f.toFixed(4)+"  best "+bestF.toFixed(4));}
 return {theta:best,fitness:bestF};}
/* the same search, but each generation's candidates are scored together (batch) so they can run on many threads.
   The current theta is scored in the same batch as the next generation's candidates, so no thread sits idle waiting for it. */
async function esAsync(theta,batchFit,gens,pop,sigma,lr,tag,log,randn){
 const n=theta.length,m=pop>>1;let best=null,bestF=-Infinity;
 for(let g=0;g<=gens;g++){
  const E=[],cands=[theta.slice()];
  if(g<gens)for(let i=0;i<m;i++){const e=new Float64Array(n);for(let j=0;j<n;j++)e[j]=randn();E.push(e);cands.push(theta.map((v,j)=>v+sigma*e[j]),theta.map((v,j)=>v-sigma*e[j]));}
  const F=await batchFit(cands),f=F[0];
  if(g===0){best=theta.slice();bestF=f;}
  else{if(f>bestF){bestF=f;best=theta.slice();}if(log)log(tag+" gen "+g+"/"+gens+"  fitness "+f.toFixed(4)+"  best "+bestF.toFixed(4));}
  if(g<gens){
   const R=F.slice(1),idx=R.map((_,i)=>i).sort((a,b)=>R[a]-R[b]),rk=new Float64Array(R.length);idx.forEach((ix,r)=>{rk[ix]=r/(R.length-1)-.5;});
   const grad=new Float64Array(n);
   for(let i=0;i<m;i++){const w=rk[2*i]-rk[2*i+1];for(let j=0;j<n;j++)grad[j]+=w*E[i][j];}
   for(let j=0;j<n;j++)theta[j]+=lr*grad[j]/(m*sigma);}}
 return {theta:best,fitness:bestF};}
function parseArgs(argv){
 const A={gens:20,distillGens:30,pop:16,seeds:3,days:2,sigma:.08,lr:.05,samples:1500,batch:150,evalSeeds:8,margin:.01,seed:1,bench:false,out:"docs/world/lots/brain.json",from:null,workers:Math.max(1,Math.min(16,os.cpus().length-1))};
 for(let i=0;i<argv.length;i++){if(!argv[i].startsWith("--"))continue;const k=argv[i].slice(2);if(k==="bench"){A.bench=true;continue;}const v=argv[++i];A[k]=(k==="out"||k==="from")?v:Number(v);}
 return A;}
async function main(argv){
 const A=parseArgs(argv),rng=mulberry(A.seed);
 function randn(){let u=0;while(!u)u=rng();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*rng());}
 const Sim=require(SIMP),Brain=require(BRAINP);
 for(const f of ["setBrain","candidates","score"])if(typeof Sim[f]!=="function")throw new Error("sim.js is missing Sim."+f+"; run node tools/world_game/patch_sim_brain.js first");
 const CFG=Brain.CFG,log=console.log,pool=makePool(A.workers);
 try{
  if(A.bench){
   rollout(Sim,Brain,null,1,A.days);const t0=Date.now(),r=rollout(Sim,Brain,null,1,A.days),one=Date.now()-t0;
   const cnt=A.workers*3,tasks=[];for(let i=0;i<cnt;i++)tasks.push({theta:null,seed:1+i,days:A.days});
   await pool.run(tasks.slice(0,A.workers));const t1=Date.now();await pool.run(tasks);const par=Date.now()-t1;
   log("one game on one thread (after a warm-up game): "+one+" ms, "+JSON.stringify(r));
   log(cnt+" games on "+A.workers+" worker threads: "+par+" ms (about "+(one*cnt/par).toFixed(1)+"x faster than one thread)");return;}
  function teacher(s,cs){let best=null,bs=.07;for(const c of cs){const sc=Sim.score(s,c.id,c.o);if(sc>bs){bs=sc;best=c;}}return best;}
  function collect(n){const data=[];let seed=5000;
   while(data.length<n){Sim.newGame(seed++);
    Sim.setBrain((s,cs)=>{const c=teacher(s,cs);if(cs.length&&rng()<.3&&data.length<n)data.push({sv:Brain.stateVec(Sim,s),cm:Brain.candMatrix(Sim,s,cs),y:c?cs.indexOf(c):cs.length});return c;});
    for(let k=0;k<48*3&&data.length<n;k++)Sim.advance(30);}
   Sim.setBrain(null);return data;}
  function logLik(theta,batch){let t=0;for(const d of batch){const z=Brain.forward(CFG,theta,d.sv,d.cm);let mx=-1e9;for(const v of z)if(v>mx)mx=v;let s=0;for(const v of z)s+=Math.exp(v-mx);t+=z[d.y]-mx-Math.log(s);}return t/batch.length;}
  function accuracy(theta,set){let ok=0;for(const d of set){const z=Brain.forward(CFG,theta,d.sv,d.cm);let b=0;for(let i=1;i<z.length;i++)if(z[i]>z[b])b=i;if(b===d.y)ok++;}return ok/set.length;}
  let theta=A.from?Float64Array.from(JSON.parse(fs.readFileSync(A.from,"utf8")).theta):Brain.init(CFG,randn);
  if(!A.from&&A.distillGens>0){
   log("collecting "+A.samples+" decisions from the utility AI...");const data=collect(A.samples),cut=Math.floor(data.length*.8),train=data.slice(0,cut),val=data.slice(cut),batch=train.slice(0,A.batch);
   log("stage A: distill. start accuracy on held-out decisions "+accuracy(theta,val).toFixed(3));
   theta=es(theta,t=>logLik(t,batch),A.distillGens,A.pop,A.sigma,A.lr,"distill",log,randn).theta;
   log("stage A done. held-out accuracy "+accuracy(theta,val).toFixed(3));}
  const trainSeeds=[...Array(A.seeds)].map((_,i)=>100+i),tB=Date.now();
  log("stage B: evolve on whole games (seeds "+trainSeeds.join(",")+", "+A.days+" days each) on "+A.workers+" worker threads");
  const res=await esAsync(theta,cands=>evalMany(pool,cands,trainSeeds,A.days),A.gens,A.pop,A.sigma,A.lr,"evolve",log,randn);
  log("stage B took "+((Date.now()-tB)/1000).toFixed(1)+" s");
  const evalSeeds=[...Array(A.evalSeeds)].map((_,i)=>1000+i),tasks=[];
  for(const sd of evalSeeds){tasks.push({theta:res.theta,seed:sd,days:A.days});tasks.push({theta:null,seed:sd,days:A.days});}
  const rs=await pool.run(tasks);let wins=0,sb=0,su=0,bad=0;
  for(let i=0;i<evalSeeds.length;i++){const b=rs[2*i],u=rs[2*i+1];if(b.bad){bad++;continue;}sb+=b.f;su+=u.f;if(b.f>u.f)wins++;}
  const nb=evalSeeds.length-bad,mb=nb?sb/nb:-1e9,mu=nb?su/nb:0,pass=bad===0&&mb>=mu+A.margin&&wins>=Math.ceil(evalSeeds.length*.6);
  log("held-out: net "+mb.toFixed(4)+" vs utility AI "+mu.toFixed(4)+", wins "+wins+"/"+evalSeeds.length+", rule violations "+bad+" -> "+(pass?"ADOPT":"do not adopt"));
  const out={version:1,note:"simulation only; weights for docs/world/lots/brain.js",cfg:CFG,params:res.theta.length,theta:Array.from(res.theta,v=>Math.round(v*1e5)/1e5),
   train:{seeds:trainSeeds,days:A.days,gens:A.gens,pop:A.pop,sigma:A.sigma,lr:A.lr,fitness:res.fitness},eval:{seeds:evalSeeds,net:mb,utility:mu,wins,violations:bad,margin:A.margin},adopt:pass};
  fs.mkdirSync(path.dirname(A.out),{recursive:true});fs.writeFileSync(A.out,JSON.stringify(out));log("wrote "+A.out);
 }finally{await pool.close();}}
if(!isMainThread&&workerData&&workerData.role==="rollout"){
 const Sim=require(SIMP),Brain=require(BRAINP);
 parentPort.on("message",m=>{let r;try{r=rollout(Sim,Brain,m.theta,m.seed,m.days);}catch(e){r={bad:1,error:String(e&&e.message||e)};}parentPort.postMessage(r);});
}else if(require.main===module){main(process.argv.slice(2)).catch(e=>{console.error(e&&e.stack||e);process.exitCode=1;});}
module.exports={rollout,fitFrom,makePool,evalMany,es,esAsync,parseArgs,mulberry};
