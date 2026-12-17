const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),os=require("os"),path=require("path"),http=require("http");
const R=require("./runner.js");
const REG={groups:["A","B"],agents:[["CRX-001","one",0,""],["CRX-002","two",1,""]]};
function stubKernel(){return {
 create(o){return {seed:o.seed,tick:0,season:0,king:{house:"H0"},log:[],tune:{seasonTicks:10},broken:false,n:0};},
 step(s){s.tick++;s.n+=s.seed+s.tick%3;s.log.push({tick:s.tick,type:"tick",id:"T"+s.tick,cause:"stub"});if(s.tick%10===0){s.season++;s.log.push({tick:s.tick,type:"season",id:"S"+s.season,cause:"stub"});}return s;},
 act(s,a){return {ok:true};},
 problems(s){return s.broken?["stub rule broken"]:[];},
 view(s){return {tick:s.tick,season:s.season,n:s.n};}};}
function deps(extra){return Object.assign({G:stubKernel(),registry:REG,makeSteward:theta=>function(s){if(theta&&theta.breakAt&&s.tick===theta.breakAt)s.broken=true;}},extra||{});}
function tmp(){return fs.mkdtempSync(path.join(os.tmpdir(),"runner-"));}
function run(r,n){for(let i=0;i<n;i++)r.pump();}
test("same seed and steward give the same world, and the checkpoint carries its digest",()=>{
 const a=R.create(deps(),{out:tmp(),seed:3,perInterval:1}),b=R.create(deps(),{out:tmp(),seed:3,perInterval:1});a.resume();b.resume();run(a,25);run(b,25);a.publish();b.publish();
 assert.equal(a.state().n,b.state().n);assert.equal(JSON.parse(fs.readFileSync(a.files.state,"utf8")).digest,JSON.parse(fs.readFileSync(b.files.state,"utf8")).digest);});
test("a restart resumes at the saved tick and then matches an uninterrupted run",()=>{
 const dir=tmp(),a=R.create(deps(),{out:dir,seed:5});a.resume();run(a,25);a.stop();
 const b=R.create(deps(),{out:dir,seed:5}),info=b.resume();assert.equal(info.tick,25);assert.equal(b.events().length,0,"replayed ticks are not re-announced");run(b,15);
 const c=R.create(deps(),{out:tmp(),seed:5});c.resume();run(c,40);assert.equal(b.state().n,c.state().n);assert.equal(b.state().tick,40);});
test("saved state is ignored when the seed or steward numbers changed, and --fresh ignores it too",()=>{
 const dir=tmp(),a=R.create(deps(),{out:dir,seed:5});a.resume();run(a,12);a.stop();
 assert.equal(R.create(deps(),{out:dir,seed:6}).resume().tick,0);assert.equal(R.create(deps(),{out:dir,seed:5,theta:{x:1}}).resume().tick,0);assert.equal(R.create(deps(),{out:dir,seed:5,fresh:true}).resume().tick,0);
 assert.match(R.create(deps(),{out:dir,seed:6}).resume().note,/ignored/);});
test("a damaged or foreign checkpoint is reported and never trusted",()=>{
 const dir=tmp(),a=R.create(deps(),{out:dir,seed:5});a.resume();fs.writeFileSync(a.files.state,"{not json");
 const r=R.create(deps(),{out:dir,seed:5}).resume();assert.equal(r.tick,0);assert.match(r.note,/unreadable/);
 const st=JSON.parse((()=>{const x=R.create(deps(),{out:tmp(),seed:5});x.resume();run(x,12);x.publish();return fs.readFileSync(x.files.state,"utf8");})());st.digest="deadbeef";fs.writeFileSync(a.files.state,JSON.stringify(st));
 const q=R.create(deps(),{out:dir,seed:5}).resume();assert.equal(q.tick,0);assert.match(q.note,/did not replay identically/);});
test("clock-anchored mode lands on the tick the clock says, and a restart lands on the same one",()=>{
 let t=1000000;const mk=()=>R.create(deps({now:()=>t}),{out:tmp(),seed:2,epoch:1000000-7500,tickMs:1000});
 const a=mk();assert.equal(a.resume().tick,7);t+=3000;assert.equal(a.pump(),3);assert.equal(a.state().tick,10);
 const b=mk();assert.equal(b.resume().tick,10);assert.equal(b.state().n,a.state().n);
 t+=900000;assert.equal(b.pump(),500,"one pump never does more than maxBatch ticks");});
test("a catch-up is capped and says so",()=>{
 const r=R.create(deps({now:()=>5000000}),{out:tmp(),seed:2,epoch:0,tickMs:1000,maxCatchup:100}).resume();assert.equal(r.tick,100);assert.match(r.note,/capped/);});
