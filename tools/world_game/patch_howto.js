"use strict";
/* patch_howto.js: adds a collapsible "How to play (the steward role)" block to the top of the steward panel (docs/world/game/panel.js),
   with two exact, anchored edits, so the rest of the file is never rewritten. The block opens expanded on a fresh game, teaches the steward role
   (tools, goal, pace, and the nothing-is-real caveat) in five short lines, and the player collapses it when done.
   It writes nothing unless every anchor is found exactly once (or the edit is already present), so it can be run twice safely.
   Run from the repo root: node tools/world_game/patch_howto.js   (optional argument: path to another panel.js) */
const fs=require("fs"),path=require("path");
const INTRO=' sec.appendChild(el("p",G.BANNER+" Codex cash is a simulation score, not money. Registry figures are illustrations, not running agents. The houses are also drawn in violet beside their districts in the 3D city above; use Fly to move the camera to one.","margin:0 0 8px;font-size:13px"));';
const HOWTO=String.raw` var how=el("details",null,"margin:0 0 8px;font-size:13px;border:1px solid #c9bfe6;border-radius:6px;padding:4px 8px;background:#fff");
 how.open=true;how.appendChild(el("summary","How to play (the steward role)",null));
 ["You are the steward: the only human with authority here. The seven houses act on their own; you watch the city and step in with the buttons below.",
  "Your tools: Certify or Refuse each tested item, answer escalation cards (watch more is usually right), grant or revoke war permission, and freeze trade, war or the lab when one house grows too strong.",
  "The goal: houses earn a kingship score (the Score column). A challenger must lead for several seasons before a no-confidence vote can crown it, and a king keeps the crown for a few seasons. Watch the Crowns column change.",
  "The pace: Play runs the game; Step 1 season advances carefully. At every season boundary the panel runs the rule check and pauses if something is wrong - fix what it names, then press Play again.",
  "Nothing is real: Codex cash is a simulation score, registry figures are illustrations, and nothing here writes canon or spends money."].forEach(function(t){how.appendChild(el("p",t,"margin:4px 0"));});
 sec.appendChild(how);`;
const OLD_TESTS='Tests: node --test "tools/world_game/*.test.js" */';
const NEW_TESTS='The panel opens with a collapsible How to play that teaches the steward role in the first season. Tests: node --test "tools/world_game/*.test.js" */';
function count(s,t){return s.split(t).length-1;}
function patch(text){
 const r={text:text,changes:[],error:null};
 if(text.indexOf("How to play (the steward role)")>=0)return r;
 const n=count(text,INTRO);
 if(n!==1){r.error="panel intro anchor found "+n+" times, expected 1";return r;}
 r.text=text.replace(INTRO,function(){return INTRO+"\n"+HOWTO;});r.changes.push("inserted the how-to-play block");
 const m=count(r.text,OLD_TESTS);
 if(m===1){r.text=r.text.replace(OLD_TESTS,NEW_TESTS);r.changes.push("noted it in the header");}
 return r;}
module.exports={patch:patch,INTRO:INTRO,HOWTO:HOWTO};
if(require.main===module){
 const file=process.argv[2]||path.join(__dirname,"..","..","docs","world","game","panel.js"),src=fs.readFileSync(file,"utf8"),r=patch(src);
 if(r.error){console.error("patch_howto: "+r.error+". Nothing was written.");process.exit(1);}
 if(!r.changes.length){console.log("patch_howto: already patched, nothing to do.");process.exit(0);}
 try{new Function(r.text);}catch(e){console.error("patch_howto: the patched file does not parse: "+e.message+". Nothing was written.");process.exit(1);}
 fs.writeFileSync(file,r.text);console.log("patch_howto: "+r.changes.join("; ")+" ("+file+")");}
