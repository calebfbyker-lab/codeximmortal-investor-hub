/* tools/world_game/runner.js: the always-on world runner. It owns the game kernel (docs/world/game/kernel.js) and the automatic steward (docs/world/game/autopilot.js) and steps them on a timer in Node,
   so the world keeps living with no browser open and no human clicking. Browsers become viewers: they read the published files or the small read-only HTTP feed.
   The world is a pure function of (seed, tuning, steward numbers, tick): the kernel is deterministic and the steward is too, so nothing needs a database. State on disk is only a checkpoint; a restart replays to it and checks a digest.
   Two clocks. Free-running: one tick per --tick-ms, checkpointed to <out>/state.json. Clock-anchored (--epoch ISO-time): the tick is floor((now - epoch) / tick-ms), so a restart, a redeploy or a second copy lands on the same tick.
   Safety: the kernel's own rule check (problems()) runs at every season boundary; on a violation the runner halts the world, writes <out>/halt.json and keeps serving /health with halted:true (it does not exit, so a host does not restart-loop it).
   Everything is simulation. No network clients, no eval, no child processes. The only network is the optional read-only server (GET, HEAD, OPTIONS) on --port.
   Files written to <out>: view.json (the kernel's view() in an envelope), state.json (checkpoint), events.jsonl (kernel log entries, rotated at --events-max bytes), halt.json (only after a violation).
   Run from the repo root:  node tools/world_game/runner.js --ticks 600              (fast smoke run, prints a summary, exits)
                            node tools/world_game/runner.js --tick-ms 2000 --port 8787  (live, free-running)
                            node tools/world_game/runner.js --epoch 2026-12-17T00:00:00Z --tick-ms 5000 --port 8787 --host 0.0.0.0   (live, clock-anchored)
   Options: --seed N --out DIR --registry FILE --theta JSON-or-FILE --tune JSON --per-interval N --publish-every N --fresh --exit-on-halt. Tests: node --test "tools/world_game/*.test.js" */
