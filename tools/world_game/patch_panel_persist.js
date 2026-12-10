/* tools/world_game/patch_panel_persist.js: wires docs/world/game/persist.js into docs/world/game/panel.js.
   Run from the repo root: node tools/world_game/patch_panel_persist.js
   It makes 10 exact text replacements. If any anchor is missing or appears more than once it changes nothing and says which one.
   Safe to run twice (it stops if the panel already mentions WorldGamePersist). Keeps the file's line endings. */
"use strict";
const fs=require("fs"),path=require("path");
const FILE=path.join(__dirname,"..","..","docs","world","game","panel.js");
const EDITS=[
 ["header note","Nothing is stored; a restart or reload starts a fresh game from the seed.",
  "If world/game/persist.js is loaded first, the game is saved in this browser only (nothing is sent anywhere); Restart or Forget removes it. Without that file nothing is stored."],
 ["header rules","No AI calls, no eval, no innerHTML, no storage.","No AI calls, no eval, no innerHTML; browser storage is touched only by world/game/persist.js."],
 ["setup",",failed=\"\";\n function el(tag,text,css)",
  ",failed=\"\";\n var P=W.WorldGamePersist&&typeof W.WorldGamePersist.session===\"function\"?W.WorldGamePersist.session({game:G,seed:seed,tune:tune,registry:reg}):null,saveNote=\"\",saveEl=null;\n"+
  " function saveText(r){return r.ok?\"Saved in this browser only, at tick \"+r.tick+\". Restart or Forget removes it.\":\"Not saved: \"+r.reason;}\n"+
  " function autoload(){if(!P||!P.has())return;var r=P.load();if(r.ok){s=r.state;saveNote=\"Loaded the game saved in this browser, at tick \"+r.tick+\".\";}else saveNote=\"Saved game not loaded: \"+r.reason;}\n"+
  " function el(tag,text,css)"],
 ["record actions","function act(a){var r=G.act(s,a);if(r&&r.ok===false)warn(r.reason);return r;}",
  "function act(a){var r=G.act(s,a);if(r&&r.ok===false)warn(r.reason);else if(P)P.note(s,a);return r;}"],
 ["buttons","ctl.appendChild(btn(\"Restart\",",
  "if(P){ctl.appendChild(btn(\"Save now\",function(){saveNote=saveText(P.save(s));},\"Save this game in this browser only\"));ctl.appendChild(btn(\"Forget saved game\",function(){P.forget();saveNote=\"Saved game removed from this browser.\";},\"Remove the saved game from this browser\"));}\n ctl.appendChild(btn(\"Restart\","],
 ["restart clears","lastSeason=0;failed=\"\";},\"Start a fresh game from the same seed\"","lastSeason=0;failed=\"\";if(P){P.clear();saveNote=\"\";}},\"Start a fresh game from the same seed\""],
 ["note line","[ctl,status,errBox,live,houses,stew,logBox].forEach(",
  "saveEl=el(\"p\",null,\"margin:4px 0;font-size:12px;color:#5b3fa0\");\n [ctl,status,errBox].concat(P?[saveEl]:[],[live,houses,stew,logBox]).forEach("],
 ["render note","errBox.textContent=failed;","errBox.textContent=failed;saveEl.textContent=saveNote;"],
 ["autosave each season","if(v.season!==lastSeason){lastSeason=v.season;","if(v.season!==lastSeason){lastSeason=v.season;if(P&&v.tick>0)saveNote=saveText(P.save(s));"],
 ["load at start","host.appendChild(sec);render();","host.appendChild(sec);autoload();render();"]
];
function count(t,x){let n=0,i=-1;while((i=t.indexOf(x,i+1))>=0)n++;return n;}
function patch(text){
 if(text.indexOf("WorldGamePersist")>=0)return {skipped:true,text:text};
 const crlf=text.indexOf("\r\n")>=0;let t=crlf?text.replace(/\r\n/g,"\n"):text;
 for(const e of EDITS){const n=count(t,e[1]);if(n!==1)return {error:"anchor \""+e[0]+"\" found "+n+" times (need exactly 1); nothing was changed"};}
 for(const e of EDITS)t=t.split(e[1]).join(e[2]);
 return {text:crlf?t.replace(/\n/g,"\r\n"):t,changed:EDITS.length};}
if(require.main===module){
 const r=patch(fs.readFileSync(FILE,"utf8"));
 if(r.error){console.error(r.error);process.exit(1);}
 if(r.skipped){console.log("panel.js already mentions WorldGamePersist; nothing to do");process.exit(0);}
 fs.writeFileSync(FILE,r.text);console.log("patched panel.js with "+r.changed+" edits");}
module.exports={patch,EDITS,count};
