/* tools/agents/sandbox.js: tries a proposed change in a THROWAWAY COPY of the repo and reports whether it is safe to look at. It never changes your files.
   A proposal is a list of exact edits (find this once, replace it; append text to the end of a file; or create a new file). Steps:
     1. check the proposal against the rules: only allowed folders; never .git, .github, knowledge/, tools/knowledge, tools/agents, existing tests, package files, brain.json
     2. copy the files git knows about (including your uncommitted changes) into a temp folder and commit them there as the baseline
     3. run every test file; the baseline must be green, otherwise it refuses
     4. apply the edits all or nothing (each find text must match exactly once; JavaScript must still parse), run the tests again
     5. pass only if nothing fails, no test went missing, and (when a score function is given) the score improved
   A pass is exported as a plain-text proposal plus a patch under knowledge/local/proposals (git-ignored). A person applies it. Nothing is committed, merged or deployed.
   Usage: node tools/agents/sandbox.js proposal.json [--export] [--polish] */
'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),vm=require('vm');
const L=require('./llm.js'),R=require('./render.js');
const S=function(n){return {type:'string',maxLength:n};};
const PROPOSAL_SCHEMA={type:'object',required:['title','reason','edits'],additionalProperties:false,properties:{title:S(120),reason:S(400),expected:S(300),
 edits:{type:'array',maxItems:5,items:{type:'object',required:['path'],additionalProperties:false,properties:{path:S(200),find:S(20000),replace:S(20000),create:S(20000),append:S(20000)}}}}};
