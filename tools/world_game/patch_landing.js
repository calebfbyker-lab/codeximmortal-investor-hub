"use strict";
/* patch_landing.js: adds the three-button launch row (Explore the city / Play the steward game / Watch the live world) to the titleblock of docs/index.html,
   with one exact, anchored edit, so the rest of the page is never rewritten. The row sits under the notice, above the fold, and is the page's front door:
   the game preview and the live world were reachable before only through the small in-stage link or a typed URL.
   It writes nothing unless the anchor is found exactly once (or the edit is already present), so it can be run twice safely.
   Run from the repo root: node tools/world_game/patch_landing.js   (optional argument: path to another index.html) */
const fs=require("fs"),path=require("path");
const LAUNCH=String.raw`<div class="launch-row" id="launch-row" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:var(--sp-3) 0 0">
<a class="launch" href="#city-section" style="display:inline-block;padding:9px 18px;border-radius:var(--radius-l);background:var(--accent);color:#fff;font-size:var(--fs-m);text-decoration:none">Explore the city</a>
<a class="launch" href="?game=on" style="display:inline-block;padding:9px 18px;border-radius:var(--radius-l);background:#5b3fa0;color:#fff;font-size:var(--fs-m);text-decoration:none" title="Reload this page with the game preview. It is a simulation, unfinished and not yet tested in every browser.">Play the steward game</a>
<a class="launch" href="live.html" style="display:inline-block;padding:9px 18px;border-radius:var(--radius-l);background:var(--surface);color:var(--text);border:1px solid var(--border-strong);font-size:var(--fs-m);text-decoration:none" title="A read-only view of the always-on world runner. It changes nothing.">Watch the live world</a>
<span style="font-size:var(--fs-caption);color:var(--text-2)">All three are simulations. Nothing is for sale.</span>
</div>`;
function count(s,t){return s.split(t).length-1;}
function patch(html){
 const r={html:html,changes:[],error:null},eol=html.indexOf("\r\n")>=0?"\r\n":"\n";
 if(html.indexOf('id="launch-row"')>=0)return r;
 const anchor="</div>"+eol+"<main>",n=count(html,anchor);
 if(n!==1){r.error="anchor '</div>"+eol+"<main>' found "+n+" times, expected 1";return r;}
 r.html=html.replace(anchor,function(){return LAUNCH+eol+anchor;});
 r.changes.push("inserted the launch row into the titleblock");
 return r;}
module.exports={patch:patch,LAUNCH:LAUNCH};
if(require.main===module){
 const file=process.argv[2]||path.join(__dirname,"..","..","docs","index.html"),src=fs.readFileSync(file,"utf8"),r=patch(src);
 if(r.error){console.error("patch_landing: "+r.error+". Nothing was written.");process.exit(1);}
 if(!r.changes.length){console.log("patch_landing: already patched, nothing to do.");process.exit(0);}
 fs.writeFileSync(file,r.html);console.log("patch_landing: "+r.changes.join("; ")+" ("+file+")");}
