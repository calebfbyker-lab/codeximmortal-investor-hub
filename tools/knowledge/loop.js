/* tools/knowledge/loop.js: the local self-maintaining loop. One pass does, with no human step:
     1. regenerate knowledge/generated/manifest.json and graph.json (same hashing mode as the committed manifest)
     2. read git history and re-tune the predictor's two settings (alpha, beta) on a validation window
     3. adopt new settings only if they also pass the final held-out gate; otherwise roll back to the previous settings
     4. write knowledge/generated/predict-params.json and predict-eval.json, which agents read through preflight.js
     5. write a plain-text lesson proposal into knowledge/local/proposals/ when something changed
   Local only: it never commits, pushes, merges or deploys. It writes only inside knowledge/generated and knowledge/local (git-ignored).
   It cannot lower the evaluation gates (predict.js clamps them), cannot edit runbooks, playbooks or skills, and never writes canon.
   A person reviews proposals and decides what is kept. Usage: node tools/knowledge/loop.js [--every MINUTES] */
'use strict';
const fs=require('fs'),path=require('path');
const B=require('./build.js'),P=require('./predict.js');
function readJson(f){try{return JSON.parse(fs.readFileSync(f,'utf8'));}catch(e){return null;}}
function runOnce(root,opts){
 opts=opts||{};
 const gen=path.join(root,'knowledge','generated'),loc=path.join(root,'knowledge','local');
 const prevManifest=B.recorded(root),bo={useGit:!!(prevManifest&&prevManifest.hashedBy==='git-index'),commit:prevManifest?prevManifest.source:null};
 const res=B.generate(root,bo);B.write(root,res);
 const history=opts.history||P.readHistory(root,{max:opts.max||600,known:new Set(res.graph.nodes.map(function(n){return n.id;}))}).commits;
 const prevParams=readJson(path.join(gen,'predict-params.json')),prevEval=readJson(path.join(gen,'predict-eval.json'));
 const t=P.tune(history,res.graph,{params:prevParams&&prevParams.params,k:opts.k,minTest:opts.minTest,margin:opts.margin});
 fs.writeFileSync(path.join(gen,'predict-params.json'),JSON.stringify({schema:'codex-knowledge-predict-params/1',params:t.params,decision:t.decision,reason:t.reason,validation:t.validation},null,1)+'\n');
 fs.writeFileSync(path.join(gen,'predict-eval.json'),JSON.stringify(t.final,null,1)+'\n');
 const flipped=!!prevEval&&prevEval.adopt!==t.final.adopt,changed=t.decision!=='kept'||flipped||!prevEval;
 const report={at:new Date().toISOString(),files:res.manifest.counts.files,edges:res.graph.stats.edges,commits:history.length,decision:t.decision,params:t.params,adopt:t.final.adopt,reason:t.final.reason,recall:t.final.recall};
 fs.mkdirSync(path.join(loc,'proposals'),{recursive:true});
 fs.appendFileSync(path.join(loc,'loop-log.jsonl'),JSON.stringify(report)+'\n');
 let proposal=null;
 if(changed){
  const n=String(fs.readdirSync(path.join(loc,'proposals')).length+1).padStart(3,'0');
  proposal=path.join('knowledge','local','proposals',n+'-predictor-'+t.decision+'.md');
  fs.writeFileSync(path.join(root,proposal),['LESSON PROPOSAL (not canon, not a record of anything real)','Source: the local knowledge loop, '+report.at+'.','Nothing here was written into runbooks, playbooks, skills or canon. A person decides whether to keep it.','',
   'Decision: '+t.decision+' ('+t.reason+')','Settings now: alpha '+t.params.alpha+', beta '+t.params.beta,'Held-out result: '+t.final.reason,'Recall at '+t.final.k+': baseline '+t.final.recall.baseline+', graph only '+t.final.recall.graphOnly+', model '+t.final.recall.model+' on '+t.final.usable+' usable commits.','',
   'Reviewer decision (a person fills this in): approve / hold / reject','Reviewer notes:',''].join('\n'));}
 return {report:report,proposal:proposal};}
module.exports={runOnce:runOnce};
if(require.main===module){
 const a=process.argv.slice(2),root=path.join(__dirname,'..','..'),i=a.indexOf('--every');
 const pass=function(){const r=runOnce(root);console.log('knowledge loop: '+r.report.decision+'; model '+(r.report.adopt?'ADOPTED':'not adopted')+' ('+r.report.reason+')'+(r.proposal?'; proposal '+r.proposal:''));};
 pass();
 if(i>=0){const m=Math.max(1,Number(a[i+1])||10);console.log('repeating every '+m+' minutes; Ctrl+C to stop');setInterval(function(){try{pass();}catch(e){console.error('knowledge loop: '+e.message);}},m*60000);}}
