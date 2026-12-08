"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const S=require("./server.js"),deps=S.defaults();
const V="2026-07-28";
function meta(v){return {"io.modelcontextprotocol/protocolVersion":v||V,"io.modelcontextprotocol/clientInfo":{name:"t",version:"1"},"io.modelcontextprotocol/clientCapabilities":{}};}
function call(srv,method,params,o){o=o||{};const p=Object.assign({},params||{});if(o.meta!==null)p._meta=o.meta||meta();
  const hd=Object.assign({"mcp-protocol-version":V,"mcp-method":method},o.headers||{});if(method==="tools/call"&&!("mcp-name" in hd)&&!(o.headers&&"mcp-name" in o.headers))hd["mcp-name"]=p.name;
  Object.keys(hd).forEach(k=>{if(hd[k]===undefined)delete hd[k];});
  const r=srv.handle({method:"POST",url:"/mcp",headers:hd,ip:o.ip||"1.1.1.1",body:o.raw!==undefined?o.raw:JSON.stringify({jsonrpc:"2.0",id:1,method:method,params:p})});
  return {status:r.status,headers:r.headers,json:r.body?JSON.parse(r.body):null};}
const fresh=opts=>S.create(deps,Object.assign({ratePerMin:0},opts||{}));
const tool=(srv,name,args,o)=>call(srv,"tools/call",{name:name,arguments:args},o);
test("server/discover carries every required field, with the version list and no sessions",function(){
  const r=call(fresh(),"server/discover",{});assert.equal(r.status,200);const x=r.json.result;
  assert.equal(x.resultType,"complete");assert.deepEqual(x.supportedVersions,[V]);assert.ok(x.capabilities.tools);assert.equal(typeof x.ttlMs,"number");assert.ok(["public","private"].includes(x.cacheScope));
  assert.equal(r.headers["Mcp-Session-Id"],undefined);});
test("tools/list returns the three read-only tools in a fixed order with cache hints",function(){
  const a=call(fresh(),"tools/list",{}),b=call(fresh(),"tools/list",{});assert.deepEqual(a.json,b.json);const t=a.json.result.tools;
  assert.deepEqual(t.map(x=>x.name),["game_parameters","game_run","game_verify_replay"]);
  t.forEach(x=>{assert.equal(x.inputSchema.type,"object");assert.equal(x.annotations.readOnlyHint,true);assert.equal(x.annotations.openWorldHint,false);assert.ok(/^[A-Za-z0-9_.-]{1,128}$/.test(x.name));});
  assert.equal(a.json.result.resultType,"complete");assert.ok(a.json.result.ttlMs>0);});
test("a missing protocol header is a HeaderMismatch (-32020, HTTP 400)",function(){
  const r=call(fresh(),"tools/list",{},{headers:{"mcp-protocol-version":undefined}});assert.equal(r.status,400);assert.equal(r.json.error.code,-32020);});
test("a header that disagrees with the body, and an unsupported version, are rejected as the spec says",function(){
  let r=call(fresh(),"tools/list",{},{headers:{"mcp-protocol-version":"2025-11-25"}});assert.equal(r.status,400);assert.equal(r.json.error.code,-32020);
  r=call(fresh(),"tools/list",{},{meta:meta("1900-01-01"),headers:{"mcp-protocol-version":"1900-01-01"}});assert.equal(r.status,400);assert.equal(r.json.error.code,-32022);
  assert.deepEqual(r.json.error.data.supported,[V]);assert.equal(r.json.error.data.requested,"1900-01-01");});
test("Mcp-Method must match the body, and tools/call needs a matching Mcp-Name (plain or base64)",function(){
  let r=call(fresh(),"tools/list",{},{headers:{"mcp-method":"tools/call"}});assert.equal(r.json.error.code,-32020);
  r=call(fresh(),"tools/list",{},{headers:{"mcp-method":undefined}});assert.equal(r.json.error.code,-32020);
  r=tool(fresh(),"game_parameters",{},{headers:{"mcp-name":undefined}});assert.equal(r.status,400);assert.equal(r.json.error.code,-32020);
  r=tool(fresh(),"game_parameters",{},{headers:{"mcp-name":"game_run"}});assert.equal(r.json.error.code,-32020);
  r=tool(fresh(),"game_parameters",{},{headers:{"mcp-name":"=?base64?"+Buffer.from("game_parameters").toString("base64")+"?="}});assert.equal(r.status,200);assert.equal(r.json.result.isError,false);});