const HARD=[/^\.git(\/|$)/,/^\.github\//,/^knowledge\//,/^tools\/(knowledge|agents)\//];
const DEFAULT_POLICY={allow:['docs/'],deny:[/^tools\//,/(^|\/)package(-lock)?\.json$/,/(^|\/)node_modules\//,/^docs\/world\/proposals\//,/(^|\/)brain\.json$/],maxBytes:60000};
function clip(s,n){s=String(s);return s.length>n?s.slice(0,n-3)+'...':s;}
function normPath(p){
 if(typeof p!=='string'||!p)return {reason:'empty path'};
 if(/[\\\0:]/.test(p)||p.charAt(0)==='/')return {reason:'path must be relative with forward slashes: '+p};
 const n=path.posix.normalize(p);
 if(n==='..'||n.indexOf('../')===0||n!==p)return {reason:'path is not clean: '+p};
 return {p:n};}
function checkPolicy(proposal,policy){
 const pol=Object.assign({},DEFAULT_POLICY,policy),why=[];let bytes=0;
 if(!proposal.edits.length)why.push('the proposal has no edits');
 proposal.edits.forEach(function(e,i){
  const n=normPath(e.path);if(n.reason){why.push(n.reason);return;}
  const p=n.p,hasC=typeof e.create==='string',hasA=typeof e.append==='string',hasF=typeof e.find==='string'&&typeof e.replace==='string';
  bytes+=(e.create||'').length+(e.append||'').length+(e.find||'').length+(e.replace||'').length;
  if((hasC?1:0)+(hasA?1:0)+(hasF?1:0)!==1)why.push('edit '+(i+1)+': give exactly one of: create, append, or find and replace');
  if(HARD.some(function(re){return re.test(p);}))why.push(p+': protected, agents cannot change it');
  else if(!pol.allow.some(function(a){return p.indexOf(a)===0;}))why.push(p+': outside the allowed folders ('+pol.allow.join(', ')+')');
  else if(pol.deny.some(function(re){return re.test(p);}))why.push(p+': denied by policy');
  if((hasF||hasA)&&/\.test\.js$/.test(p))why.push(p+': existing tests cannot be edited');});
 if(bytes>pol.maxBytes)why.push('the edits are larger than '+pol.maxBytes+' characters');
 return why.filter(function(x,i){return why.indexOf(x)===i;});}
function git(dir,args,extra){return cp.execFileSync('git',['-c','core.autocrlf=false','-c','user.email=agent@local','-c','user.name=agent','-c','commit.gpgsign=false'].concat(args),Object.assign({cwd:dir,maxBuffer:256*1024*1024,stdio:['ignore','pipe','pipe']},extra)).toString('utf8');}
function listFiles(root){
 const out=git(root,['ls-files','-z','--cached','--others','--exclude-standard']);
 return Array.from(new Set(out.split('\0').filter(Boolean))).filter(function(f){try{return fs.statSync(path.join(root,f)).isFile();}catch(e){return false;}});}
function copyRepo(root,dest){
 listFiles(root).forEach(function(f){const to=path.join(dest,f);fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(path.join(root,f),to);});
 git(dest,['init','-q']);git(dest,['add','-A']);git(dest,['commit','-q','--allow-empty','-m','baseline']);}
function findTests(dir){
 const out=[];
 (function rec(rel){
  fs.readdirSync(path.join(dir,rel),{withFileTypes:true}).sort(function(a,b){return a.name<b.name?-1:1;}).forEach(function(e){
   const r=rel?rel+'/'+e.name:e.name;
   if(e.isDirectory()){if(e.name!=='.git'&&e.name!=='node_modules')rec(r);}else if(/\.test\.js$/.test(e.name))out.push(r);});})('');
 return out;}
function runTests(dir,opts){
 const files=findTests(dir);
 if(!files.length)return {error:'no test files found'};
 const env=Object.assign({},process.env,{CI:'1'});delete env.NODE_TEST_CONTEXT;
 const r=cp.spawnSync(process.execPath,['--test','--test-reporter=tap'].concat(files),{cwd:dir,env:env,timeout:(opts&&opts.timeoutMs)||180000,maxBuffer:64*1024*1024,encoding:'utf8'});
 if(r.error)return {error:'could not run the tests: '+r.error.message};
 const out=(r.stdout||'')+(r.stderr||''),m={};
 out.replace(/^\s*(?:#|\u2139)\s*(pass|fail|cancelled)\s+(\d+)/gm,function(_,k,v){m[k]=Number(v);return '';});
 if(m.pass===undefined||m.fail===undefined)return {error:'could not read the test summary'};
 return {pass:m.pass,fail:m.fail+(m.cancelled||0)};}
function applyEdits(dir,edits){
 const mem={},errs=[];
 const get=function(p){if(p in mem)return mem[p];const f=path.join(dir,p);return fs.existsSync(f)?fs.readFileSync(f,'utf8'):null;};
 edits.forEach(function(e){
  const p=e.path,cur=get(p);
  if(typeof e.create==='string'){if(cur!==null)errs.push(p+': already exists, create is only for new files');else mem[p]=e.create;return;}
  if(typeof e.append==='string'){
   if(cur===null){errs.push(p+': file not found');return;}
   const crlf=cur.indexOf('\r\n')>=0,nl=crlf?'\r\n':'\n',txt=crlf?e.append.replace(/\r?\n/g,'\r\n'):e.append;
   mem[p]=cur+(cur.length&&!/\n$/.test(cur)?nl:'')+txt+(/\n$/.test(txt)?'':nl);return;}
  if(cur===null){errs.push(p+': file not found');return;}
  if(!e.find){errs.push(p+': the find text is empty');return;}
  const crlf=cur.indexOf('\r\n')>=0,fix=function(s){return crlf?s.replace(/\r?\n/g,'\r\n'):s;},f=fix(e.find),r=fix(e.replace);
  const n=cur.split(f).length-1;
  if(n!==1){errs.push(p+': the find text matches '+n+' times, it must match exactly once');return;}
  mem[p]=cur.replace(f,function(){return r;});});
 if(!errs.length)Object.keys(mem).forEach(function(p){if(/\.js$/.test(p)){try{new vm.Script(mem[p],{filename:p});}catch(err){errs.push(p+': would not parse ('+err.message+')');}}});
 return {mem:mem,errs:errs};}
function baseInfo(root){try{return {commit:git(root,['rev-parse','--short','HEAD']).trim(),dirty:git(root,['status','--porcelain']).trim().length>0};}catch(e){return {commit:null,dirty:null};}}
function runProposal(root,proposal,opts){
 opts=opts||{};
 const out={verdict:'rejected',reasons:[],base:baseInfo(root),tests:null,score:null,patch:null,proposal:{title:(proposal&&proposal.title)||'(no title)',reason:(proposal&&proposal.reason)||'',files:((proposal&&proposal.edits)||[]).map(function(e){return e&&e.path;})}};
 const bad=L.check(PROPOSAL_SCHEMA,proposal);
 if(bad){out.reasons=['the proposal is malformed: '+bad];return out;}
 out.reasons=checkPolicy(proposal,opts.policy);
 if(out.reasons.length)return out;
 const tmp=fs.mkdtempSync(path.join(opts.tmpRoot||os.tmpdir(),'codex-sbx-'));
 try{
  copyRepo(root,tmp);
  const run=opts.runTests||runTests,before=run(tmp,opts);
  out.tests={before:before,after:null};
  if(before.error||before.fail>0){out.reasons=[before.error?'the baseline tests could not run: '+before.error:'the baseline is not green ('+before.fail+' failing), so a change cannot be judged'];return out;}
  const sBefore=opts.score?opts.score(tmp):null,ap=applyEdits(tmp,proposal.edits);
  if(ap.errs.length){out.reasons=ap.errs;return out;}
  Object.keys(ap.mem).forEach(function(p){const f=path.join(tmp,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,ap.mem[p]);});
  const after=run(tmp,opts);out.tests.after=after;out.verdict='fail';
  if(after.error){out.reasons=['the tests could not run after the change: '+after.error];return out;}
  if(after.fail>0)out.reasons.push(after.fail+' test(s) fail after the change');
  if(after.pass<before.pass)out.reasons.push('fewer tests pass than before ('+after.pass+' vs '+before.pass+')');
  if(opts.score){const sAfter=opts.score(tmp);out.score={before:sBefore,after:sAfter};if(!(sAfter>sBefore+(opts.minGain||0)))out.reasons.push('the score did not improve ('+sBefore+' to '+sAfter+')');}
  if(out.reasons.length)return out;
  git(tmp,['add','-A']);out.patch=git(tmp,['diff','--cached','--no-color']);out.verdict='pass';
  return out;
 }finally{try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}}}
function buildReport(res,agent){
 const p=res.proposal||{},t=res.tests||{},ev=[],title=clip(p.title,100);
 const did=res.verdict==='rejected'?'I did not try "'+title+'" because it broke a rule or could not be applied':'I tried "'+title+'" in a throwaway copy of the repo and it '+(res.verdict==='pass'?'passed':'did not pass');
 res.reasons.slice(0,4).forEach(function(r){ev.push(clip(r,190));});
 if(t.before&&!t.before.error)ev.push('Tests before: '+t.before.pass+' passed, '+t.before.fail+' failed');
 if(t.after&&!t.after.error)ev.push('Tests after: '+t.after.pass+' passed, '+t.after.fail+' failed');
 if(res.score)ev.push('Score before '+res.score.before+', after '+res.score.after);
 if(res.base&&res.base.commit)ev.push('Based on commit '+res.base.commit+(res.base.dirty?' plus your uncommitted changes':''));
 const pass=res.verdict==='pass';
 return {agent:clip(agent||'Sandbox',40),did:clip(did,290),why:clip(p.reason||'no reason was given',290),evidence:ev.slice(0,8),
  unsure:pass?['Passing tests does not prove the change is right for the city or the game','I only ran the tests that exist, so a gap in them would not show']:['I have not looked for another way to do this'],
  need:pass?['Read the patch and tell me whether to keep it, because I cannot apply it myself']:['Nothing right now, unless you want a different attempt']};}
function exportProposal(root,res,message){
 const loc=path.join(root,'knowledge','local'),dir=path.join(loc,'proposals');
 fs.mkdirSync(dir,{recursive:true});
 fs.appendFileSync(path.join(loc,'agent-log.jsonl'),JSON.stringify({at:new Date().toISOString(),verdict:res.verdict,title:res.proposal.title,reasons:res.reasons,base:res.base,tests:res.tests,score:res.score})+'\n');
 if(res.verdict!=='pass')return null;
 const n=String(fs.readdirSync(dir).length+1).padStart(3,'0'),slug=res.proposal.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'change';
 const md=path.join('knowledge','local','proposals',n+'-'+slug+'.md'),patch=path.join('knowledge','local','proposals',n+'-'+slug+'.patch');
 fs.writeFileSync(path.join(root,md),message+'\n\nPROPOSAL (not canon). Files: '+res.proposal.files.join(', ')+'\nTo look at it: open '+patch.split(path.sep).join('/')+'. To apply it yourself: git apply --ignore-whitespace '+patch.split(path.sep).join('/')+'\nReviewer decision (a person fills this in): approve / hold / reject\n');
 fs.writeFileSync(path.join(root,patch),res.patch);
 return {md:md,patch:patch};}
module.exports={runProposal:runProposal,checkPolicy:checkPolicy,applyEdits:applyEdits,normPath:normPath,buildReport:buildReport,exportProposal:exportProposal,runTests:runTests,findTests:findTests,PROPOSAL_SCHEMA:PROPOSAL_SCHEMA,DEFAULT_POLICY:DEFAULT_POLICY};
if(require.main===module){
 const a=process.argv.slice(2),root=path.join(__dirname,'..','..'),file=a.filter(function(x){return x.indexOf('--')!==0;})[0];
 if(!file){console.error('usage: node tools/agents/sandbox.js proposal.json [--export] [--polish]');process.exit(1);}
 (async function(){
  const res=runProposal(root,JSON.parse(fs.readFileSync(file,'utf8'))),report=buildReport(res,'Sandbox');
  const m=a.indexOf('--polish')>=0?await R.polish(report):R.render(report);
  console.log(m.text);
  if(m.source==='template'&&m.reason)console.log('\n(model text not used: '+m.reason+')');
  if(a.indexOf('--export')>=0){const e=exportProposal(root,res,m.text);console.log(e?'\nexported: '+e.md+' and '+e.patch:'\nnothing exported (only a pass is exported); logged to knowledge/local/agent-log.jsonl');}
  process.exit(res.verdict==='pass'?0:2);})();}
