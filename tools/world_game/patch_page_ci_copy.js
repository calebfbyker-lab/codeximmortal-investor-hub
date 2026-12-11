'use strict';
/* patch_page_ci_copy.js: fixes the stale test count copy on the city page with exact anchored edits.
   docs/index.html: the facts list says "8 demo tests, run locally (not CI)"; CI now runs the world game
   tests on every push and PR. The copy becomes count-free ("world-game tests run in CI on every push"),
   so it cannot go stale when test files are added.
   The anchor is checked first. It writes nothing unless the anchor is found exactly once (or the edit is
   already present), so it can be run twice safely. Run from the repo root: node tools/world_game/patch_page_ci_copy.js */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','..');
const FILE=path.join(ROOT,'docs','index.html');
const EDITS=[
 {id:'facts test copy',marker:'world-game tests run in CI on every push',from:'<li><strong>8</strong><span>demo tests, run locally (not CI)</span></li>',to:'<li><strong>CI</strong><span>world-game tests run in CI on every push</span></li>'}];
function count(s,t){return s.split(t).length-1;}
function patch(text){
 const out={html:text,changed:false,error:null};
 for(const e of EDITS){
  if(text.indexOf(e.marker)>=0)continue;
  const n=count(text,e.from);
  if(n!==1){out.error='the anchor for '+e.id+' was found '+n+' times, expected 1';return out;}
  text=text.replace(e.from,function(){return e.to;});out.changed=true;}
 out.html=text;return out;}
module.exports={patch:patch};
if(require.main===module){
 const text=fs.readFileSync(FILE,'utf8');
 const r=patch(text);
 if(r.error){console.error('patch_page_ci_copy: '+r.error+'. Nothing was written.');process.exit(1);}
 if(!r.changed){console.log('patch_page_ci_copy: already patched, nothing to do.');process.exit(0);}
 fs.writeFileSync(FILE,r.html);
 console.log('patch_page_ci_copy: patched docs/index.html');}
