/* tools/world_game/patch_hud_verbs.js: anchored patch that puts the verb catalog v2 on the Lots HUD (docs/world/lots/ui/hud.js).
   WHY: the bottom bar and the City menu only knew the ten old actions (world/game/actions.js). With &verbs=on the ten verbs of world/game/verbs.js (gather, invest, train, build, renovate, create, ally, trade, compete, report) are the real ones,
   and nothing in the HUD asked for them.
   WHAT IT CHANGES (six anchored edits, each anchor must appear exactly once):
     1. adds VERBS, the ten verb buttons (label and icon), after the CITY list, and a marker comment (LOTS-VERB-BAR) that makes a second run do nothing;
     2. cityAgent uses WorldGameVerbs when window.__verbs.active() says verbs are on, otherwise WorldGameActions as before, so the plan, the resolve and the store all come from the verb module;
     3. cityItems lists VERBS instead of CITY in that case;
     4. every city item carries its plan score;
     5. topVerb(s) picks the best verb that is allowed now;
     6. the bottom bar shows that verb as one tile (three life actions, the best city verb, More, City), and the tile bar key includes it, so the bar redraws when the best verb changes. A verb tile runs the same path as the City menu: errands walk to the place (VENUE_FOR) and the verb runs on arrival.
   Without a city agent (no &agents=on) nothing changes. The patched text must parse and a second run changes nothing.
   Usage: node tools/world_game/patch_hud_verbs.js [path]   (default docs/world/lots/ui/hud.js; --check only reports). Tests: node --test tools/world_game/hud-verbs-patch.test.js */
"use strict";
var fs=require("node:fs"),path=require("node:path");
var MARK="/* LOTS-VERB-BAR */";
var EDITS=[
 {name:"verbs list",
  find:'["barter","Barter","social"],["propose","Propose","build"]];',
  put:'["barter","Barter","social"],["propose","Propose","build"]];\n'+MARK+'\nvar VERBS=[["gather","Gather","cash"],["invest","Invest","cash"],["train","Train","logic"],["build","Build","build"],["renovate","Renovate","build"],["create","Create","logic"],["ally","Ally","social"],["trade","Trade","cash"],["compete","Compete","workout"],["report","Report","crown"]];'},
 {name:"city agent uses the verb module when verbs are on",
  find:'var G=root.__game,A=root.WorldGameActions,ks,hid,i,list=[],a;',
  put:'var G=root.__game,A=(root.__verbs&&typeof root.__verbs.active==="function"&&root.__verbs.active()&&root.WorldGameVerbs)||root.WorldGameActions,ks,hid,i,list=[],a;'},
 {name:"city items list the verbs",
  find:'CITY.forEach(function(d){var id=d[0],why=null;',
  put:'(c.A===root.WorldGameVerbs?VERBS:CITY).forEach(function(d){var id=d[0],why=null;'},
 {name:"city items carry their score",
  find:'items.push({id:"city:"+id,label:d[1],icon:d[2],reason:why,run:function(){return cityGo(c,id,s);}});',
  put:'items.push({id:"city:"+id,label:d[1],icon:d[2],score:sc[id]||0,reason:why,run:function(){return cityGo(c,id,s);}});'},
 {name:"best verb and the bar header",
  find:'function renderSuggestions(s){var ca=!!cityAgent(s),sg=suggestions(s).slice(0,ca?4:5),key=s.id+":"+sg.map(function(x){return x.id+(x.reason?"!":"");}).join(",")+(ca?":city":"");',
  put:'function topVerb(s){var it=cityItems(s).filter(function(x){return !x.reason;});it.sort(function(a,b){return b.score-a.score;});return it[0]||null;}\n function renderSuggestions(s){var ca=!!cityAgent(s),tv=ca?topVerb(s):null,sg=suggestions(s).slice(0,ca?(tv?3:4):5),key=s.id+":"+sg.map(function(x){return x.id+(x.reason?"!":"");}).join(",")+(ca?":city":"")+(tv?":v:"+tv.id:"");'},
 {name:"the verb tile",
  find:'var more=add(N.tiles,"button",TILE+";width:48px;height:48px");',
  put:'if(tv){var vb=add(N.tiles,"button",TILE+";width:48px;height:48px");vb.setAttribute("type","button");vb.setAttribute("data-id","act:"+tv.id);vb.setAttribute("aria-label",tv.label);vb.setAttribute("title",tv.label+" (best city verb now)");vb.appendChild(IC.svg(doc,tv.icon,20));add(vb,"span",CAP,tv.label);bind(vb,function(){return tv.run();});}\n  var more=add(N.tiles,"button",TILE+";width:48px;height:48px");'}];
function count(src,s){var n=0,i=src.indexOf(s);while(i>=0){n++;i=src.indexOf(s,i+s.length);}return n;}
function apply(src){var out=src,i,n,e;
 if(src.indexOf(MARK)>=0)return {ok:true,changed:false,text:src,reason:"already applied"};
 for(i=0;i<EDITS.length;i++){e=EDITS[i];n=count(out,e.find);
  if(n===0)return {ok:false,changed:false,text:src,reason:"anchor not found: "+e.name};
  if(n>1)return {ok:false,changed:false,text:src,reason:"anchor found "+n+" times: "+e.name};
  out=out.replace(e.find,function(){return e.put;});}
 try{new Function(out);}catch(err){return {ok:false,changed:false,text:src,reason:"patched text does not parse: "+err.message};}
 return {ok:true,changed:true,text:out,reason:"applied"};}
if(require.main===module){
 var args=process.argv.slice(2),check=args.indexOf("--check")>=0,file=args.filter(function(a){return a!=="--check";})[0]||path.join(__dirname,"..","..","docs","world","lots","ui","hud.js");
 var src=fs.readFileSync(file,"utf8"),r=apply(src);
 if(!r.ok){console.error("hud patch refused: "+r.reason);process.exit(1);}
 if(r.changed&&!check)fs.writeFileSync(file,r.text);
 console.log("hud patch: "+(r.changed?(check?"would apply":"applied"):r.reason)+" ("+file+")");}
module.exports={apply:apply,EDITS:EDITS,MARK:MARK};
