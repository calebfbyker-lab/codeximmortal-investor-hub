/* tools/knowledge/build.js: generates knowledge/generated/manifest.json and knowledge/generated/graph.json. It writes only inside knowledge/generated.
   Nothing here is read by the game, and nothing here writes canon, runbooks, playbooks or skills. Agents may read the output; they cannot change the generator's rules.
   Usage (from the repo root):
     node tools/knowledge/build.js              write the two files
     node tools/knowledge/build.js --check      exit 1 if the committed files are stale (for CI or a pre-push check)
     node tools/knowledge/build.js --git        take blob shas from the git index (use this on Windows)
     node tools/knowledge/build.js --commit SHA record the commit the tree came from */
'use strict';
const fs=require('fs'),path=require('path');
const M=require('./manifest.js'),G=require('./graph.js');
function serialize(o){return JSON.stringify(o,null,1)+'\n';}
function generate(root,opts){const manifest=M.buildManifest(root,opts);return {manifest:manifest,graph:G.buildGraph(root,manifest)};}
function outFiles(root){const d=path.join(root,'knowledge','generated');return {dir:d,manifest:path.join(d,'manifest.json'),graph:path.join(d,'graph.json')};}
function write(root,res){const o=outFiles(root);fs.mkdirSync(o.dir,{recursive:true});fs.writeFileSync(o.manifest,serialize(res.manifest));fs.writeFileSync(o.graph,serialize(res.graph));return o;}
function stale(root,res){
 const o=outFiles(root),bad=[];
 [[o.manifest,res.manifest],[o.graph,res.graph]].forEach(function(p){let cur=null;try{cur=fs.readFileSync(p[0],'utf8');}catch(e){}if(cur!==serialize(p[1]))bad.push(path.relative(root,p[0]).split(path.sep).join('/'));});
 return bad;}
function recorded(root){try{return JSON.parse(fs.readFileSync(outFiles(root).manifest,'utf8'));}catch(e){return null;}}
module.exports={recorded:recorded,generate:generate,write:write,stale:stale,serialize:serialize,outFiles:outFiles};
if(require.main===module){
 const a=process.argv.slice(2),root=path.join(__dirname,'..','..');
 const ci=a.indexOf('--commit'),opts={useGit:a.indexOf('--git')>=0,commit:ci>=0?a[ci+1]:null};
 if(a.indexOf('--check')>=0){
  const prev=recorded(root);
  if(prev){if(prev.hashedBy==='git-index')opts.useGit=true;if(ci<0)opts.commit=prev.source;}}
 const res=generate(root,opts);
 if(a.indexOf('--check')>=0){
  const bad=stale(root,res);
  if(bad.length){console.error('knowledge: stale generated files: '+bad.join(', ')+'. Run: node tools/knowledge/build.js');process.exit(1);}
  console.log('knowledge: generated files are current ('+res.manifest.counts.files+' files, '+res.graph.stats.edges+' edges).');process.exit(0);}
 write(root,res);
 console.log('knowledge: wrote manifest ('+res.manifest.counts.files+' files, hashed by '+res.manifest.hashedBy+') and graph ('+res.graph.stats.nodes+' nodes, '+res.graph.stats.edges+' edges).');}