test("the rule check runs at each season boundary and a violation halts the world and writes halt.json",()=>{
 const r=R.create(deps(),{out:tmp(),seed:1,theta:{breakAt:14}});r.resume();run(r,40);
 assert.equal(r.state().tick,20,"stopped at the next season boundary after the violation");assert.ok(r.halted());assert.match(r.halted().problems[0],/stub rule broken/);
 assert.equal(JSON.parse(fs.readFileSync(r.files.halt,"utf8")).season,2);assert.equal(r.pump(),0,"a halted world does not advance");
 const h=r.health();assert.equal(h.halted,true);assert.equal(h.ok,true,"health stays 200 so a host does not restart-loop it");});
test("events are written once each, in order, and rotate past the size limit",()=>{
 const r=R.create(deps(),{out:tmp(),seed:1,eventsMax:300});r.resume();run(r,4);
 const lines=fs.readFileSync(r.files.events,"utf8").trim().split("\n").map(JSON.parse);assert.deepEqual(lines.map(e=>e.id),["T1","T2","T3","T4"]);
 run(r,30);assert.ok(fs.existsSync(r.files.events+".1"),"rotated");assert.ok(r.events().length<=200);});
test("writes are atomic: no temp files are left behind",()=>{
 const r=R.create(deps(),{out:tmp(),seed:1});r.resume();run(r,12);r.publish();assert.deepEqual(fs.readdirSync(path.dirname(r.files.view)).filter(n=>n.endsWith(".tmp")),[]);});
test("a throwing kernel halts the runner instead of crashing it",()=>{
 const G=stubKernel();let n=0;const real=G.step;G.step=function(s){if(++n===6)throw new Error("boom");return real(s);};
 const timers=[];const r=R.create(deps({G:G,setTimeout:f=>{timers.push(f);return timers.length;},clearTimeout(){}}),{out:tmp(),seed:1});r.resume();r.start();
 for(let i=0;i<8&&timers.length;i++)timers.shift()();assert.ok(r.halted());assert.match(r.halted().problems[0],/runner error: boom/);});
function get(port,p,method){return new Promise((ok,bad)=>{const q=http.request({host:"127.0.0.1",port:port,path:p,method:method||"GET"},res=>{let b="";res.on("data",d=>b+=d);res.on("end",()=>ok({code:res.statusCode,h:res.headers,body:b}));});q.on("error",bad);q.end();});}
test("the HTTP feed is read-only, labelled simulation, and answers only its three routes",async()=>{
 const r=R.create(deps(),{out:tmp(),seed:1});r.resume();run(r,6);const port=await r.listen(0,"127.0.0.1");
 try{const h=await get(port,"/health");assert.equal(h.code,200);assert.equal(JSON.parse(h.body).tick,6);assert.equal(h.h["access-control-allow-origin"],"*");
  const v=JSON.parse((await get(port,"/view.json")).body);assert.equal(v.simulation,true);assert.equal(v.note,R.BANNER);assert.equal(v.view.tick,6);
  assert.equal(JSON.parse((await get(port,"/events")).body).events.length,6);
  assert.equal((await get(port,"/nope")).code,404);assert.equal((await get(port,"/health","POST")).code,405);assert.equal((await get(port,"/health","DELETE")).code,405);
  assert.equal((await get(port,"/health","OPTIONS")).code,204);assert.equal((await get(port,"/../../etc/passwd")).code,404);}
 finally{r.stop();}});
test("argument parsing: numbers, an ISO epoch, flags, and loud failure on mistakes",()=>{
 const o=R.args(["--seed","7","--tick-ms","250","--epoch","2026-12-17T00:00:00Z","--port","8787","--fresh","--exit-on-halt"]);
 assert.equal(o.seed,7);assert.equal(o.tickMs,250);assert.equal(o.epoch,Date.parse("2026-12-17T00:00:00Z"));assert.equal(o.port,8787);assert.equal(o.fresh,true);assert.equal(o.exitOnHalt,true);
 assert.throws(()=>R.args(["--epoch","tomorrow"]),/ISO time/);assert.throws(()=>R.args(["--seed","x"]),/needs a number/);assert.throws(()=>R.args(["--bogus","1"]),/unknown option/);assert.throws(()=>R.args(["--tick-ms","0"]),/at least 1/);});
test("the runner uses no network client, eval, child process or storage outside its own files",()=>{
 const t=fs.readFileSync(path.join(__dirname,"runner.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 assert.ok(!/\beval\(|new Function|child_process|https?\.request|https?\.get|fetch\(|XMLHttpRequest|\bnet\b\.connect/.test(t));});
