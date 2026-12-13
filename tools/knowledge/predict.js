/* tools/knowledge/predict.js: a small predictive model for "which other files usually change with these ones?", learned from git history.
   Model: co-change probability. score(c | seeds) = mean over seeds s of pair(s,c)/(count(s)+alpha), plus a small bonus when the master graph links s and c.
   Gate (build plan: keep a predictor only if it beats a trivial baseline): evaluate() trains on the oldest commits, tests on the newest, and compares
   the model with the baseline "the most often changed files". The model is used by suggest() only when that held-out evaluation says adopt:true.
   Otherwise suggest() returns the baseline and says so. With too few usable test commits the answer is UNKNOWN, not a guess.
   It reads history and the graph; it suggests, it never decides, never edits code, and never writes outside knowledge/generated. Suggestions are not canon.
   Usage: node tools/knowledge/predict.js eval [--max 600] [--k 5] [--write]
          node tools/knowledge/predict.js suggest FILE [FILE...] [--k 10] */
'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process');
const MAX_FILES_PER_COMMIT=40;
const DEFAULTS={alpha:1,beta:0.25,split:0.7,k:5,minTest:30,margin:0.02};
function parseLog(text,known){
 const commits=[];let bulk=0;
 text.split('\x1e').forEach(function(part){
  const lines=part.split('\n').map(function(l){return l.trim();}).filter(Boolean);
  if(!lines.length)return;
  let files=lines.slice(1).filter(function(f){return f.indexOf('knowledge/generated/')!==0&&(!known||known.has(f));});
  files=files.filter(function(f,i){return files.indexOf(f)===i;}).sort();
  if(files.length>MAX_FILES_PER_COMMIT){bulk++;return;}
  if(files.length)commits.push({id:lines[0],files:files});});
 commits.reverse();
 return {commits:commits,bulk:bulk};}
function readHistory(root,opts){
 opts=opts||{};
 const out=cp.execFileSync('git',['log','--no-merges','--name-only','--pretty=format:%x1e%h','-n',String(opts.max||600)],{cwd:root,maxBuffer:128*1024*1024,stdio:['ignore','pipe','ignore']}).toString('utf8');
 return parseLog(out,opts.known);}
function fit(commits){
 const count={},co={};
 commits.forEach(function(c){c.files.forEach(function(a){count[a]=(count[a]||0)+1;const row=co[a]=co[a]||{};c.files.forEach(function(b){if(a!==b)row[b]=(row[b]||0)+1;});});});
 const byFreq=Object.keys(count).sort(function(a,b){return count[b]-count[a]||(a<b?-1:1);});
 return {count:count,co:co,byFreq:byFreq};}
function adjacency(graph){
 const adj={};
 ((graph&&graph.edges)||[]).forEach(function(e){(adj[e.from]=adj[e.from]||new Set()).add(e.to);(adj[e.to]=adj[e.to]||new Set()).add(e.from);});
 return adj;}
function rankBaseline(model,seeds){const s=new Set(seeds);return model.byFreq.filter(function(f){return !s.has(f);});}
function rankGraph(adj,seeds){
 const s=new Set(seeds),c=new Set();
 seeds.forEach(function(x){if(adj[x])adj[x].forEach(function(y){if(!s.has(y))c.add(y);});});
 return Array.from(c).sort();}
function rankModel(model,adj,seeds,o){
 o=Object.assign({},DEFAULTS,o);
 const s=new Set(seeds),cand=new Set(),score={};
 seeds.forEach(function(x){Object.keys(model.co[x]||{}).forEach(function(y){if(!s.has(y))cand.add(y);});if(adj[x])adj[x].forEach(function(y){if(!s.has(y))cand.add(y);});});
 cand.forEach(function(c){
  let v=0;
  seeds.forEach(function(x){v+=((model.co[x]&&model.co[x][c])||0)/((model.count[x]||0)+o.alpha);if(adj[x]&&adj[x].has(c))v+=o.beta/seeds.length;});
  score[c]=v/seeds.length;});
 return Array.from(cand).sort(function(a,b){return score[b]-score[a]||(a<b?-1:1);});}
function recallAt(ranked,targets,k){const top=new Set(ranked.slice(0,k));let h=0;targets.forEach(function(t){if(top.has(t))h++;});return h/targets.length;}
function r4(v){return Math.round(v*10000)/10000;}
function mean(a){return a.length?a.reduce(function(x,y){return x+y;},0)/a.length:0;}
function gates(opts){
 const o=Object.assign({},DEFAULTS);
 Object.keys(opts||{}).forEach(function(k){
  if(k==='params')o.params=opts.params;
  else if(typeof opts[k]==='number'&&isFinite(opts[k]))o[k]=opts[k];});
 o.minTest=Math.max(o.minTest,DEFAULTS.minTest);o.margin=Math.max(o.margin,DEFAULTS.margin);
 return o;}
