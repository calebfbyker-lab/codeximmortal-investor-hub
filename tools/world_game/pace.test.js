"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),os=require("os"),path=require("path");
const P=require("./patch_pace.js"),ROOT=path.join(__dirname,"..",".."),REAL=path.join(ROOT,"docs","world","lots","layer.js");
const FIX=[
 '(function(root,factory){var cjs=(typeof module==="object"&&module.exports);var api=factory(cjs?require("./sim.js"):root.LotsSim);if(cjs)module.exports=api;else root.LotsLayer=api;})(typeof self!=="undefined"?self:this,function(Sim){',
 '"use strict";',
 'function plotFrom(s){return [0,-92];}',
 'function create(opts){',
 ' opts=opts||{};',
 ' var scale=opts.scale||1.2,center=opts.center||[0,-92],speed=opts.simMinutesPerSecond===undefined?4:opts.simMinutesPerSecond,api=opts.api||null;',
 ' var acc=0,rects=[],lastCrown=null,frames=0,sel="S0",L=null,pending=null;',
 ' var shown={},boxes=[],declutter=!!opts.declutter;',
 ' Sim.newGame(opts.seed||7);',
 ' function tick(dt){if(typeof dt!=="number"||!(dt>0)||!isFinite(dt)||!(speed>0))return;acc+=dt*speed;var steps=0;',
 '  while(acc>=.25&&steps<40){Sim.update(.25);acc-=.25;steps++;}if(steps>=40)acc=0;}',
 ' function draw(c){}',
 ' L={version:"2.1",scale:scale,',
 '  tick:tick,draw:draw,setSpeed:function(n){speed=n;},getSpeed:function(){return speed;},acc:function(){return acc;}};',
 ' return L;}',
 'function install(root){var search="";var api={};',
 ' var layer=create({api:api,center:plotFrom(search),declutter:true});',
 ' return layer;}',
 'return {create:create,install:install};});',''].join("\n");
function load(text,sim){const m={exports:{}};new Function("module","require",text)(m,function(){return sim;});return m.exports;}
function fakeSim(){const s={updates:0,newGame(){},update(){s.updates++;}};return s;}
function stepClock(ms){let t=0;return function(){const v=t;t+=ms;return v;};}
test("the five edits apply to the real anchors, and the patched module still loads",()=>{
 const r=P.patch(FIX);assert.equal(r.error,null);assert.equal(r.changed,true);const M=load(r.text,fakeSim());assert.equal(typeof M.create,"function");assert.equal(typeof M.create({}).pace,"function");});
test("without a budget the layer behaves exactly as before: 40 steps at most, the rest dropped",()=>{
 const sim=fakeSim(),L=load(P.patch(FIX).text,sim).create({simMinutesPerSecond:40});L.tick(5);assert.equal(sim.updates,40);assert.equal(L.acc(),0);assert.equal(L.pace().throttled,0);
 const s2=fakeSim(),L2=load(FIX,s2).create({simMinutesPerSecond:40});L2.tick(5);assert.equal(s2.updates,40,"same as the unpatched layer");});
test("with a budget a slow frame stops early, keeps at most 8 steps of backlog, and counts it",()=>{
 const sim=fakeSim(),L=load(P.patch(FIX).text,sim).create({simMinutesPerSecond:40,budgetMs:10,now:stepClock(3)});
 L.tick(5);const p=L.pace();assert.ok(sim.updates>=1&&sim.updates<40,"stopped early: "+sim.updates);assert.equal(p.throttled,1);assert.equal(p.steps,sim.updates);assert.ok(L.acc()<=2,"backlog capped at 2 sim minutes");assert.equal(p.budgetMs,10);
 L.tick(5);assert.equal(L.pace().throttled,2);assert.ok(L.acc()<=2);});
test("a fast frame under the budget runs every step and is not counted as throttled",()=>{
 const sim=fakeSim(),L=load(P.patch(FIX).text,sim).create({simMinutesPerSecond:12,budgetMs:10,now:stepClock(0.01)});L.tick(0.25);
 assert.equal(sim.updates,12);assert.equal(L.pace().throttled,0);assert.equal(L.pace().steps,12);});
test("at least one step always runs, even when the first step alone is over budget",()=>{
 const sim=fakeSim(),L=load(P.patch(FIX).text,sim).create({simMinutesPerSecond:40,budgetMs:1,now:stepClock(50)});L.tick(1);assert.equal(sim.updates,1);assert.equal(L.pace().throttled,1);});
test("pause and bad input still do nothing",()=>{
 const sim=fakeSim(),L=load(P.patch(FIX).text,sim).create({simMinutesPerSecond:0,budgetMs:10,now:stepClock(1)});L.tick(5);L.setSpeed(4);L.tick(-1);L.tick(NaN);L.tick("x");assert.equal(sim.updates,0);});
test("install() is the only place the budget is switched on",()=>{
 const r=P.patch(FIX);assert.ok(/declutter:true,budgetMs:10\}\)/.test(r.text));assert.equal(r.text.split("budgetMs:10").length,2);});
test("running it twice changes nothing; a missing or repeated anchor refuses the whole patch",()=>{
 const a=P.patch(FIX),b=P.patch(a.text);assert.equal(b.changed,false);assert.equal(b.text,a.text);
 P.EDITS.forEach(e=>{const gone=FIX.replace(e.find,"XX"),x=P.patch(gone);assert.ok(/found 0 times/.test(x.error),e.name);assert.equal(x.text,gone);
  const twice=FIX+"\n"+e.find,y=P.patch(twice);assert.ok(/found 2 times/.test(y.error),e.name);assert.equal(y.text,twice);});});
test("Windows line endings are kept",()=>{const r=P.patch(FIX.replace(/\n/g,"\r\n"));assert.equal(r.error,null);assert.ok(!/[^\r]\n/.test(r.text),"a bare LF was introduced");});
test("run() writes only layer.js, and --check writes nothing",()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"pace-")),d=path.join(tmp,"docs","world","lots");fs.mkdirSync(d,{recursive:true});const f=path.join(d,"layer.js");fs.writeFileSync(f,FIX);
 let r=P.run(tmp,true);assert.equal(r.changed,true);assert.equal(r.wrote,false);assert.equal(fs.readFileSync(f,"utf8"),FIX);
 r=P.run(tmp,false);assert.equal(r.wrote,true);assert.deepEqual(fs.readdirSync(d),["layer.js"]);assert.equal(P.run(tmp,false).changed,false);assert.equal(P.run(path.join(tmp,"none"),false).ok,false);});
test("on the real layer.js: it takes the patch (or is already patched) and the result parses",{skip:!fs.existsSync(REAL)},()=>{
 const r=P.patch(fs.readFileSync(REAL,"utf8"));assert.equal(r.error,null,r.error);new Function("module","require",r.text);});
test("the tool uses no network, eval or storage",()=>{const t=fs.readFileSync(path.join(__dirname,"patch_pace.js"),"utf8").replace(/\*[\s\S]*?\*\//,"");["eval(","fetch(","XMLHttpRequest","localStorage","http.","child_process"].forEach(w=>assert.ok(t.indexOf(w)<0,w));});
