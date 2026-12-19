/* tools/world_game/patch_figures_diag.js: makes the classic city's walking figures easier to trust and to debug. Edits docs/city-agents.js only.
   WHY: the agent layer (1) blanks the ambient walkers on every frame even when it is not drawing its own registry figures (any district filter other than all, commercial or crx, or a registry file that never loaded), so no figures walk at all; and (2) wraps its drawing in a catch that throws every error away, so a failure there is invisible.
   WHAT (three exact, single-match, single-line edits; a missing or repeated anchor refuses the whole patch and writes nothing; marker LOTS-FIG-DIAG makes a second run do nothing):
     1. the ambient walkers are blanked only while the registry figures are really being drawn (crxOn()).
     2. the first error in the agent layer's drawing is written to the console once and kept in window.__crxErr.
     3. window.__crxDiag() reports agents, road points, runs, handoffs, builds, whether the registry figures are on, the filter, reduced motion, the mover and vertex counts of the upgrade layer and the first drawing error; the same report is logged once to the console 4 seconds after load as "[figures] {...}".
   The anchors other layers rely on (window.__crx={count:, the crxLogic and dt lines city-motion-fix.js edits, function crxSay) are left exactly as they are.
   Usage from the repository root: node tools/world_game/patch_figures_diag.js   (add --check to write nothing). Tests: node --test tools/world_game/figures-diag.test.js */
"use strict";
const fs=require("fs"),path=require("path");
const MARK="/*LOTS-FIG-DIAG*/";
const DIAG='window.__crxDiag=function(){var c=window.__city||{},e=window.__crxErr;return {agents:CRX.length,graph:V.length,runs:RUN.length,handoffs:crxHand,built:crxBuilt,crxOn:crxOn(),filter:filter,reduced:reduced,movers:c.movers?c.movers():null,dynVerts:c.dynVerts?Math.round(c.dynVerts()):null,drawError:e?String(e.message||e):null};};setTimeout(function(){try{console.info("[figures] "+JSON.stringify(window.__crxDiag()));}catch(e){}},4000);';
const EDITS=[
 {name:"ambient walkers are blanked only while the registry figures are drawn",find:'if(typeof AMB!=="undefined"){sv=AMB;AMB=[];}',put:MARK+'if(typeof AMB!=="undefined"&&crxOn()){sv=AMB;AMB=[];}'},
 {name:"the first drawing error is reported once",find:'}catch(e){}};',put:'}catch(e){if(!window.__crxErr){window.__crxErr=e;try{console.warn("agent layer draw error: "+(e&&e.message?e.message:e));}catch(e2){}}}};'},
 {name:"diagnostic report",find:'var GATE80=0,GATE81=0;',put:'var GATE80=0,GATE81=0;'+DIAG}];
function count(t,s){let n=0,i=-1;while((i=t.indexOf(s,i+1))>=0)n++;return n;}
function parses(t){try{new Function(t);return true;}catch(e){return false;}}
function patch(src){
 if(src.indexOf("LOTS-FIG-DIAG")>=0)return {text:src,error:null,changed:false};
 let out=src;
 for(const e of EDITS){const n=count(out,e.find);
  if(n!==1)return {text:src,error:e.name+": anchor found "+n+" times, expected 1",changed:false};
  out=out.replace(e.find,function(){return e.put;});}
 if(parses(src)&&!parses(out))return {text:src,error:"the patched file does not parse",changed:false};
 return {text:out,error:null,changed:true};}
function run(root,check){
 const file=path.join(root,"docs","city-agents.js");if(!fs.existsSync(file))return {ok:false,reason:"docs/city-agents.js not found"};
 const src=fs.readFileSync(file,"utf8"),r=patch(src);if(r.error)return {ok:false,reason:r.error};
 if(r.changed&&!check)fs.writeFileSync(file,r.text);return {ok:true,changed:r.changed,wrote:r.changed&&!check};}
if(require.main===module){
 const res=run(path.join(__dirname,"..",".."),process.argv.indexOf("--check")>=0);
 if(!res.ok){console.error("not patched: "+res.reason);process.exit(1);}
 console.log(!res.changed?"already patched, nothing to do":res.wrote?"patched docs/city-agents.js (walkers kept outside the registry view, errors logged once, __crxDiag() added)":"would patch docs/city-agents.js (check only, nothing written)");}
module.exports={patch,run,EDITS,MARK};
