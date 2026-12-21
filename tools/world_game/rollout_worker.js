/* tools/world_game/rollout_worker.js: worker thread for tools/world_game/selftrain.js, used only when --workers N (N>1). Receives rollout jobs, runs them on its own
   instance of the deterministic sim, and posts results back; every rollout result is a pure function of (theta, seed, days), so results are identical regardless of worker
   count or scheduling. "fit" computes the mean objective-aligned fitness over seeds (alignedFit from selftrain.js, so worker and main thread agree by construction);
   "rows" returns raw rollout rows; "close" ends the worker. No network, no eval, no child process. Simulation only. */
"use strict";
const parentPort=require("worker_threads").parentPort,path=require("path"),root=path.join(__dirname,"..","..");
const Sim=require(root+"/docs/world/lots/sim.js"),Brain=require(root+"/docs/world/lots/brain.js"),
 LR=require("./lib_rollout.js"),ST=require("./selftrain.js");
LR.need(Sim);
parentPort.on("message",function(m){
 if(m.cmd==="close"){parentPort.close();return;}
 const theta=m.theta?Float64Array.from(m.theta):null;
 if(m.cmd==="fit"){let t=0,bad=false;
  for(const sd of m.seeds){const r=LR.rollout(Sim,Brain,theta,sd,m.days);if(r.bad){bad=true;break;}t+=ST.alignedFit(r,m.u);}
  parentPort.postMessage({id:m.id,fitness:bad?-1e9:t/m.seeds.length});return;}
 if(m.cmd==="rows"){const rows=[];
  for(const sd of m.seeds)rows.push(LR.rollout(Sim,Brain,theta,sd,m.days));
  parentPort.postMessage({id:m.id,rows:rows});return;}});
