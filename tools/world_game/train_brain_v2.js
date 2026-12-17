/* tools/world_game/train_brain_v2.js: trains a Lots brain candidate with fitness v2 and the no-regression gate (tools/world_game/brain_gate.js). Node only, no dependencies, no network. Simulation only.
   WHAT CHANGED FROM train_brain.js: (1) fitness v2 counts a completed wish three times as much and a sim in critical need twice as much, so the net cannot buy mood with them; (2) the held-out check is 32 seeds from a block the training never sees (5000 up),
   judged by the gate (mood, critical need, wishes, friendships, stuck sims, fitness margin, seed win rate), not by one margin; (3) it writes docs/world/lots/brain.candidate.json and NEVER overwrites brain.json. A human adopts a passing candidate by copying it over brain.json.
   STAGES: A distils today's utility AI into the net (skipped with --from), so training starts from a policy that already keeps wishes; B runs evolution strategies on whole seeded games under fitness v2 (the same es() as train_brain.js).
   Needs the sim hooks from tools/world_game/patch_sim_brain.js. Run from the repo root:
     node tools/world_game/train_brain_v2.js --quick          (about a minute: checks the whole pipeline; never adopts)
     node tools/world_game/train_brain_v2.js                  (about 10 to 15 minutes: gens 20, pop 16, 4 training seeds, 32 held-out seeds)
   Options: --gens --distillGens --pop (even) --seeds --days --sigma --lr --samples --batch --evalSeeds --evalStart --trainStart --seed --from path --out path --bench. Tests: node --test tools/world_game/train_brain_v2.test.js */
"use strict";
const fs=require("fs"),path=require("path"),T=require("./train_brain.js"),L=require("./lib_rollout.js"),G=require("./brain_gate.js");
const D={gens:20,distillGens:30,pop:16,seeds:4,days:2,sigma:.08,lr:.05,samples:1500,batch:150,evalSeeds:32,evalStart:5000,trainStart:100,seed:1,from:null,out:"docs/world/lots/brain.candidate.json",quick:false,bench:false};
function args(argv){const o=Object.assign({},D);
 for(let i=0;i<argv.length;i++){const a=argv[i];if(a==="--quick"){o.quick=true;continue;}if(a==="--bench"){o.bench=true;continue;}if(!a.startsWith("--"))continue;const k=a.slice(2),v=argv[++i];o[k]=(k==="out"||k==="from")?v:Number(v);}
 if(o.quick){o.gens=1;o.distillGens=2;o.pop=4;o.seeds=1;o.samples=100;o.batch=50;o.evalSeeds=4;}
 if(o.pop%2)o.pop+=1;return o;}
