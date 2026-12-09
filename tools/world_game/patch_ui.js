/* tools/world_game/patch_ui.js: adds the Lots game UI loader line to docs/index.html, right after the Lots layer loader. Safe to run twice. Keeps the file's line endings.
   Run from the repository root:  node tools/world_game/patch_ui.js
   The line only does anything when the address has ?game=on, loads four files from world/lots/ui/ on the same site, and mounts the HUD. No other site is contacted. */
const fs=require("fs"),path=require("path");
const UI=String.raw`<script>if(/[?&]game=on\b/.test(location.search)){document.write('<link rel="stylesheet" href="world/lots/ui/tokens.css">');["ui-core","icons","hud"].forEach(function(n){document.write('<script src="world/lots/ui/'+n+'.js"><\/script>');});document.write('<script>try{window.LotsHud&&LotsHud.mount(window);}catch(e){}<\/script>');}</script>`;
function patch(html){
 if(html.indexOf("world/lots/ui/hud.js")>=0||html.indexOf("'+n+'.js")>=0&&html.indexOf("world/lots/ui/")>=0)return {html:html,error:null,changed:false};
 const eol=html.indexOf("\r\n")>=0?"\r\n":"\n",lines=html.split(/\r?\n/),hits=[];
 lines.forEach((l,i)=>{if(l.indexOf("LotsLayer.install(window)")>=0&&l.indexOf("world/lots/layer.js")>=0)hits.push(i);});
 if(hits.length!==1)return {html:html,error:hits.length?"the Lots loader line appears more than once":"the Lots loader line was not found; run tools/world_game/patch_page.js first",changed:false};
 lines.splice(hits[0]+1,0,UI);return {html:lines.join(eol),error:null,changed:true};}
if(require.main===module){
 const file=path.join(__dirname,"..","..","docs","index.html"),src=fs.readFileSync(file,"utf8"),r=patch(src);
 if(r.error){console.error("not patched: "+r.error);process.exit(1);}
 if(!r.changed){console.log("already patched, nothing to do");}else{fs.writeFileSync(file,r.html);console.log("patched docs/index.html");}}
module.exports={patch:patch,UI:UI};
