'use strict';
/* patch_page_ci_copy.js: fixes the stale test copy on the city page with exact anchored edits.
   docs/index.html: the facts list said "8 demo tests, run locally (not CI)". CI is set up for the world game
   tests, but GitHub Actions runs on this repository currently fail at startup (account-level issue), so the
   copy says tests are set up to run in CI instead of claiming they run on every push. It is count-free so it
   cannot go stale when test files are added. Change the wording again once Actions runs are green.
   The patcher accepts either older line (the original stale line, or the intermediate "run in CI on every push" line).
   It writes nothing unless exactly one older line is found (or the new line is already present), so it can be
   run twice safely. Run from the repo root: node tools/world_game/patch_page_ci_copy.js */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','..');
const FILE=path.join(ROOT,'docs','index.html');
const NEW='<li><strong>CI</strong><span>world-game tests are set up to run in CI</span></li>';
const OLD=[
 '<li><strong>8</strong><span>demo tests, run locally (not CI)</span></li>',
 '<li><strong>CI</strong><span>world-game tests run in CI on every push</span></li>'];
function count(s,t){return s.split(t).length-1;}
function patch(text){
 const out={html:text,changed:false,error:null};
 if(text.indexOf(NEW)>=0)return out;
 let hits=0,found=null;
 OLD.forEach(function(o){const n=count(text,o);hits+=n;if(n===1)found=o;});
 if(hits!==1||!found){out.error='the facts line was found '+hits+' times, expected 1';return out;}
 out.html=text.replace(found,function(){return NEW;});out.changed=true;return out;}
module.exports={patch:patch,NEW:NEW,OLD:OLD};
if(require.main===module){
 const text=fs.readFileSync(FILE,'utf8');
 const r=patch(text);
 if(r.error){console.error('patch_page_ci_copy: '+r.error+'. Nothing was written.');process.exit(1);}
 if(!r.changed){console.log('patch_page_ci_copy: already patched, nothing to do.');process.exit(0);}
 fs.writeFileSync(FILE,r.html);
 console.log('patch_page_ci_copy: patched docs/index.html');}