function meanFit2(Sim,Brain,theta,seeds,days){let t=0;for(const sd of seeds){const r=L.rollout(Sim,Brain,theta,sd,days);if(r.bad)return -1e9;t+=G.fit2(r);}return t/seeds.length;}
function main(){const A=args(process.argv.slice(2)),Sim=require("../../docs/world/lots/sim.js"),Brain=require("../../docs/world/lots/brain.js");L.need(Sim);
 const rng=T.mulberry(A.seed),CFG=Brain.CFG,log=console.log;
 function randn(){let u=0;while(!u)u=rng();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*rng());}
 function teacher(s,cs){let best=null,bs=.07;for(const c of cs){const sc=Sim.score(s,c.id,c.o);if(sc>bs){bs=sc;best=c;}}return best;}
 function collect(n){const data=[];let seed=5000000;
  while(data.length<n){Sim.newGame(seed++);
   Sim.setBrain((s,cs)=>{const c=teacher(s,cs);if(cs.length&&rng()<.3&&data.length<n)data.push({sv:Brain.stateVec(Sim,s),cm:Brain.candMatrix(Sim,s,cs),y:c?cs.indexOf(c):cs.length});return c;});
   for(let k=0;k<48*3&&data.length<n;k++)Sim.advance(30);}
  Sim.setBrain(null);return data;}
 function logLik(theta,batch){let t=0;for(const d of batch){const z=Brain.forward(CFG,theta,d.sv,d.cm);let mx=-1e9;for(const v of z)if(v>mx)mx=v;let s=0;for(const v of z)s+=Math.exp(v-mx);t+=z[d.y]-mx-Math.log(s);}return t/batch.length;}
 function accuracy(theta,set){let ok=0;for(const d of set){const z=Brain.forward(CFG,theta,d.sv,d.cm);let b=0;for(let i=1;i<z.length;i++)if(z[i]>z[b])b=i;if(b===d.y)ok++;}return ok/set.length;}
 if(A.bench){const t0=Date.now(),r=L.rollout(Sim,Brain,null,1,A.days);log("one utility-AI game: "+(Date.now()-t0)+" ms, fitness v2 "+G.fit2(r).toFixed(4));return;}
 let theta;
 if(A.from){const ld=L.loadTheta(Brain,JSON.parse(fs.readFileSync(A.from,"utf8")));if(!ld.theta)throw new Error("cannot read "+A.from+": "+ld.why);theta=ld.theta;log("starting from "+A.from);}
 else{theta=Brain.init(CFG,randn);
  if(A.distillGens>0){log("collecting "+A.samples+" decisions from the utility AI...");const data=collect(A.samples),cut=Math.floor(data.length*.8),train=data.slice(0,cut),val=data.slice(cut),batch=train.slice(0,A.batch);
   log("stage A: distill. start accuracy on held-out decisions "+accuracy(theta,val).toFixed(3));
   theta=T.es(theta,t=>logLik(t,batch),A.distillGens,A.pop,A.sigma,A.lr,"distill",log).theta;log("stage A done. held-out accuracy "+accuracy(theta,val).toFixed(3));}}
 const trainSeeds=[...Array(A.seeds)].map((_,i)=>A.trainStart+i);
 log("stage B: evolve under fitness v2 (seeds "+trainSeeds.join(",")+", "+A.days+" days each)");
 const res=T.es(theta,t=>meanFit2(Sim,Brain,t,trainSeeds,A.days),A.gens,A.pop,A.sigma,A.lr,"evolve",log);
 const evalSeeds=[...Array(A.evalSeeds)].map((_,i)=>A.evalStart+i),rowsU=[],rowsB=[];
 log("held-out check on "+evalSeeds.length+" seeds from "+A.evalStart+"...");
 for(const sd of evalSeeds){rowsU.push(L.rollout(Sim,Brain,null,sd,A.days));rowsB.push(L.rollout(Sim,Brain,res.theta,sd,A.days));}
 const ev=G.evaluate(rowsU,rowsB,{minSeeds:A.quick?A.evalSeeds:G.LIM.minSeeds}),adopt=ev.adopt&&!A.quick;
 log(G.report(ev));if(A.quick)log("quick run: never adopted");
 const out={version:1,candidate:true,fitnessVersion:2,note:"simulation only; candidate weights for docs/world/lots/brain.js, copy over brain.json to adopt",cfg:CFG,params:res.theta.length,theta:Array.from(res.theta,v=>Math.round(v*1e5)/1e5),
  train:{seeds:trainSeeds,days:A.days,gens:A.gens,pop:A.pop,sigma:A.sigma,lr:A.lr,fitness:res.fitness,from:A.from||"distilled utility AI",quick:A.quick},
  eval:{seeds:evalSeeds.length,start:A.evalStart,wins:ev.wins,of:ev.of,margin:ev.margin,utility:ev.utility,brain:ev.brain,checks:ev.checks},adopt:adopt};
 fs.mkdirSync(path.dirname(A.out),{recursive:true});fs.writeFileSync(A.out,JSON.stringify(out));
 log("wrote "+A.out+(adopt?"\nTo adopt it: copy "+A.out+" over docs/world/lots/brain.json, then run node tools/world_game/league.js --seeds 32":"\nNot adopted: brain.json is unchanged."));}
if(require.main===module)main();
module.exports={args,meanFit2,D};
