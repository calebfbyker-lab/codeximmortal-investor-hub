"use strict";
/* tools/world_game/loop.js: the self-improving loop for the game's automatic steward. Offline, deterministic, no network.
   Usage: node tools/world_game/loop.js [--gens 8] [--pop 8] [--train 12] [--val 12] [--seasons 20] [--seed 1] [--margin 0.005] [--from docs/world/game/learned.json] [--out docs/world/game/learned.json]
   --from starts from the policy saved in an earlier result (so improvement accumulates from run to run); the seed also moves the train, validation and fresh seeds, so each run sees new games.
   Each generation: (1) a predictor (learn.js) is fitted on rows from the current policy's own games: "will this house hold the crown at the next season boundary";
   (2) pop-1 mutated policies (autopilot.js THETA, always inside its ranges) are scored together with the current one on the train seeds, using the predictor;
   (3) the best one is re-scored on separate validation seeds and adopted automatically only if it beats the current policy there by the margin and passes the hard gates
   (rule checks clean, all numbers finite); (4) every generation is written to the ledger. At the end the result is checked on fresh seeds against the starting policy and rolled back if it is worse.
   Objective J (higher is better): -2*(max crown share - 1/7) - 0.5*treasury gini - 0.2*max(0, cash supply ratio - 3) + 0.1*min(crown changes per game, 3)/3.
   Same arguments give the same result. Everything it measures is about the simulation. */