test("a legacy initialize and an unknown method get the errors the spec names",function(){
  let r=call(fresh(),"initialize",{protocolVersion:"2025-11-25"},{meta:null});assert.equal(r.status,400);assert.equal(r.json.error.code,-32022);assert.deepEqual(r.json.error.data.supported,[V]);
  r=call(fresh(),"prompts/list",{});assert.equal(r.status,404);assert.equal(r.json.error.code,-32601);
  r=call(fresh(),"subscriptions/listen",{});assert.equal(r.status,404);});
test("only POST works on /mcp, health is open, other paths are 404, and a foreign Origin is refused",function(){
  const s=fresh();["GET","DELETE","PUT"].forEach(m=>{const r=s.handle({method:m,url:"/mcp",headers:{},body:""});assert.equal(r.status,405);assert.equal(r.headers.Allow,"POST");});
  assert.equal(s.handle({method:"GET",url:"/healthz",headers:{},body:""}).status,200);assert.equal(s.handle({method:"GET",url:"/nope",headers:{},body:""}).status,404);
  const bad=call(s,"tools/list",{},{headers:{origin:"https://evil.example"}});assert.equal(bad.status,403);
  const good=call(fresh({allowedOrigins:["https://app.example"]}),"tools/list",{},{headers:{origin:"https://app.example"}});assert.equal(good.status,200);});
test("a notification is accepted with 202 and no body, bad JSON and bad envelopes are refused",function(){
  const s=fresh();let r=s.handle({method:"POST",url:"/mcp",headers:{},ip:"a",body:JSON.stringify({jsonrpc:"2.0",method:"notifications/cancelled",params:{requestId:1}})});assert.equal(r.status,202);assert.equal(r.body,"");
  r=call(s,"x",{},{raw:"{nope"});assert.equal(r.status,400);assert.equal(r.json.error.code,-32700);
  r=call(s,"x",{},{raw:JSON.stringify({jsonrpc:"1.0",id:1,method:"x"})});assert.equal(r.json.error.code,-32600);
  r=call(s,"x",{},{raw:"x".repeat(20000)});assert.equal(r.status,413);});
test("game_run is deterministic: the same inputs give the same digest and different seeds do not",function(){
  const s=fresh(),a=tool(s,"game_run",{seed:3,seasons:4}),b=tool(s,"game_run",{seed:3,seasons:4}),c=tool(s,"game_run",{seed:4,seasons:4});
  assert.equal(a.json.result.isError,false);const x=a.json.result.structuredContent;assert.equal(x.simulation,true);assert.match(x.digest,/^[0-9a-f]{64}$/);assert.ok(/simulation/i.test(x.banner));
  assert.equal(x.digest,b.json.result.structuredContent.digest);assert.notEqual(x.digest,c.json.result.structuredContent.digest);assert.equal(x.houses.length,7);assert.deepEqual(x.ruleProblems,[]);
  assert.equal(JSON.parse(a.json.result.content[0].text).digest,x.digest);});
test("bad tool input is a tool execution error (isError true), not a protocol error",function(){
  const s=fresh();[{seed:-1},{seed:1.5},{seasons:0},{seasons:999},{policy:[1]},{tune:{a:"x"}},{tune:{"bad key":1}},{nope:1},{logTail:31}].forEach(a=>{const r=tool(s,"game_run",a);assert.equal(r.status,200,JSON.stringify(a));assert.equal(r.json.result.isError,true,JSON.stringify(a));assert.ok(r.json.result.content[0].text.length>0);});
  const big=tool(s,"game_run",{seasons:40,tune:{seasonTicks:1000}});assert.equal(big.json.result.isError,true);assert.ok(/limit/.test(big.json.result.content[0].text));
  const u=tool(s,"no_such_tool",{});assert.equal(u.json.error.code,-32602);});
