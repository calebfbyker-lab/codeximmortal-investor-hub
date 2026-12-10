/* tools/world_game/train_brain.js: trains the Lots sim brain (docs/world/lots/brain.js) offline. Node only, no dependencies, no network. Simulation only.
   Stage A (distill): copy today's utility AI so the net starts no worse. Stage B (evolve): evolution strategies on whole seeded games.
   Then a held-out check against the utility AI on seeds the training never saw. Writes docs/world/lots/brain.json; "adopt" is true only if every gate passes.
   Needs the three sim.js hooks from tools/world_game/patch_sim_brain.js (Sim.setBrain, Sim.candidates, Sim.score).
   Run from the repo root:  node tools/world_game/train_brain.js --gens 20 --pop 16 --seeds 3 --days 2      (add --bench to time one game first) */
"use strict";
const fs=require("fs"),path=require("path");
const A={gens:20,distillGens:30,pop:16,seeds:3,days:2,sigma:.08,lr:.05,samples:1500,batch:150,evalSeeds:8,margin:.01,seed:1,bench:false,out:"docs/world/lots/brain.json",from:null};
{const a=process.argv.slice(2);for(let i=0;i<a.length;i++){if(!a[i].startsWith("--"))continue;const k=a[i].slice(2);if(k==="bench"){A.bench=true;continue;}const v=a[++i];A[k]=(k==="out"||k==="from")?v:Number(v);}}
function mulberry(seed){let t=seed>>>0;return()=>{t=(t+0x6D2B79F5)>>>0;let r=Math.imul(t^(t>>>15),1|t);r=(r+Math.imul(r^(r>>>7),61|r))^r;return((r^(r>>>14))>>>0)/4294967296;};}
const rng=mulberry(A.seed);
function randn(){let u=0;while(!u)u=rng();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*rng());}
/* evolution strategies: antithetic samples, centred-rank weights, keeps the best theta seen */
function es(theta,fit,gens,pop,sigma,lr,tag,log){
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
function main(){
 const Sim=require("../../docs/world/lots/sim.js"),Brain=require("../../docs/world/lots/brain.js");
 for(const f of ["setBrain","candidates","score"])if(typeof Sim[f]!=="function")throw new Error("sim.js is missing Sim."+f+"; run node tools/world_game/patch_sim_brain.js first");
 const CFG=Brain.CFG;
 function teacher(s,cs){let best=null,bs=.07;for(const c of cs){const sc=Sim.score(s,c.id,c.o);if(sc>bs){bs=sc;best=c;}}return best;}
 function collect(n){const data=[];let seed=5000;
  while(data.length<n){Sim.newGame(seed++);
   Sim.setBrain((s,cs)=>{const c=teacher(s,cs);if(cs.length&&rng()<.3&&data.length<n)data.push({sv:Brain.stateVec(Sim,s),cm:Brain.candMatrix(Sim,s,cs),y:c?cs.indexOf(c):cs.length});return c;});
   for(let k=0;k<48*3&&data.length<n;k++)Sim.advance(30);}
  Sim.setBrain(null);return data;}
 function logLik(theta,batch){let t=0;for(const d of batch){const z=Brain.forward(CFG,theta,d.sv,d.cm);let mx=-1e9;for(const v of z)if(v>mx)mx=v;let s=0;for(const v of z)s+=Math.exp(v-mx);t+=z[d.y]-mx-Math.log(s);}return t/batch.length;}
 function accuracy(theta,set){let ok=0;for(const d of set){const z=Brain.forward(CFG,theta,d.sv,d.cm);let b=0;for(let i=1;i<z.length;i++)if(z[i]>z[b])b=i;if(b===d.y)ok++;}return ok/set.length;}
 /* one seeded game; theta=null plays today's utility AI */
 function rollout(theta,seed){
  Sim.newGame(seed);Sim.setBrain(theta?((s,cs)=>Brain.pick(CFG,theta,Sim,s,cs)):null);
  const S=Sim.state();let mood=0,n=0,crit=0;
  for(let i=0;i<A.days*48;i++){Sim.advance(30);
   for(const s of S.sims){if(!(s.mood>=0&&s.mood<=100))return {bad:1};mood+=s.mood;n++;let c=false;
    for(const k of Sim.NK){const v=s.needs[k];if(!(v>=0&&v<=100))return {bad:1};if(v<10)c=true;}if(c)crit++;}}
  let pairs=0,pts=0;for(const k in S.rel)if(S.rel[k].f>=20)pairs++;for(const s of S.sims)pts+=s.pts;
  return {f:mood/n/100-2*crit/n+.01*pairs+.01*pts/50,mood:mood/n,crit:crit/n,pairs,wishes:pts/50};}
 function meanFit(theta,seeds){let t=0;for(const sd of seeds){const r=rollout(theta,sd);if(r.bad)return -1e9;t+=r.f;}return t/seeds.length;}
 if(A.bench){const t0=Date.now(),r=rollout(null,1),t1=Date.now(),th=Brain.init(CFG,randn),r2=rollout(th,1);
  console.log("utility AI game:",(t1-t0)+" ms,",JSON.stringify(r));console.log("untrained net game:",(Date.now()-t1)+" ms,",JSON.stringify(r2));return;}
 let theta=A.from?Float64Array.from(JSON.parse(fs.readFileSync(A.from,"utf8")).theta):Brain.init(CFG,randn);
 const log=console.log;
 if(!A.from&&A.distillGens>0){
  log("collecting "+A.samples+" decisions from the utility AI...");const data=collect(A.samples),cut=Math.floor(data.length*.8),train=data.slice(0,cut),val=data.slice(cut),batch=train.slice(0,A.batch);
  log("stage A: distill. start accuracy on held-out decisions "+accuracy(theta,val).toFixed(3));
  theta=es(theta,t=>logLik(t,batch),A.distillGens,A.pop,A.sigma,A.lr,"distill",log).theta;
  log("stage A done. held-out accuracy "+accuracy(theta,val).toFixed(3));}
 const trainSeeds=[...Array(A.seeds)].map((_,i)=>100+i);
 log("stage B: evolve on whole games (seeds "+trainSeeds.join(",")+", "+A.days+" days each)");
 const res=es(theta,t=>meanFit(t,trainSeeds),A.gens,A.pop,A.sigma,A.lr,"evolve",log);
 const evalSeeds=[...Array(A.evalSeeds)].map((_,i)=>1000+i);let wins=0,sb=0,su=0,bad=0;
 for(const sd of evalSeeds){const b=rollout(res.theta,sd),u=rollout(null,sd);if(b.bad){bad++;continue;}sb+=b.f;su+=u.f;if(b.f>u.f)wins++;}
 const nb=evalSeeds.length-bad,mb=nb?sb/nb:-1e9,mu=nb?su/nb:0,pass=bad===0&&mb>=mu+A.margin&&wins>=Math.ceil(evalSeeds.length*.6);
 log("held-out: net "+mb.toFixed(4)+" vs utility AI "+mu.toFixed(4)+", wins "+wins+"/"+evalSeeds.length+", rule violations "+bad+" -> "+(pass?"ADOPT":"do not adopt"));
 const out={version:1,note:"simulation only; weights for docs/world/lots/brain.js",cfg:CFG,params:res.theta.length,theta:Array.from(res.theta,v=>Math.round(v*1e5)/1e5),
  train:{seeds:trainSeeds,days:A.days,gens:A.gens,pop:A.pop,sigma:A.sigma,lr:A.lr,fitness:res.fitness},eval:{seeds:evalSeeds,net:mb,utility:mu,wins,violations:bad,margin:A.margin},adopt:pass};
 fs.mkdirSync(path.dirname(A.out),{recursive:true});fs.writeFileSync(A.out,JSON.stringify(out));log("wrote "+A.out);}
if(require.main===module)main();
module.exports={es,mulberry};
