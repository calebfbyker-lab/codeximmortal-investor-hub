/* tools/world_game/patch_hud_conflict.js: anchored patch (run after patch_hud_verbs.js) that puts the conflict and weapon actions back in the HUD next to the ten verbs.
   WHY: with &verbs=on the City menu listed only the ten verbs of verbs.js. Campaign, Rival, Truce, Fight, the Weapon Lab and the watch Mesh were still there in actions.js but nothing in the HUD offered them, because compete and build only pick one of them for the agent.
   WHAT IT CHANGES (four anchored edits, each anchor must appear exactly once, and the marker LOTS-CONFLICT-ITEMS makes a second run do nothing):
     1. cityAgent takes an optional second argument: true asks for the actions.js agent even when verbs are on;
     2. the errand arrival handler resolves a conflict id (campaign, rival, truce, fight, buildLab, buildMesh) with the actions.js agent, not the verb module;
     3. conflictItems(s) lists those six as City items (labels: Campaign, Rival, Truce, Fight, Weapon Lab, Watch Mesh) only when verbs are on, allCity(s) joins them to the ten verbs, and topVerb picks the best of all sixteen;
     4. the City menu opens with allCity(s).
   Every one runs through the same rules as before: the kernel's own costs, caps and freezes, the steward's war freeze, one manual city action per sim per season, and the errand walk to the place (VENUE_FOR). Nothing here declares or settles a war, certifies an item or edits canon.
   Usage: node tools/world_game/patch_hud_conflict.js [path]   (default docs/world/lots/ui/hud.js; --check only reports). Tests: node --test tools/world_game/hud-conflict-patch.test.js */
"use strict";
var fs=require("node:fs"),path=require("node:path");
var MARK="/* LOTS-CONFLICT-ITEMS */";
var DEFS=MARK+'\nvar CONFLICT=[["campaign","Campaign","crown"],["rival","Rival","compliment"],["truce","Truce","hug"],["fight","Fight","workout"],["buildLab","Weapon Lab","logic"],["buildMesh","Watch Mesh","follow"]],CONFLICT_IDS=CONFLICT.map(function(d){return d[0];});\n'+
' function verbsOn(){return !!(root.__verbs&&typeof root.__verbs.active==="function"&&root.__verbs.active());}\n'+
' function conflictItems(s){var c,items=[],st,sc,season,done;if(!verbsOn())return items;c=cityAgent(s,true);if(!c)return items;\n'+
'  st=c.A.store(c.ks);sc=c.A.plan(c.ks,c.agent);season=c.ks.season||0;\n'+
'  done=st.log.some(function(e){return e.manual&&e.agent===c.agent.id&&e.season===season;});\n'+
'  CONFLICT.forEach(function(d){var id=d[0],why=null;\n'+
'   if(s.errand)why="Away on an errand";else if(done)why="Already acted this season";else if((st.cool[c.agent.id+":"+id]||0)>season)why="Used recently";else if(!(sc[id]>0))why="Not possible now";\n'+
'   items.push({id:"city:"+id,label:d[1],icon:d[2],score:sc[id]||0,reason:why,run:function(){return cityGo(c,id,s);}});});\n'+
'  return items;}\n'+
' function allCity(s){return cityItems(s).concat(conflictItems(s));}\n'+
' function topVerb(s){var it=allCity(s).filter(function(x){return !x.reason;});';
var EDITS=[
 {name:"city agent can ask for the actions.js agent",
  find:'function cityAgent(s){var G=root.__game,A=(root.__verbs&&typeof root.__verbs.active==="function"&&root.__verbs.active()&&root.WorldGameVerbs)||root.WorldGameActions,ks,hid,i,list=[],a;',
  put:'function cityAgent(s,old){var G=root.__game,A=(!old&&root.__verbs&&typeof root.__verbs.active==="function"&&root.__verbs.active()&&root.WorldGameVerbs)||root.WorldGameActions,ks,hid,i,list=[],a;'},
 {name:"errand arrival uses the right agent for a conflict id",
  find:'E.on("city",function(sim,then){var cc=cityAgent(sim),res;',
  put:'E.on("city",function(sim,then){var cc=cityAgent(sim,!!then&&CONFLICT_IDS.indexOf(then.id)>=0),res;'},
 {name:"conflict items and the best of all",
  find:'function topVerb(s){var it=cityItems(s).filter(function(x){return !x.reason;});',
  put:DEFS},
 {name:"the City menu lists all of them",
  find:'openMenu("City actions",cityItems(s),lastPtr.x,lastPtr.y)',
  put:'openMenu("City actions",allCity(s),lastPtr.x,lastPtr.y)'}];
function count(src,s){var n=0,i=src.indexOf(s);while(i>=0){n++;i=src.indexOf(s,i+s.length);}return n;}
function apply(src){var out=src,i,n,e;
 if(src.indexOf(MARK)>=0)return {ok:true,changed:false,text:src,reason:"already applied"};
 for(i=0;i<EDITS.length;i++){e=EDITS[i];n=count(out,e.find);
  if(n===0)return {ok:false,changed:false,text:src,reason:"anchor not found: "+e.name+(i===0?" (run patch_hud_verbs.js first)":"")};
  if(n>1)return {ok:false,changed:false,text:src,reason:"anchor found "+n+" times: "+e.name};
  out=out.replace(e.find,function(){return e.put;});}
 try{new Function(out);}catch(err){return {ok:false,changed:false,text:src,reason:"patched text does not parse: "+err.message};}
 return {ok:true,changed:true,text:out,reason:"applied"};}
if(require.main===module){
 var args=process.argv.slice(2),check=args.indexOf("--check")>=0,file=args.filter(function(a){return a!=="--check";})[0]||path.join(__dirname,"..","..","docs","world","lots","ui","hud.js");
 var src=fs.readFileSync(file,"utf8"),r=apply(src);
 if(!r.ok){console.error("hud conflict patch refused: "+r.reason);process.exit(1);}
 if(r.changed&&!check)fs.writeFileSync(file,r.text);
 console.log("hud conflict patch: "+(r.changed?(check?"would apply":"applied"):r.reason)+" ("+file+")");}
module.exports={apply:apply,EDITS:EDITS,MARK:MARK};
