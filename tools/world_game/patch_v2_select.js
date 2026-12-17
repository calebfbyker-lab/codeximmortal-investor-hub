/* tools/world_game/patch_v2_select.js: anchored patch that turns on click-select in the World v2 preview. Needs docs/world/pick.js (pure ray picking, with its own tests).
   WHY: v2 hides the classic canvas, so clicks never reach the classic picker, and the classic picker uses the classic camera, which v2 does not move. v2 therefore picks with its own camera.
   THREE FILES, each edit anchored to text that must appear exactly once (marker LOTS-V2-SELECT makes a second run do nothing; if any file refuses, nothing is written):
     1. docs/world/boot.js: a tap (press and release under 500 ms and 6 px, one finger, no shift) on the v2 canvas calls WorldPick.tap(), which picks the building under the pointer, flies the camera to it
        and draws a yellow outline round it (a CityAPI frame hook named v2-select, so it uses one of the 16 frame-hook slots). boot.js loads world/pick.js itself if the page has not. The stage button and the
        header comment stop saying that click-select is missing.
     2. docs/city-agents.js: window.__crx gains selectNode(id), which calls the classic select() on the node with that id, so the same info panel opens that a classic click opens (what it is, what is not yet true).
        Sandbox sims are not nodes and only get the fly-to and the outline.
     3. docs/world/game/select.js: window.__gameSelect gains click(x,y), so a tap that hits no building goes to the game's own house picking, which then works on v2 too.
   NOT done: walking figures and cars cannot be picked (they are not drawn on v2 yet); no hover highlight; keyboard selection.
   Usage: node tools/world_game/patch_v2_select.js [--check] [repoRoot]. Tests: node --test tools/world_game/v2-select.test.js */
"use strict";
var fs=require("node:fs"),path=require("node:path");
var MARK="LOTS-V2-SELECT";
var SELECT_NODE="selectNode:function(id){var i;for(i=0;i<NODES.length;i++)if(NODES[i].id===id){select(NODES[i]);return true;}return false;},";
var BLOCK="/*"+MARK+"*/\n var tap=null,selV2=null;\n"+
" if(!W.WorldPick){var ps=doc.createElement(\"script\");ps.src=\"world/pick.js\";ps.async=true;(doc.head||doc.documentElement).appendChild(ps);}\n"+
" cv.addEventListener(\"pointerdown\",function(e){tap=(e.button===0&&!e.shiftKey&&Object.keys(ptr).length<2)?{x:e.clientX,y:e.clientY,t:performance.now()}:null;});\n"+
" cv.addEventListener(\"pointermove\",function(e){if(tap&&(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>5||Object.keys(ptr).length>1))tap=null;});\n"+
" cv.addEventListener(\"pointerup\",function(e){var t=tap,P=W.WorldPick;tap=null;if(!t||!P||!P.isTap(t,{x:e.clientX,y:e.clientY,t:performance.now()},500,6))return;\n"+
"  var r=cv.getBoundingClientRect(),mt=C.matrices(cam,cv.width/cv.height),gs=W.__gameSelect,cx=W.__crx;\n"+
"  P.tap({M:Mx,ivp:mt.ivp,eye:mt.eye,px:e.clientX-r.left,py:e.clientY-r.top,w:r.width,h:r.height,boxes:M.pickBoxes(),byId:M.byId,\n"+
"   setSel:function(id){selV2=id;dirty=true;},flyTo:flyTarget,selectNode:cx&&cx.selectNode,gameClick:gs&&gs.click,gameClear:gs&&gs.select&&function(){gs.select(null);}});});\n"+
" if(CA)CA.api.onFrame(\"v2-select\",function(c){var o=selV2?M.byId(selV2):null;if(o&&c.lineBox)c.lineBox(c.DL,o.x,0,o.z,o.w+.8,o.topY+.4,o.d+.8,[1,.85,.3]);});";
var DBL="cv.addEventListener(\"dblclick\",function(){fly(C.views.city());});";
var FILES=[
 {rel:path.join("docs","world","boot.js"),marker:MARK,edits:[
  {name:"tap handling and the outline hook",find:DBL,put:DBL+"\n "+BLOCK},
  {name:"stage button text",find:"Not drawn yet: figures, cars, builds; click-select.",put:"Not drawn yet: figures, cars, builds. Click a building to select it."},
  {name:"header comment",find:"and clicking a building does not select it yet.",put:"and clicking a walking figure or car does not select it yet (a building does: world/pick.js, tools/world_game/patch_v2_select.js)."}]},
 {rel:path.join("docs","city-agents.js"),marker:MARK,edits:[
  {name:"__crx gains selectNode",find:"verts:function(){return V.length;},",put:"verts:function(){return V.length;},/*"+MARK+"*/"+SELECT_NODE}]},
 {rel:path.join("docs","world","game","select.js"),marker:MARK,edits:[
  {name:"__gameSelect gains click",find:"selection:ctrl.selection,select:ctrl.select};",put:"selection:ctrl.selection,select:ctrl.select,/*"+MARK+"*/click:ctrl.click};"}]}];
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
 if(!fs.existsSync(path.join(root,"docs","world","pick.js")))return {ok:false,wrote:false,results:results,reason:"docs/world/pick.js is missing: pull first"};
 for(i=0;i<FILES.length;i++){file=FILES[i];src=fs.readFileSync(path.join(root,file.rel),"utf8");r=apply(src,file);results.push({file:file,r:r});if(!r.ok)return {ok:false,wrote:false,results:results,reason:r.reason};}
 var changed=results.some(function(x){return x.r.changed;});
 if(changed&&!check)for(i=0;i<results.length;i++)if(results[i].r.changed)fs.writeFileSync(path.join(root,results[i].file.rel),results[i].r.text);
 return {ok:true,wrote:changed&&!check,would:changed,results:results,reason:"applied"};}
if(require.main===module){
 var args=process.argv.slice(2),check=args.indexOf("--check")>=0,root=args.filter(function(a){return a!=="--check";})[0]||path.join(__dirname,"..","..");
 var res=applyAll(root,check);
 if(!res.ok){console.error("v2 select patch refused: "+res.reason);process.exit(1);}
 console.log("v2 select patch: "+(res.would?(check?"would apply":"applied"):"already applied")+" ("+root+")");}
module.exports={FILES:FILES,MARK:MARK,SELECT_NODE:SELECT_NODE,BLOCK:BLOCK,apply:apply,applyAll:applyAll};
