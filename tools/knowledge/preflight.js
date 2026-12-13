/* tools/knowledge/preflight.js: the brief an agent (or you) reads before changing files. Given the files about to change it says which related files
   usually change with them, which tests cover them, and how far to trust the prediction (mode and held-out score).
   Advisory only: it exits 0, changes nothing, and what it prints is a suggestion, not a decision and not canon.
   Usage: node tools/knowledge/preflight.js [FILE ...]     (no files: uses the files git reports as changed) */
'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process');
const P=require('./predict.js');
function brief(commits,graph,seeds,evalResult,params,k){
 const s=P.suggest(commits,graph,seeds,evalResult,k||8,params),cover={};
 const set=new Set(seeds.concat(s.ranked));
 ((graph&&graph.edges)||[]).forEach(function(e){if(e.type==='tests'&&set.has(e.to))cover[e.from]=true;});
 const runbooks=((graph&&graph.nodes)||[]).filter(function(n){return n.kind==='runbook';}).map(function(n){return n.id;});
 return {label:s.label,seeds:seeds,mode:s.mode,note:s.note,
  score:evalResult?{recall:evalResult.recall,usable:evalResult.usable,adopt:!!evalResult.adopt,reason:evalResult.reason}:null,
  alsoLookAt:s.ranked,testsToRun:Object.keys(cover).sort(),runbooks:runbooks};}
function changedFiles(root){
 try{return cp.execFileSync('git',['status','--porcelain'],{cwd:root,stdio:['ignore','pipe','ignore']}).toString('utf8').split('\n').map(function(l){return l.slice(3).trim();}).filter(Boolean);}catch(e){return [];}}
module.exports={brief:brief,changedFiles:changedFiles};
if(require.main===module){
 const root=path.join(__dirname,'..','..'),rd=function(f){try{return JSON.parse(fs.readFileSync(path.join(root,'knowledge','generated',f),'utf8'));}catch(e){return null;}};
 const graph=rd('graph.json'),ev=rd('predict-eval.json'),pr=rd('predict-params.json');
 let seeds=process.argv.slice(2);if(!seeds.length)seeds=changedFiles(root);
 if(!seeds.length){console.log('preflight: no changed files and none given.');process.exit(0);}
 const known=graph?new Set(graph.nodes.map(function(n){return n.id;})):null,h=P.readHistory(root,{known:known});
 console.log(JSON.stringify(brief(h.commits,graph,seeds,ev,pr&&pr.params,8),null,1));}
