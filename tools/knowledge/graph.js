/* tools/knowledge/graph.js: builds the master graph from the manifest. Nodes are files (with kind and area); edges are references found in the text:
   tests (a test names a module), patches (a patcher names a file it edits), loads (a page names a script), references (anything else).
   Pages also carry the ?flag=on switches they mention. Markdown carries the CI ids it mentions. Deterministic, no timestamps, read-only.
   Limits: it only sees file names written in text. Scripts a page builds from a list of names at run time are not seen. A bare file name that
   exists more than once in the repo is skipped rather than guessed. Part of the knowledge base (knowledge/README.md). */
'use strict';
const fs=require('fs'),path=require('path');
const manifestLib=require('./manifest.js');
const REF=/[A-Za-z0-9_.\/\-]+\.(?:js|json|html|css|md|yml|csv)\b/g;
const MAX_TEXT=1024*1024;
function resolve(from,token,set,bySuffix){
 const t=token.replace(/^\.\//,'');
 const cands=[path.posix.normalize(path.posix.join(path.posix.dirname(from),token)),path.posix.normalize(t)];
 for(const c of cands)if(set.has(c)&&c!==from)return c;
 const clean=t.replace(/^(\.\.\/)+/,'');
 const list=bySuffix[path.posix.basename(clean)]||[];
 const m=list.filter(function(p){return p===clean||p.endsWith('/'+clean);});
 return m.length===1&&m[0]!==from?m[0]:null;}
function edgeType(a,b){
 if(a.kind==='test'&&b.kind!=='test')return 'tests';
 if(a.kind==='patcher'&&b.kind!=='patcher'&&b.kind!=='tool')return 'patches';
 if(a.kind==='page'&&b.kind==='source')return 'loads';
 return 'references';}
function uniq(a){return a.filter(function(x,i){return a.indexOf(x)===i;}).sort();}
function buildGraph(root,manifest){
 const byPath={},bySuffix={},set=new Set();
 manifest.files.forEach(function(f){byPath[f.path]=f;set.add(f.path);const b=path.posix.basename(f.path);(bySuffix[b]=bySuffix[b]||[]).push(f.path);});
 const edges={},nodes=[];
 manifest.files.forEach(function(f){
  const node={id:f.path,kind:f.kind,area:f.area};
  const textual=/\.(js|html|css|md|yml|yaml)$/i.test(f.path)&&f.bytes<=MAX_TEXT&&f.kind!=='data';
  let text='';
  if(textual){text=fs.readFileSync(path.join(root,f.path),'utf8');
   (text.match(REF)||[]).forEach(function(tok){
    const to=resolve(f.path,tok,set,bySuffix);
    if(to){const type=edgeType(f,byPath[to]);edges[f.path+'\t'+to+'\t'+type]={from:f.path,to:to,type:type};}});}
  if(f.kind==='page'){const fl=[];let m;const re=/[?&](\w+)=on\b/g;while((m=re.exec(text)))fl.push(m[1]);if(fl.length)node.flags=uniq(fl);}
  if(/\.md$/.test(f.path)){const ids=uniq((f.path+' '+text.slice(0,4000)).match(/\bCI-\d{3}\b/g)||[]).slice(0,6);if(ids.length)node.ci=ids;}
  nodes.push(node);});
 const list=Object.keys(edges).sort().map(function(k){return edges[k];});
 const byKind={},byType={};
 nodes.forEach(function(n){byKind[n.kind]=(byKind[n.kind]||0)+1;});
 list.forEach(function(e){byType[e.type]=(byType[e.type]||0)+1;});
 const sort=function(o){const r={};Object.keys(o).sort().forEach(function(k){r[k]=o[k];});return r;};
 return {schema:'codex-knowledge-graph/1',manifestDigest:manifest.digest,stats:{nodes:nodes.length,edges:list.length,byKind:sort(byKind),byType:sort(byType)},nodes:nodes,edges:list};}
module.exports={buildGraph:buildGraph,resolve:resolve,edgeType:edgeType};
