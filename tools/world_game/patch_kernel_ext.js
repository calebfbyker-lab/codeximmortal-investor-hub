/* tools/world_game/patch_kernel_ext.js: anchored one-line patch that lets kernel.js take weekly inputs from the Lots bridge (house.ext).
   Inserts, once, just before the first "mx.c=Math.max(mx.c,cap[i]);" inside season(), this statement:
     if(h.ext){cap[i]=h.ext.cap+0.1*certified(s,h.id).length;lnk[i]+=h.ext.links;ern[i]=h.ext.earn;res[i]=(1-h.ext.moodShare)*res[i]+h.ext.moodShare*h.ext.mood;}
   Without house.ext the kernel behaves exactly as before. The anchor must appear exactly once, the patched text must parse, and a second run changes nothing.
   Usage: node tools/world_game/patch_kernel_ext.js [path]   (default docs/world/game/kernel.js; --check only reports). Tests: node --test tools/world_game/bridge.test.js */
"use strict";
var fs=require("node:fs"),path=require("node:path");
var ANCHOR="mx.c=Math.max(mx.c,cap[i]);";
var LINE="if(h.ext){cap[i]=h.ext.cap+0.1*certified(s,h.id).length;lnk[i]+=h.ext.links;ern[i]=h.ext.earn;res[i]=(1-h.ext.moodShare)*res[i]+h.ext.moodShare*h.ext.mood;}";
function apply(src){
 var first=src.indexOf(ANCHOR),out;
 if(src.indexOf(LINE)>=0)return {ok:true,changed:false,text:src,reason:"already applied"};
 if(first<0)return {ok:false,changed:false,text:src,reason:"anchor not found"};
 if(src.indexOf(ANCHOR,first+1)>=0)return {ok:false,changed:false,text:src,reason:"anchor found more than once"};
 out=src.slice(0,first)+LINE+src.slice(first);
 try{new Function(out);}catch(e){return {ok:false,changed:false,text:src,reason:"patched text does not parse: "+e.message};}
 return {ok:true,changed:true,text:out,reason:"applied"};}
if(require.main===module){
 var args=process.argv.slice(2),check=args.indexOf("--check")>=0,file=args.filter(function(a){return a!=="--check";})[0]||path.join(__dirname,"..","..","docs","world","game","kernel.js");
 var src=fs.readFileSync(file,"utf8"),r=apply(src);
 if(!r.ok){console.error("kernel patch refused: "+r.reason);process.exit(1);}
 if(r.changed&&!check)fs.writeFileSync(file,r.text);
 console.log("kernel patch: "+(r.changed?(check?"would apply":"applied"):r.reason)+" ("+file+")");}
module.exports={apply:apply,ANCHOR:ANCHOR,LINE:LINE};
