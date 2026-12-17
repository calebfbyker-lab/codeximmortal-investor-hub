/* tools/world_game/patch_v2_graph.js: anchored patch that hands the city's road graph and walking helpers to the World v2 preview, so Lots layers that need them (errands, regions, transit) get what they get on the classic view.
   WHY: city.js (the classic renderer) builds the road graph V and the walking functions inside its own scope, and keeps running underneath the v2 preview. The classic CityAPI passes them to layers as ctx.V, ctx.near, ctx.path, ctx.walk and ctx.agent;
   the v2 CityAPI (world/cityapi.js) replaces it with ?world=on and passes null, so every layer that needs the roads does nothing there. This patch closes that gap without a second copy of the graph: v2 reads the very same V the classic city walks.
   TWO FILES, each edit anchored to text that must appear exactly once (marker LOTS-V2-GRAPH makes a second run do nothing; if either file refuses, nothing is written):
     1. docs/city-agents.js: the window.__crx object (injected into city.js) gains graph() (returns the live V, which crxBuild reassigns, so it is read on every call), near(x,z), path(a,b), walk(agent,dt) and agent(id).
     2. docs/world/cityapi.js: frame() fills ctx.V, ctx.near, ctx.path, ctx.walk and ctx.agent from window.__crx when it has graph(); without it they stay null exactly as before. ctx.role stays null (the chain table is not part of __crx).
   NOT done here: v2 does not yet DRAW the figures, and its building layout (world/layout.js) has no entry for the Workshop Yard district, so the yard's pads and roads are in V but not drawn in v2.
   Usage: node tools/world_game/patch_v2_graph.js [--check] [repoRoot]. Tests: node --test tools/world_game/v2-graph-patch.test.js */
"use strict";
var fs=require("node:fs"),path=require("node:path");
var MARK="LOTS-V2-GRAPH";
var ACC="graph:function(){return V;},near:function(x,z){return crxNear(x,z);},path:function(a,b){return crxPath(a,b);},walk:function(a,dt){return crxWalk(a,dt);},agent:function(id){return CMAP[id]||null;},";
var BRIDGE="/*"+MARK+"*/var Gb=(typeof self!==\"undefined\"&&self.__crx&&typeof self.__crx.graph===\"function\")?self.__crx:null;if(Gb){try{c.V=Gb.graph();c.near=Gb.near;c.path=Gb.path;c.walk=Gb.walk;c.agent=Gb.agent;}catch(e){}}";
var FILES=[
 {rel:path.join("docs","city-agents.js"),marker:MARK,edits:[
  {name:"__crx gains the graph accessors",find:"verts:function(){return V.length;},",put:"verts:function(){return V.length;},/*"+MARK+"*/"+ACC}]},
 {rel:path.join("docs","world","cityapi.js"),marker:MARK,edits:[
  {name:"frame() fills the road graph from __crx",find:"agent:nul,role:nul,walk:null,path:null,near:null,V:null};",put:"agent:nul,role:nul,walk:null,path:null,near:null,V:null};"+BRIDGE}]}];
function count(src,s){var n=0,i=src.indexOf(s);while(i>=0){n++;i=src.indexOf(s,i+s.length);}return n;}
function apply(src,file){var out=src,i,e,n;
 if(src.indexOf(file.marker)>=0)return {ok:true,changed:false,text:src,reason:"already applied"};
 for(i=0;i<file.edits.length;i++){e=file.edits[i];n=count(out,e.find);
  if(n===0)return {ok:false,changed:false,text:src,reason:file.rel+": anchor not found: "+e.name};
  if(n>1)return {ok:false,changed:false,text:src,reason:file.rel+": anchor found "+n+" times: "+e.name};
  out=out.replace(e.find,function(){return e.put;});}
 try{new Function(out);}catch(err){return {ok:false,changed:false,text:src,reason:file.rel+": the patched text does not parse: "+err.message};}
 return {ok:true,changed:true,text:out,reason:"applied"};}
function applyAll(root,check){var results=[],i,r,src,file;
 for(i=0;i<FILES.length;i++){file=FILES[i];src=fs.readFileSync(path.join(root,file.rel),"utf8");r=apply(src,file);results.push({file:file,r:r});if(!r.ok)return {ok:false,wrote:false,results:results,reason:r.reason};}
 var changed=results.some(function(x){return x.r.changed;});
 if(changed&&!check)for(i=0;i<results.length;i++)if(results[i].r.changed)fs.writeFileSync(path.join(root,results[i].file.rel),results[i].r.text);
 return {ok:true,wrote:changed&&!check,would:changed,results:results,reason:"applied"};}
if(require.main===module){
 var args=process.argv.slice(2),check=args.indexOf("--check")>=0,root=args.filter(function(a){return a!=="--check";})[0]||path.join(__dirname,"..","..");
 var res=applyAll(root,check);
 if(!res.ok){console.error("v2 graph patch refused: "+res.reason);process.exit(1);}
 console.log("v2 graph patch: "+(res.would?(check?"would apply":"applied"):"already applied")+" ("+root+")");}
module.exports={FILES:FILES,MARK:MARK,ACC:ACC,BRIDGE:BRIDGE,apply:apply,applyAll:applyAll};