function mulberry(a){return function(){a=(a+0x6D2B79F5)|0;var t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
function gauss(r){var u=Math.max(r(),1e-12),v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);}
function objective(m){if(!m.finite||m.problems>0)return -Infinity;return -2*(m.maxShare-1/7)-0.5*m.gini-0.2*Math.max(0,m.supplyRatio-3)+0.1*Math.min(m.changes,3)/3;}
function build(d){var G=d.G,L=d.L,A=d.A,REG=d.REG;
 function sum(s){return s.houses.reduce(function(x,h){return x+h.treasury;},0)+s.agents.reduce(function(x,a){return x+a.cash;},0);}
 function evaluate(theta,model,seeds,seasons,wantRows){var crown=null,changes=0,gini=0,ratio=0,problems=0,finite=true,rows={X:[],y:[]},n=0,i,t,s,pol,st,ticks,half,sH,last,pend,v,tot,g,k;
  for(i=0;i<seeds.length;i++){s=G.create({seed:seeds[i],registry:REG});pol=A.make(theta,model,G,L);st=s.tune.seasonTicks;ticks=seasons*st;half=Math.max(1,Math.floor(seasons/2))*st;sH=0;last=null;pend=[];
   for(t=0;t<ticks;t++){G.step(s);pol(s);
    if(s.tick===half)sH=sum(s);
    if(s.tick%st===0){if(last!==null&&s.king.house!==last)changes++;last=s.king.house;
     if(wantRows){pend.forEach(function(r){rows.X.push(r.x);rows.y.push(r.h===s.king.house?1:0);});pend=s.houses.map(function(h){return {x:A.features(s,h),h:h.id};});}}}
   if(!crown)crown=s.houses.map(function(){return 0;});
   s.houses.forEach(function(h,j){crown[j]+=h.crowned;if(!isFinite(h.treasury)||!isFinite(h.K))finite=false;});
   v=s.houses.map(function(h){return h.treasury;}).sort(function(a,b){return a-b;});tot=v.reduce(function(x,y){return x+y;},0)||1;g=0;v.forEach(function(x,j){g+=(2*(j+1)-v.length-1)*x;});gini+=g/(v.length*tot);
   k=sum(s);if(!isFinite(k))finite=false;ratio+=sH>0?k/sH:1;problems+=G.problems(s).length;n++;}
  var all=crown.reduce(function(x,y){return x+y;},0)||1,m={games:n,maxShare:Math.max.apply(null,crown)/all,changes:changes/n,gini:gini/n,supplyRatio:ratio/n,problems:problems,finite:finite};
  m.J=objective(m);return {m:m,rows:rows};}
 function mutate(th,rng){var o={},k,s,v;for(k in A.SPEC){s=A.SPEC[k];v=th[k];if(rng()<0.5)v+=gauss(rng)*0.15*(s[2]-s[1]);v=Math.min(s[2],Math.max(s[1],v));if(s[3])v=Math.round(v);o[k]=v;}return A.resolve(o);}
 function seedsFrom(a,n){var o=[],i;for(i=0;i<n;i++)o.push(a+i);return o;}
 function fitModel(rows){return L.fit(rows.X,rows.y,{iters:300});}
 function run(o){o=o||{};var off,gens=o.gens||8,pop=Math.max(2,o.pop||8),nTrain=o.train||12,nVal=o.val||12,seasons=o.seasons||20,margin=o.margin===undefined?0.005:o.margin,rng=mulberry(o.seed||1),
  off=((o.seed||1)-1)*37,train=seedsFrom(1+off,nTrain),val=seedsFrom(1000+off,nVal),fresh=seedsFrom(2000+off,nVal),base=o.start?A.resolve(o.start):A.defaults(),cur=base,ledger=[],keep=[],model,e0,gen,cands,j,scored,best,vb,vc,rowsNow,sc,final,fb,fc;
  e0=evaluate(base,null,train,seasons,true);if(!isFinite(e0.m.J))throw new Error("the starting policy fails the hard gates (rule checks or non-finite numbers); nothing was searched");
  keep.push(e0.rows);model=fitModel(merge(keep));
  for(gen=1;gen<=gens;gen++){vc=evaluate(cur,model,val,seasons,false).m;cands=[cur];for(j=1;j<pop;j++)cands.push(mutate(cur,rng));
   scored=cands.map(function(th){return {th:th,m:evaluate(th,model,train,seasons,false).m};});
   best=scored[0];scored.forEach(function(x){if(x.m.J>best.m.J)best=x;});
   if(best.th===cur){ledger.push({gen:gen,adopted:false,reason:"no mutant beat the current policy on the train seeds",trainJ:r4(best.m.J),valJ:r4(vc.J)});}
   else{vb=evaluate(best.th,model,val,seasons,false).m;
    if(isFinite(vb.J)&&vb.problems===0&&vb.J>vc.J+margin){ledger.push({gen:gen,adopted:true,reason:"beat the current policy on the validation seeds by more than the margin",trainJ:r4(best.m.J),valJ:r4(vb.J),prevValJ:r4(vc.J),theta:best.th});cur=best.th;}
    else ledger.push({gen:gen,adopted:false,reason:isFinite(vb.J)?"validation did not improve by the margin":"failed a hard gate on the validation seeds",trainJ:r4(best.m.J),valJ:r4(vb.J),prevValJ:r4(vc.J)});}
   rowsNow=evaluate(cur,model,train,seasons,true).rows;keep.push(rowsNow);if(keep.length>3)keep.shift();model=fitModel(merge(keep));}
  fc=evaluate(cur,model,fresh,seasons,false).m;fb=evaluate(base,null,fresh,seasons,false).m;final=cur;
  if(!(fc.J>=fb.J)){ledger.push({gen:gens+1,adopted:false,rolledBack:true,reason:"worse than the starting policy on fresh seeds; reverted",freshJ:r4(fc.J),baseFreshJ:r4(fb.J)});final=base;fc=fb;}
  sc=(function(){var r=evaluate(final,model,val,seasons,true).rows;return r.X.length?L.score(model,r.X,r.y):null;})();
  return {version:1,args:{gens:gens,pop:pop,train:nTrain,val:nVal,seasons:seasons,seed:o.seed||1,margin:margin},theta:final,baselineTheta:base,model:{features:A.FEATURES,w:model.w,b:model.b,mu:model.mu,sd:model.sd},
   metrics:{fresh:round(fc),baselineFresh:round(fb),prediction:sc?{n:sc.n,brier:r4(sc.brier),baseBrier:r4(sc.baseBrier),skill:r4(sc.skill),auc:r4(sc.auc)}:null},ledger:ledger,
   note:"Simulation only. Numbers describe the game, not any real agent or business."};}
 function merge(list){var X=[],y=[];list.forEach(function(r){r.X.forEach(function(x,i){X.push(x);y.push(r.y[i]);});});return {X:X,y:y};}
 function r4(v){return isFinite(v)?Math.round(v*10000)/10000:null;}
 function round(m){var o={},k;for(k in m)o[k]=typeof m[k]==="number"?r4(m[k]):m[k];return o;}
 return {evaluate:evaluate,mutate:mutate,run:run};}
function defaults(){return {G:require("../../docs/world/game/kernel.js"),L:require("../../docs/world/game/learn.js"),A:require("../../docs/world/game/autopilot.js"),REG:require("../../docs/crx-agents.json")};}
module.exports={build:build,objective:objective,mulberry:mulberry,run:function(o){return build(defaults()).run(o);}};
if(require.main===module){var args=process.argv.slice(2),o={},i,k,out=null;
 for(i=0;i<args.length;i+=2){k=args[i].replace(/^--/,"");if(k==="out")out=args[i+1];else if(k==="from"){if(require("fs").existsSync(args[i+1]))o.start=JSON.parse(require("fs").readFileSync(args[i+1],"utf8")).theta;}else o[k]=Number(args[i+1]);}
 var res=module.exports.run(o);
 console.log("policy:",JSON.stringify(res.theta));console.log("fresh seeds J:",res.metrics.fresh.J,"| starting policy J:",res.metrics.baselineFresh.J);
 console.log("prediction on validation rows:",JSON.stringify(res.metrics.prediction));
 res.ledger.forEach(function(e){console.log("gen",e.gen,e.adopted?"ADOPTED":e.rolledBack?"ROLLED BACK":"kept",e.reason);});
 if(out){require("fs").writeFileSync(out,JSON.stringify(res,null,1)+"\n");console.log("wrote",out);}}
