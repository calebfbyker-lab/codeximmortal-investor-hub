/* tools/world_game/patch_regions_wiring.js: anchored patch that connects regions.js and transit.js to the layer, the errand walker and the page loader.
   NOTHING CHANGES UNTIL THE ADDRESS HAS &regions=on. With the flag off every new line is inert (no regions object, the same linear tile map, the same gate, no extra script runs).
   WHAT IT CHANGES (each anchor must appear exactly once, or for the replace-all edit exactly the stated number of times; all three files are checked first and nothing is written unless every one passes):
     docs/world/lots/layer.js: toWorld uses the placed regions when there are some (linear otherwise); posOf(sim) uses the world position sim.xw while a sim is on the road; setRegions(r) switches it on and drops the old building stamps;
       the one big lawn, road and sidewalks are replaced by one pad per region; L.linear, L.posOf, L.setRegions and L.regions are exposed.
     docs/world/lots/errands.js: the errand walk leaves by the door of the sim's own region (exit hook) instead of the single gate when transit is active, and writes sim.xw while walking.
     docs/index.html: loads regions.js and transit.js and installs transit after the errands.
   Markers (LOTS-REGIONS-WIRING) make a second run do nothing. Usage: node tools/world_game/patch_regions_wiring.js   (--check only reports). Tests: node --test tools/world_game/regions-wiring-patch.test.js */
"use strict";
var fs=require("node:fs"),path=require("node:path");
var MARK="/* LOTS-REGIONS-WIRING */";
var ROOT=path.join(__dirname,"..","..","docs");
var PADS='function pads(c){var D=c.D;regs.regions.forEach(function(g){var p=regs.origin(g.id),home=g.kind==="home";if(!p)return;c.box(D,p.x+g.tw*scale/2,0,p.z+g.th*scale/2,g.tw*scale,.05,g.th*scale,home?[.47,.62,.36]:[.78,.77,.72],home?[MF,3,0,0]:M0);});}\n ';
var FILES=[
 {file:"world/lots/layer.js",edits:[
  {name:"sim positions use posOf",find:'toWorld(s.px,s.py)',put:'posOf(s)',count:5},
  {name:"toWorld uses regions",find:'function toWorld(tx,ty){return [(tx-ox)*scale,(ty-oz)*scale];}',
   put:MARK+'\n var regs=null;function linear(tx,ty){return [(tx-ox)*scale,(ty-oz)*scale];}\n function toWorld(tx,ty){return regs&&regs.placed()?regs.toWorld(tx,ty):linear(tx,ty);}\n function posOf(s){return s.xw?[s.xw[0],s.xw[1]]:toWorld(s.px,s.py);}'},
  {name:"stamps are off with regions",find:'function applyStamps(){',put:'function applyStamps(){if(regs&&regs.placed())return;'},
  {name:"region pads instead of the lawn",find:'ground(c);',put:'if(regs&&regs.placed())pads(c);else ground(c);'},
  {name:"pads function",find:'function venue(c,z){',put:PADS+'function venue(c,z){'},
  {name:"expose the hooks",find:'toWorld:toWorld,stamp:stamp,',put:'toWorld:toWorld,linear:linear,posOf:posOf,setRegions:function(r){regs=r||null;if(regs)rects=[];return !!regs;},regions:function(){return regs;},stamp:stamp,'}]},
 {file:"world/lots/errands.js",edits:[
  {name:"world position while walking",find:'function setPos(s,x,z,prev){var t=toTile(x,z);',put:MARK+'\n function setPos(s,x,z,prev){var t=toTile(x,z);s.xw=[x,z];'},
  {name:"clear it on return",find:'delete s.errand;s.errandNext=S.min+COOLDOWN;',put:'delete s.errand;delete s.xw;s.errandNext=S.min+COOLDOWN;'},
  {name:"exit hook option",find:'getV=o.getV,auto=!!o.auto,',put:'getV=o.getV,exitFn=typeof o.exit==="function"?o.exit:null,auto=!!o.auto,'},
  {name:"leave by the region door",find:'function outPath(s,c,v){var V=getV(),g=c.gate,gt,gp,pts=[],r,rp,i;',put:'function outPath(s,c,v){var V=getV(),g=c.gate,gt,gp,pts=[],r,rp,i,ex=exitFn?exitFn(s):null;if(ex)g={x:ex.x,z:ex.z,vertex:ex.vertex,tile:ex.tile};'},
  {name:"walk to that door",find:'gt=gateTile(c);gp=gridPath(s.px,s.py,gt[0],gt[1]);',put:'gt=ex?ex.tile:gateTile(c);gp=gridPath(s.px,s.py,gt[0],gt[1]);'},
  {name:"install passes the exit",find:'getV:function(){return V;},auto:true});',put:'getV:function(){return V;},exit:function(s){var T=root.LotsTransitInstance;return T&&T.active()?T.exitFor(s):null;},auto:true});'}]},
 {file:"index.html",edits:[
  {name:"load and install transit",find:"document.write('<script>try{window.LotsErrands&&LotsErrands.install(window);}catch(e){}<\\/script>');",
   put:"document.write('<script>try{window.LotsErrands&&LotsErrands.install(window);}catch(e){}<\\/script>');"+"/*LOTS-REGIONS-WIRING*/document.write('<script src=\"world/lots/regions.js\"><\\/script>');document.write('<script src=\"world/lots/transit.js\"><\\/script>');document.write('<script>try{window.LotsTransit&&LotsTransit.install(window);}catch(e){}<\\/script>');"}]}];
function count(src,s){var n=0,i=src.indexOf(s);while(i>=0){n++;i=src.indexOf(s,i+s.length);}return n;}
function applyOne(spec,src){var out=src,i,e,n,want;
 if(src.indexOf("LOTS-REGIONS-WIRING")>=0)return {ok:true,changed:false,text:src,reason:"already applied"};
 for(i=0;i<spec.edits.length;i++){e=spec.edits[i];n=count(out,e.find);want=e.count||1;
  if(n===0)return {ok:false,text:src,reason:spec.file+": anchor not found: "+e.name};
  if(n!==want)return {ok:false,text:src,reason:spec.file+": anchor found "+n+" times, expected "+want+": "+e.name};
  out=out.split(e.find).join(e.put);}
 return {ok:true,changed:true,text:out,reason:"applied"};}
function apply(texts){var res={},i,r;
 for(i=0;i<FILES.length;i++){r=applyOne(FILES[i],texts[FILES[i].file]);if(!r.ok)return {ok:false,reason:r.reason};res[FILES[i].file]=r;}
 for(i=0;i<FILES.length;i++){if(/\.js$/.test(FILES[i].file)){try{new Function(res[FILES[i].file].text);}catch(err){return {ok:false,reason:FILES[i].file+": patched text does not parse: "+err.message};}}}
 return {ok:true,files:res};}
if(require.main===module){
 var check=process.argv.indexOf("--check")>=0,texts={},r2,k;
 FILES.forEach(function(f){texts[f.file]=fs.readFileSync(path.join(ROOT,f.file),"utf8");});
 r2=apply(texts);
 if(!r2.ok){console.error("regions wiring refused: "+r2.reason);process.exit(1);}
 for(k in r2.files){if(r2.files[k].changed&&!check)fs.writeFileSync(path.join(ROOT,k),r2.files[k].text);console.log("regions wiring: "+(r2.files[k].changed?(check?"would apply":"applied"):r2.files[k].reason)+" ("+k+")");}}
module.exports={apply:apply,applyOne:applyOne,FILES:FILES,MARK:MARK};