"use strict";
const fs=require("fs"),path=require("path"),http=require("http");
const BANNER="Simulation outcomes say nothing about real agents.",VERSION=1;
function sum(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16);}
function create(deps,opt){
 const G=deps.G,fsm=deps.fs||fs,now=deps.now||Date.now,setT=deps.setTimeout||setTimeout,clearT=deps.clearTimeout||clearTimeout;
 const o=Object.assign({seed:1,tune:{},theta:{},tickMs:1000,perInterval:1,out:"live",epoch:null,publishEvery:5,maxCatchup:200000,maxBatch:500,eventsMax:2000000,keepEvents:200,fresh:false},opt||{});
 const regSum=sum(JSON.stringify(deps.registry===undefined?null:deps.registry));
 const f={view:path.join(o.out,"view.json"),state:path.join(o.out,"state.json"),events:path.join(o.out,"events.jsonl"),halt:path.join(o.out,"halt.json")};
 let s,steward,season,halted=null,recent=[],note="",startedAt=now(),lastTickAt=null,timer=null,server=null;
 fsm.mkdirSync(o.out,{recursive:true});
 function atomic(file,text){const tmp=file+".tmp";fsm.writeFileSync(tmp,text);fsm.renameSync(tmp,file);}
 function reset(){s=G.create({seed:o.seed,registry:deps.registry,tune:o.tune});steward=deps.makeSteward(o.theta);season=s.season;halted=null;recent=[];}
 function digest(){return typeof G.digest==="function"?String(G.digest(s)):sum(JSON.stringify(G.view(s)));}
 function envelope(){return {v:VERSION,simulation:true,note:BANNER,seed:s.seed,tick:s.tick,season:s.season,halted:halted,at:now(),view:G.view(s)};}
 function publish(){atomic(f.view,JSON.stringify(envelope()));atomic(f.state,JSON.stringify({v:VERSION,seed:o.seed,tune:o.tune,theta:o.theta,reg:regSum,tick:s.tick,digest:digest()}));}
 function collect(){const out=[];for(let i=s.log.length-1;i>=0&&s.log[i].tick===s.tick;i--)out.unshift(s.log[i]);return out;}
 function record(list){if(!list.length)return;
  if(fsm.existsSync(f.events)&&fsm.statSync(f.events).size>o.eventsMax)fsm.renameSync(f.events,f.events+".1");
  fsm.appendFileSync(f.events,list.map(e=>JSON.stringify(e)).join("\n")+"\n");
  recent=recent.concat(list);if(recent.length>o.keepEvents)recent=recent.slice(recent.length-o.keepEvents);}
 function check(){const p=G.problems(s)||[];
  if(p.length){halted={tick:s.tick,season:s.season,problems:p.slice(0,10),at:now()};atomic(f.halt,JSON.stringify(halted,null,1));publish();}}
 function advance(quiet){if(halted)return false;G.step(s);steward(s);lastTickAt=now();if(!quiet)record(collect());
  if(s.season!==season){season=s.season;check();}return !halted;}
 function targetTick(){return Math.max(0,Math.floor((now()-o.epoch)/o.tickMs));}
 function resume(){let target=0,saved=null;reset();
  if(o.epoch!==null){target=targetTick();note="clock-anchored";}
  else if(!o.fresh&&fsm.existsSync(f.state)){
   try{const b=JSON.parse(fsm.readFileSync(f.state,"utf8"));
    if(b.v!==VERSION||b.seed!==o.seed||b.reg!==regSum||JSON.stringify(b.tune)!==JSON.stringify(o.tune)||JSON.stringify(b.theta)!==JSON.stringify(o.theta))note="saved state ignored: seed, tuning, steward numbers or registry changed";
    else{target=b.tick;saved=b;}}catch(e){note="saved state unreadable";}}
  const n=Math.min(target,o.maxCatchup);while(s.tick<n&&advance(true));
  if(target>o.maxCatchup)note+=(note?"; ":"")+"catch-up capped at "+o.maxCatchup+" ticks";
  if(saved&&s.tick===saved.tick&&digest()!==saved.digest){reset();note="saved state did not replay identically; started fresh";}
  publish();return {tick:s.tick,note:note};}
 function pump(){if(halted)return 0;
  const n=o.epoch!==null?Math.min(o.maxBatch,Math.max(0,targetTick()-s.tick)):o.perInterval;let done=0;
  while(done<n&&advance(false))done++;
  if(done&&(done>1||s.tick%o.publishEvery===0))publish();return done;}
 function health(){return {ok:true,halted:!!halted,haltInfo:halted,tick:s.tick,season:s.season,seed:s.seed,mode:o.epoch!==null?"clock-anchored":"free-running",tickMs:o.tickMs,startedAt:startedAt,lastTickAt:lastTickAt,note:note,simulation:true};}
 function handler(req,res){
  const h={"content-type":"application/json; charset=utf-8","access-control-allow-origin":"*","cache-control":"no-store"};
  if(req.method==="OPTIONS"){res.writeHead(204,Object.assign({},h,{"access-control-allow-methods":"GET, HEAD, OPTIONS"}));res.end();return;}
  if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405,Object.assign({},h,{allow:"GET, HEAD, OPTIONS"}));res.end(JSON.stringify({error:"read only"}));return;}
  const url=String(req.url||"/").split("?")[0];let code=200,body;
  if(url==="/health")body=health();else if(url==="/view.json")body=envelope();else if(url==="/events")body={simulation:true,note:BANNER,events:recent};else{code=404;body={error:"not found"};}
  res.writeHead(code,h);res.end(req.method==="HEAD"?undefined:JSON.stringify(body));}
 function listen(port,host){return new Promise(function(ok,bad){server=http.createServer(handler);server.once("error",bad);server.listen(port,host||"127.0.0.1",function(){ok(server.address().port);});});}
 function start(){const gap=o.epoch!==null?Math.min(o.tickMs,1000):o.tickMs;
  (function loop(){try{pump();}catch(e){halted={tick:s.tick,season:s.season,problems:["runner error: "+e.message],at:now()};try{atomic(f.halt,JSON.stringify(halted,null,1));}catch(x){}}
   timer=setT(loop,gap);})();}
 function stop(){if(timer){clearT(timer);timer=null;}try{publish();}catch(e){}if(server){server.close();server=null;}}
 return {resume:resume,pump:pump,advance:advance,publish:publish,health:health,handler:handler,listen:listen,start:start,stop:stop,state:function(){return s;},halted:function(){return halted;},events:function(){return recent;},files:f};}
