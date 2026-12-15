#!/usr/bin/env node
/* tools/world_game/patch_errands_page.js: wires the Lots errand controller into the page. Run from the repo root: node tools/world_game/patch_errands_page.js
   It makes four exact-text edits in three files and writes nothing unless every anchor is found exactly once in its file (all or nothing across the three files). Running it again changes nothing.
   docs/index.html: loads world/lots/errands.js after city-link.js and calls LotsErrands.install(window) after LotsCityLink.install(window). The controller starts only when the address has ?game=on&errands=on.
   docs/world/lots/layer.js and docs/world/lots/ui/hud.js: a sim that is away shows "On a city errand" instead of "Chatting" (sim.js marks it busy with the same flag a chat uses). */
"use strict";
var fs=require("fs"),path=require("path"),vm=require("vm");
var base=process.argv[2]||path.join(__dirname,"..","..","docs");
var FILES=[
 {file:path.join(base,"index.html"),done:"world/lots/errands.js",edits:[
  {name:"errands script",find:"document.write('<script src=\"world/lots/city-link.js\"><\\/script>');",rep:"document.write('<script src=\"world/lots/city-link.js\"><\\/script>');document.write('<script src=\"world/lots/errands.js\"><\\/script>');"},
  {name:"errands install",find:"document.write('<script>try{window.LotsCityLink&&LotsCityLink.install(window);}catch(e){}<\\/script>');",rep:"document.write('<script>try{window.LotsCityLink&&LotsCityLink.install(window);}catch(e){}<\\/script>');document.write('<script>try{window.LotsErrands&&LotsErrands.install(window);}catch(e){}<\\/script>');"}]},
 {file:path.join(base,"world","lots","layer.js"),done:"On a city errand",js:true,edits:[
  {name:"layer label",find:"if(s.chat)return \"Chatting\";",rep:"if(s.chat)return s.errand?\"On a city errand\":\"Chatting\";"}]},
 {file:path.join(base,"world","lots","ui","hud.js"),done:"On a city errand",js:true,edits:[
  {name:"hud label",find:"(s.chat?\"Chatting\":s.act?",rep:"(s.chat?(s.errand?\"On a city errand\":\"Chatting\"):s.act?"}]}];
var out=[],i,j,f,src,n,res;
for(i=0;i<FILES.length;i++){f=FILES[i];
 if(!fs.existsSync(f.file)){console.error("not patched: "+f.file+" does not exist. Nothing was changed.");process.exit(1);}
 src=fs.readFileSync(f.file,"utf8");
 if(src.indexOf(f.done)>=0){console.log("already patched: "+f.file);continue;}
 res=src;
 for(j=0;j<f.edits.length;j++){n=res.split(f.edits[j].find).length-1;
  if(n!==1){console.error("not patched: anchor \""+f.edits[j].name+"\" found "+n+" times in "+f.file+" (need exactly 1). Nothing was changed.");process.exit(1);}
  res=res.split(f.edits[j].find).join(f.edits[j].rep);}
 if(f.js){try{new vm.Script(res,{filename:f.file});}catch(e){console.error("not patched: "+f.file+" would not compile ("+e.message+"). Nothing was changed.");process.exit(1);}}
 out.push({file:f.file,text:res,delta:res.length-src.length});}
out.forEach(function(o){fs.writeFileSync(o.file,o.text);console.log("patched: "+o.file+" (+"+o.delta+" characters)");});
