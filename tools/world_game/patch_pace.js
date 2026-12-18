/* tools/world_game/patch_pace.js: gives the Lots life sim a time budget per frame, so a fast game speed slows the clock instead of freezing the page.
   Run from the repository root:  node tools/world_game/patch_pace.js        (add --check to write nothing)
   Today tick() runs up to 40 sim steps per frame at 12x and 40x, however long they take. With this patch the page's layer stops stepping once about 10 ms are used, keeps at most 8 steps of backlog, and counts how often it did so.
   LotsCity.pace() then returns {steps, ms, throttled, budgetMs} for the last frame. A layer made with create() and no budget behaves exactly as before; only install() (the page) turns the budget on.
   Five exact, single-match edits in docs/world/lots/layer.js. A missing or repeated anchor refuses the whole patch and writes nothing. Safe to run twice. No network, eval or storage. */
"use strict";
const fs=require("fs"),path=require("path");
const EDITS=[
 {name:"budget settings",find:'var shown={},boxes=[],declutter=!!opts.declutter;',put:'var shown={},boxes=[],declutter=!!opts.declutter;\n var budget=opts.budgetMs>0?Number(opts.budgetMs):0,clock=opts.now||(budget>0&&typeof performance!=="undefined"&&performance.now?function(){return performance.now();}:null),slow=0,pSteps=0,pMs=0;'},
 {name:"tick start",find:'acc+=dt*speed;var steps=0;',put:'acc+=dt*speed;var steps=0,t0=clock?clock():0,cut=false;'},
 {name:"tick loop",find:'while(acc>=.25&&steps<40){Sim.update(.25);acc-=.25;steps++;}if(steps>=40)acc=0;}',put:'while(acc>=.25&&steps<40){Sim.update(.25);acc-=.25;steps++;if(budget>0&&clock&&acc>=.25&&clock()-t0>budget){cut=true;break;}}if(steps>=40)acc=0;else if(cut){acc=Math.min(acc,2);slow++;}pSteps=steps;pMs=clock?clock()-t0:0;}'},
 {name:"pace reader",find:'tick:tick,draw:draw,',put:'tick:tick,pace:function(){return {steps:pSteps,ms:Math.round(pMs*100)/100,throttled:slow,budgetMs:budget};},draw:draw,'},
 {name:"page turns the budget on",find:'var layer=create({api:api,center:plotFrom(search),declutter:true});',put:'var layer=create({api:api,center:plotFrom(search),declutter:true,budgetMs:10});'}];
const MARK="budgetMs:10";
function count(t,s){let n=0,i=-1;while((i=t.indexOf(s,i+1))>=0)n++;return n;}
function patch(text){
 if(text.indexOf(MARK)>=0)return {text:text,error:null,changed:false};
 const eol=text.indexOf("\r\n")>=0?"\r\n":"\n";let out=text;
 for(const e of EDITS){const n=count(out,e.find);if(n!==1)return {text:text,error:e.name+": anchor found "+n+" times, expected 1",changed:false};
  const put=e.put.replace(/\n/g,eol);out=out.replace(e.find,function(){return put;});}
 return {text:out,error:null,changed:true};}
function run(root,check){
 const file=path.join(root,"docs","world","lots","layer.js");if(!fs.existsSync(file))return {ok:false,reason:"docs/world/lots/layer.js not found"};
 const src=fs.readFileSync(file,"utf8"),r=patch(src);if(r.error)return {ok:false,reason:r.error};
 if(r.changed&&!check)fs.writeFileSync(file,r.text);return {ok:true,changed:r.changed,wrote:r.changed&&!check};}
if(require.main===module){
 const res=run(path.join(__dirname,"..",".."),process.argv.indexOf("--check")>=0);
 if(!res.ok){console.error("not patched: "+res.reason);process.exit(1);}
 console.log(!res.changed?"already patched, nothing to do":res.wrote?"patched docs/world/lots/layer.js (frame time budget on)":"would patch docs/world/lots/layer.js (check only, nothing written)");}
module.exports={patch,run,EDITS,MARK};