function args(argv){const o={seed:1,tickMs:1000,perInterval:1,publishEvery:5,out:"docs/world/live",registry:"docs/crx-agents.json",theta:"{}",tune:"{}",port:0,host:"127.0.0.1",ticks:0,epoch:null,fresh:false,exitOnHalt:false,eventsMax:2000000};
 const num={seed:1,"tick-ms":"tickMs","per-interval":"perInterval","publish-every":"publishEvery",port:1,ticks:1,"events-max":"eventsMax"},str={out:1,registry:1,theta:1,tune:1,host:1};
 for(let i=0;i<argv.length;i++){const a=argv[i];if(a==="--fresh"){o.fresh=true;continue;}if(a==="--exit-on-halt"){o.exitOnHalt=true;continue;}if(!a.startsWith("--"))continue;
  const k=a.slice(2),v=argv[++i];if(k==="epoch"){const t=Date.parse(v);if(!isFinite(t))throw new Error("--epoch needs an ISO time, got "+v);o.epoch=t;}
  else if(k in num){const n=Number(v);if(!isFinite(n))throw new Error("--"+k+" needs a number, got "+v);o[typeof num[k]==="string"?num[k]:k]=n;}
  else if(k in str)o[k]=v;else throw new Error("unknown option --"+k);}
 if(!(o.tickMs>=1))throw new Error("--tick-ms must be at least 1");return o;}
function json(text){const t=String(text).trim();return JSON.parse(t.startsWith("{")?t:fs.readFileSync(t,"utf8"));}
async function main(){
 const o=args(process.argv.slice(2)),root=path.join(__dirname,"..",".."),G=require(path.join(root,"docs","world","game","kernel.js")),A=require(path.join(root,"docs","world","game","autopilot.js"));
 let L=null;try{L=require(path.join(root,"docs","world","game","learn.js"));}catch(e){}
 if(!fs.existsSync(o.registry)){console.error("registry not found: "+o.registry+" (pass --registry FILE)");process.exit(1);}
 const registry=JSON.parse(fs.readFileSync(o.registry,"utf8")),theta=json(o.theta),tune=json(o.tune);
 const r=create({G:G,registry:registry,makeSteward:t=>A.make(t,null,G,L)},{seed:o.seed,tune:tune,theta:theta,tickMs:o.tickMs,perInterval:o.perInterval,out:o.out,epoch:o.epoch,publishEvery:o.publishEvery,fresh:o.fresh,eventsMax:o.eventsMax});
 const res=r.resume();console.log("runner: resumed at tick "+res.tick+(res.note?" ("+res.note+")":""));
 if(o.ticks>0){let n=0;while(n<o.ticks&&r.advance(false))n++;r.publish();const s=r.state();
  console.log("ran "+n+" ticks; tick "+s.tick+", season "+s.season+", crown "+(s.king&&s.king.house)+", rule check "+(r.halted()?"FAILED: "+r.halted().problems[0]:"clean"));process.exit(r.halted()?2:0);}
 if(o.port>0){const p=await r.listen(o.port,o.host);console.log("runner: read-only feed on http://"+o.host+":"+p+"/health  /view.json  /events");}
 r.start();console.log("runner: live, "+(o.epoch!==null?"clock-anchored":"free-running")+", one tick per "+o.tickMs+" ms, files in "+o.out);
 const bye=()=>{r.stop();process.exit(0);};process.on("SIGINT",bye);process.on("SIGTERM",bye);
 if(o.exitOnHalt)setInterval(()=>{if(r.halted()){console.error("halted: "+r.halted().problems[0]);r.stop();process.exit(2);}},1000);}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exit(1);});
module.exports={create,args,sum,BANNER,VERSION};