function evalSlice(train,test,graph,opts){
 const o=gates(opts),model=fit(train),adj=adjacency(graph),diffs=[],rb=[],rg=[],rm=[];
 test.forEach(function(c){
  const known=c.files.filter(function(f){return model.count[f]>0;});
  if(known.length<2)return;
  const seed=known.slice().sort(function(a,b){return model.count[b]-model.count[a]||(a<b?-1:1);})[0];
  const targets=known.filter(function(f){return f!==seed;});
  const b=recallAt(rankBaseline(model,[seed]),targets,o.k),g=recallAt(rankGraph(adj,[seed]),targets,o.k),m=recallAt(rankModel(model,adj,[seed],o),targets,o.k);
  rb.push(b);rg.push(g);rm.push(m);diffs.push(m-b);});
 const n=diffs.length,md=mean(diffs),sd=n>1?Math.sqrt(diffs.reduce(function(x,y){return x+(y-md)*(y-md);},0)/(n-1)):0,se=n>1?sd/Math.sqrt(n):0;
 let adopt=false,reason;
 if(n<o.minTest)reason='UNKNOWN: needs at least '+o.minTest+' usable test commits, has '+n;
 else if(md<o.margin)reason='model does not beat the baseline by the margin '+o.margin+' (difference '+r4(md)+')';
 else if(md-1.96*se<=0)reason='the difference is not clearly above zero (difference '+r4(md)+', se '+r4(se)+')';
 else{adopt=true;reason='model beats the baseline on held-out commits';}
 return {schema:'codex-knowledge-predict-eval/1',k:o.k,alpha:o.alpha,beta:o.beta,trainCommits:train.length,testCommits:test.length,usable:n,recall:{baseline:r4(mean(rb)),graphOnly:r4(mean(rg)),model:r4(mean(rm))},difference:r4(md),se:r4(se),adopt:adopt,reason:reason};}
function evaluate(commits,graph,opts){
 const o=gates(opts),cut=Math.floor(commits.length*o.split);
 return evalSlice(commits.slice(0,cut),commits.slice(cut),graph,o);}
const GRID=[0.5,1,2].reduce(function(a,al){[0,0.25,0.5].forEach(function(be){a.push({alpha:al,beta:be});});return a;},[]);
function tune(commits,graph,opts){
 const o=gates(opts),n=commits.length,a=Math.floor(n*0.6),b=Math.floor(n*0.8);
 const prev={alpha:o.params&&o.params.alpha!==undefined?o.params.alpha:DEFAULTS.alpha,beta:o.params&&o.params.beta!==undefined?o.params.beta:DEFAULTS.beta};
 const val=function(p){return evalSlice(commits.slice(0,a),commits.slice(a,b),graph,Object.assign({},o,p)).difference;};
 const prevVal=val(prev);let best=prev,bestVal=prevVal;
 GRID.forEach(function(p){const v=val(p);if(v>bestVal+1e-9){best=p;bestVal=v;}});
 const cand=bestVal>=prevVal+0.01?best:prev,changed=cand.alpha!==prev.alpha||cand.beta!==prev.beta;
 let chosen=cand,fin=evalSlice(commits.slice(0,b),commits.slice(b),graph,Object.assign({},o,cand)),decision='kept',reason='parameters unchanged';
 if(changed&&fin.adopt){decision='adopted';reason='candidate parameters improved the validation window and passed the final held-out gate';}
 else if(changed){chosen=prev;fin=evalSlice(commits.slice(0,b),commits.slice(b),graph,Object.assign({},o,prev));decision='rolled-back';reason='candidate parameters failed the final held-out gate, so the previous parameters were kept';}
 return {params:{alpha:chosen.alpha,beta:chosen.beta},decision:decision,reason:reason,validation:{previous:r4(prevVal),best:r4(bestVal)},final:fin};}
function suggest(commits,graph,seeds,evalResult,k,params){
 const model=fit(commits),adj=adjacency(graph),useModel=!!(evalResult&&evalResult.adopt);
 return {mode:useModel?'model':'baseline',note:useModel?'co-change model (beat the baseline on held-out commits)':'baseline (most often changed files): the model has not been shown to beat it yet. '+((evalResult&&evalResult.reason)||'No evaluation on file.'),
  label:'SUGGESTION ONLY: not a decision, not canon',ranked:(useModel?rankModel(model,adj,seeds,params):rankBaseline(model,seeds)).slice(0,k||10)};}
module.exports={evalSlice:evalSlice,tune:tune,gates:gates,parseLog:parseLog,readHistory:readHistory,fit:fit,adjacency:adjacency,rankBaseline:rankBaseline,rankGraph:rankGraph,rankModel:rankModel,evaluate:evaluate,suggest:suggest,DEFAULTS:DEFAULTS};
if(require.main===module){
 const a=process.argv.slice(2),root=path.join(__dirname,'..','..'),cmd=a[0];
 const num=function(f,d){const i=a.indexOf(f);return i>=0?Number(a[i+1]):d;};
 const gp=path.join(root,'knowledge','generated','graph.json'),ep=path.join(root,'knowledge','generated','predict-eval.json');
 let graph=null,ev=null,params=null;
 try{graph=JSON.parse(fs.readFileSync(gp,'utf8'));}catch(e){}
 try{ev=JSON.parse(fs.readFileSync(ep,'utf8'));}catch(e){}
 try{params=JSON.parse(fs.readFileSync(path.join(root,'knowledge','generated','predict-params.json'),'utf8')).params;}catch(e){}
 const known=graph?new Set(graph.nodes.map(function(n){return n.id;})):null;
 const hist=readHistory(root,{max:num('--max',600),known:known});
 if(cmd==='eval'){
  const r=evaluate(hist.commits,graph,{k:num('--k',5)});
  console.log(JSON.stringify(r,null,1));
  if(a.indexOf('--write')>=0){fs.mkdirSync(path.dirname(ep),{recursive:true});fs.writeFileSync(ep,JSON.stringify(r,null,1)+'\n');console.log('wrote knowledge/generated/predict-eval.json');}
 }else if(cmd==='suggest'){
  const seeds=a.slice(1).filter(function(x){return x.indexOf('--')!==0&&!/^\d+$/.test(x);});
  if(!seeds.length){console.error('give at least one file path');process.exit(1);}
  const r=suggest(hist.commits,graph,seeds,ev,num('--k',10),params);
  console.log(r.label+'\nmode: '+r.mode+'\n'+r.note+'\n'+r.ranked.join('\n'));
 }else{console.error('usage: node tools/knowledge/predict.js eval|suggest ...');process.exit(1);}}
