/* tools/knowledge/manifest.js: builds the repo manifest (every tracked file with its git blob sha, size, kind and area).
   Deterministic: sorted paths, no timestamps, so the same tree always gives the same bytes. Read-only: it never writes anything itself.
   Hashing: by default the sha is the git blob sha of the bytes on disk. With useGit the sha comes from "git ls-files -s" (the real repository blob),
   which is the one to compare against a branch. On Windows with autocrlf the two can differ, so use --git there.
   Skips .git, node_modules and knowledge/generated (its own output). Part of the knowledge base (knowledge/README.md). */
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const SKIP_DIRS=['.git','node_modules'];
const GENERATED='knowledge/generated';
function blobSha(buf){const h=crypto.createHash('sha1');h.update('blob '+buf.length+'\0');h.update(buf);return h.digest('hex');}
function sha256(s){return crypto.createHash('sha256').update(s).digest('hex');}
function kindOf(p){
 if(/^\.github\/workflows\//.test(p))return 'workflow';
 if(/^knowledge\/runbooks\/.+\.md$/.test(p)&&!/README\.md$/.test(p))return 'runbook';
 if(/^knowledge\/playbooks\/.+\.md$/.test(p)&&!/README\.md$/.test(p))return 'playbook';
 if(/^knowledge\/skills\/.+\.md$/.test(p)&&!/README\.md$/.test(p))return 'skill';
 if(/\.test\.js$/.test(p))return 'test';
 if(/(^|\/)patch_[^/]*\.js$/.test(p))return 'patcher';
 if(/^tools\/.+\.js$/.test(p))return 'tool';
 if(/\.html$/.test(p))return 'page';
 if(/^docs\/.+\.js$/.test(p))return 'source';
 if(/\.md$/.test(p))return 'doc';
 if(/\.(json|csv)$/.test(p))return 'data';
 if(/\.css$/.test(p))return 'style';
 return 'other';}
const AREAS=[[/^docs\/world\/lots\/ui\//,'lots-ui'],[/^docs\/world\/lots\//,'lots'],[/^docs\/world\/game\//,'world-game'],[/^docs\/world\//,'world-3d'],[/^docs\/a2a\//,'a2a-cards'],[/^docs\//,'site'],
 [/^tools\/world_game\//,'world-game-tools'],[/^tools\/knowledge\//,'knowledge-tools'],[/^tools\//,'tools'],[/^knowledge\//,'knowledge'],[/^\.github\//,'ci']];
function areaOf(p){for(const a of AREAS)if(a[0].test(p))return a[1];return 'repo';}
function walk(root){
 const out=[];
 (function rec(rel){
  const ents=fs.readdirSync(path.join(root,rel),{withFileTypes:true});
  ents.sort(function(a,b){return a.name<b.name?-1:a.name>b.name?1:0;});
  for(const e of ents){
   const r=rel?rel+'/'+e.name:e.name;
   if(e.isDirectory()){if(SKIP_DIRS.indexOf(e.name)>=0||r===GENERATED)continue;rec(r);}
   else if(e.isFile())out.push(r);}
 })('');
 return out;}
function gitShas(root){
 try{
  const txt=cp.execFileSync('git',['ls-files','-s','-z'],{cwd:root,maxBuffer:64*1024*1024,stdio:['ignore','pipe','ignore']}).toString('utf8');
  const m={};
  txt.split('\0').forEach(function(l){const x=/^\d+ ([0-9a-f]{40}) (\d)\t(.*)$/.exec(l);if(x&&x[2]==='0')m[x[3]]=x[1];});
  return m;
 }catch(e){return null;}}
function buildManifest(root,opts){
 opts=opts||{};
 const git=opts.useGit?gitShas(root):null;
 let total=0;
 const files=walk(root).map(function(p){
  const buf=fs.readFileSync(path.join(root,p));total+=buf.length;
  return {path:p,sha:(git&&git[p])||blobSha(buf),bytes:buf.length,kind:kindOf(p),area:areaOf(p)};});
 return {schema:'codex-knowledge-manifest/1',source:opts.commit||null,hashedBy:git?'git-index':'disk-bytes',counts:{files:files.length,bytes:total},digest:sha256(JSON.stringify(files)),files:files};}
module.exports={blobSha:blobSha,sha256:sha256,kindOf:kindOf,areaOf:areaOf,walk:walk,gitShas:gitShas,buildManifest:buildManifest,GENERATED:GENERATED};
