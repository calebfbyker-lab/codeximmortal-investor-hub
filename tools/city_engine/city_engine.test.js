"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),E=require("../../docs/city-engine.js");
const CANON=[{id:"wb-hub",name:"Investor hub docs",d:"web"},{id:"wl-master",name:"codeximmortalmaster",d:"warlab"},{id:"rs-agent",name:"codeximmortalagent",d:"research"},
 {id:"rs-local",name:"codex-local-llm",d:"research"},{id:"in-start",name:"codeximmortal-homelab-starter",d:"infra"},{id:"wb-main",name:"codeximmortal.com",d:"web"},
 {id:"pv-1",name:"codexresourceos",d:"warlab",vis:"private"},{id:"pv-2",name:"codeximmortal-warlab",d:"warlab",vis:"private"}];
const opts=(seed,extra)=>Object.assign({seed,canon:CANON},extra||{});
test("same seed and tick give the same city",()=>{assert.equal(E.digest(E.runTo(opts(7),300)),E.digest(E.runTo(opts(7),300)));});
test("different seeds give different cities",()=>{assert.notEqual(E.digest(E.runTo(opts(7),300)),E.digest(E.runTo(opts(8),300)));});
test("stepping one tick at a time matches a replay to that tick",()=>{const s=E.create(opts(11));for(let i=0;i<200;i++)E.step(s);assert.equal(E.digest(s),E.digest(E.runTo(opts(11),200)));});
test("state stays bounded over a long run",()=>{const s=E.create(opts(3));
 for(let i=0;i<5000;i++){E.step(s);const L=E.LIMITS;
  assert.ok(s.b.length<=L.maxActive);assert.ok(s.archive.length<=L.maxArchive);assert.ok(s.log.length<=L.maxLog);
  const per={};s.b.forEach(b=>{if(b.phase==="active"||b.phase==="renovating")per[b.d]=(per[b.d]||0)+b.agents;});
  Object.values(per).forEach(v=>assert.ok(v<=L.maxAgentsPerDistrict));}
 assert.ok(s.archive.length>0,"long runs retire buildings into the archive");});
test("everything is synthetic, labeled, and free of forbidden capabilities and money fields",()=>{
 for(const seed of [1,2,3,99]){assert.deepEqual(E.problems(E.runTo(opts(seed),2000)),[]);}});
test("private canon entries are never used",()=>{const s=E.runTo(opts(5),3000),str=JSON.stringify(s);
 assert.ok(!/codexresourceos|codeximmortal-warlab|pv-1|pv-2/.test(str));assert.ok(s.b.length+s.archive.length>0);});
test("growth 0 builds nothing",()=>{const s=E.runTo(opts(4,{policy:{growth:0,caution:0}}),500);assert.equal(s.b.length+s.archive.length,0);});
test("full caution rejects most proposals",()=>{const a=E.runTo(opts(4,{policy:{growth:1,caution:0}}),400),c=E.runTo(opts(4,{policy:{growth:1,caution:1}}),400);
 assert.ok(c.next-1>0);assert.ok(c.b.length+c.archive.length<a.b.length+a.archive.length);});
test("every log entry has a stated cause",()=>{const s=E.runTo(opts(9),1500);assert.ok(s.log.length>0);s.log.forEach(e=>assert.ok(typeof e.cause==="string"&&e.cause.length>0));});
test("buildings take the full build time before completing",()=>{const s=E.create(opts(2)),started={};
 for(let i=0;i<600;i++){E.step(s);s.log.forEach(e=>{if(e.tick===s.tick){if(e.type==="start")started[e.id]=e.tick;
  if(e.type==="complete"&&started[e.id]!==undefined&&!e.cause.startsWith("renovation"))assert.ok(e.tick-started[e.id]>=E.LIMITS.buildTicks);}});}});
test("empty canon does not crash and builds nothing",()=>{const s=E.runTo({seed:1,canon:[]},200);assert.equal(s.b.length,0);assert.deepEqual(E.problems(s),[]);});
test("bad canon entries are skipped",()=>{const s=E.create({seed:1,canon:[null,{id:1,name:"x"},{id:"ok",name:"Fine",d:"web"}]});assert.equal(s.canon.length,1);});
test("address parsing clamps, defaults and round-trips",()=>{
 assert.deepEqual(E.parseQuery(""),{seed:1,tick:0,growth:.5,caution:.3});
 assert.equal(E.parseQuery("?seed=abc&tick=-4").seed,1);assert.equal(E.parseQuery("?tick=99999999").tick,0);
 assert.equal(E.parseQuery("?tick=999999").tick,E.LIMITS.maxTick);assert.equal(E.parseQuery("?growth=7").growth,.5);
 const o={seed:42,tick:120,growth:.8,caution:.1};assert.deepEqual(E.parseQuery("?"+E.toQuery(o)),o);});
test("tick is capped",()=>{assert.equal(E.runTo(opts(1),10**9).tick,E.LIMITS.maxTick);});