test("tuning and policy numbers are clamped, and what was applied is reported",function(){
  const r=tool(fresh(),"game_run",{seed:2,seasons:2,policy:{certFit:5},tune:{rubber:0.9}}).json.result.structuredContent;
  assert.equal(r.policy.certFit,deps.A.SPEC.certFit[2]);assert.equal(r.tuningApplied.rubber,0.9);assert.equal(r.policy.bogus,undefined);});
test("logTail returns that many log lines at most",function(){const r=tool(fresh(),"game_run",{seed:2,seasons:3,logTail:5}).json.result.structuredContent;assert.ok(r.logTail.length<=5);r.logTail.forEach(e=>assert.deepEqual(Object.keys(e).sort(),["cause","id","tick","type"]));});
test("game_verify_replay matches the real digest, rejects a wrong one, and refuses a malformed one",function(){
  const s=fresh(),d=tool(s,"game_run",{seed:5,seasons:3}).json.result.structuredContent.digest;
  let r=tool(s,"game_verify_replay",{seed:5,seasons:3,expectedDigest:d}).json.result.structuredContent;assert.equal(r.match,true);
  r=tool(s,"game_verify_replay",{seed:6,seasons:3,expectedDigest:d}).json.result.structuredContent;assert.equal(r.match,false);
  const e=tool(s,"game_verify_replay",{seed:5,expectedDigest:"nope"});assert.equal(e.json.result.isError,true);});
test("game_parameters lists ranges for the tuning and the steward policy",function(){
  const r=tool(fresh(),"game_parameters",{}).json.result.structuredContent;assert.ok(Object.keys(r.tuning).length>5);assert.ok(r.policy.certFit);
  Object.keys(r.tuning).forEach(k=>{const p=r.tuning[k];assert.ok(p.min<=p.default&&p.default<=p.max,k);});assert.equal(r.limits.maxTicksPerCall,S.MAX_TICKS);});
test("the rate limit answers 429 after the allowed calls, per client",function(){
  const s=fresh({ratePerMin:2});assert.equal(call(s,"tools/list",{},{ip:"9.9.9.9"}).status,200);assert.equal(call(s,"tools/list",{},{ip:"9.9.9.9"}).status,200);
  const r=call(s,"tools/list",{},{ip:"9.9.9.9"});assert.equal(r.status,429);assert.equal(r.headers["Retry-After"],"60");assert.equal(call(s,"tools/list",{},{ip:"8.8.8.8"}).status,200);});
test("with MCP_AUTH_TOKEN set a missing or wrong bearer token is 401 and the right one works",function(){
  const s=fresh({authToken:"secret"});assert.equal(call(s,"tools/list",{}).status,401);assert.equal(call(s,"tools/list",{},{headers:{authorization:"Bearer nope"}}).status,401);
  assert.equal(call(s,"tools/list",{},{headers:{authorization:"Bearer secret"}}).status,200);});
test("the source has no eval, child process, file write, outbound request or payment field",function(){
  const src=fs.readFileSync(path.join(__dirname,"server.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  ["eval(","new Function","child_process","writeFile","require(\"fs\")","require(\"node:fs\")","fetch(","http.request","https.request","XMLHttpRequest","wallet","payment_","x402"].forEach(w=>assert.ok(!src.includes(w),w));});
test("over a real socket: POST /mcp answers JSON, GET /mcp answers 405, /healthz answers ok",async function(){
  const srv=S.createServer(deps,{ratePerMin:0});await new Promise(r=>srv.listen(0,"127.0.0.1",r));const port=srv.address().port,base="http://127.0.0.1:"+port;
  try{const r=await fetch(base+"/mcp",{method:"POST",headers:{"content-type":"application/json","accept":"application/json, text/event-stream","mcp-protocol-version":V,"mcp-method":"server/discover"},body:JSON.stringify({jsonrpc:"2.0",id:7,method:"server/discover",params:{_meta:meta()}})});
   assert.equal(r.status,200);assert.ok(/application\/json/.test(r.headers.get("content-type")));const j=await r.json();assert.equal(j.id,7);assert.deepEqual(j.result.supportedVersions,[V]);
   assert.equal((await fetch(base+"/mcp")).status,405);const h=await fetch(base+"/healthz");assert.equal(h.status,200);assert.equal(await h.text(),"ok");}
  finally{await new Promise(r=>srv.close(r));}});
