"use strict";
/* tools/mcp_server/server.js: a read-only MCP server for the CodexImmortal game simulation, on the 2026-07-28 MCP specification (stateless Streamable HTTP).
   Zero dependencies. One endpoint, POST /mcp. No sessions: every request carries its protocol version and client capabilities in _meta, mirrored in the
   MCP-Protocol-Version, Mcp-Method and Mcp-Name headers, which are validated against the body (HeaderMismatch -32020, UnsupportedProtocolVersion -32022).
   Methods: server/discover, tools/list, tools/call. Everything else answers 404 with -32601. GET and DELETE on /mcp answer 405. GET /healthz answers 200 for Render.
   Tools (all read-only, deterministic, simulation only, no network, no storage, no payments, no money fields):
   game_run runs a seeded game with the automatic steward and returns a summary and a replay digest; game_verify_replay re-runs it and compares digests;
   game_parameters lists the tuning and policy numbers with their ranges.
   Safety: Origin header rejected unless listed in ALLOWED_ORIGINS (DNS rebinding rule of the spec), optional bearer token (MCP_AUTH_TOKEN), per-client rate limit
   (RATE_PER_MIN, default 30), 16 KB request limit, and a cap of 5000 simulated ticks per call.
   Run: node tools/mcp_server/server.js (PORT, default 10000). Tests: node --test "tools/mcp_server/*.test.js" */
const http=require("node:http"),crypto=require("node:crypto");
const VERSIONS=["2026-07-28"],SERVER={name:"codeximmortal-game-sim",version:"0.1.0"},MAX_BODY=16384,MAX_TICKS=5000,TTL=300000;
const BANNER="Simulation only. Outcomes describe the game and say nothing about real agents, customers, revenue or security.";
const INFO="CodexImmortal game simulation, MCP server (spec 2026-07-28). POST /mcp with JSON-RPC. Read-only tools: game_run, game_verify_replay, game_parameters. "+BANNER+"\n";
const INSTRUCTIONS="Read-only tools over a deterministic, seeded game simulation. The same seed, seasons, policy and tuning always give the same digest, so results can be re-checked with game_verify_replay. "+BANNER;
const SEED_KEY=/^[A-Za-z][A-Za-z0-9_]{0,31}$/;
function te(msg){var e=new Error(msg);e.toolError=true;return e;}
function intArg(v,name,lo,hi,def){if(v===undefined)return def;if(typeof v!=="number"||!Number.isInteger(v)||v<lo||v>hi)throw te(name+" must be an integer from "+lo+" to "+hi+".");return v;}
function numMap(v,name){var o={},k,i;if(v===undefined)return o;if(!v||typeof v!=="object"||Array.isArray(v))throw te(name+" must be an object whose values are numbers.");k=Object.keys(v);
 if(k.length>100)throw te(name+" has too many keys.");for(i=0;i<k.length;i++){if(!SEED_KEY.test(k[i]))throw te(name+" has an invalid key.");if(typeof v[k[i]]!=="number"||!isFinite(v[k[i]]))throw te(name+"."+k[i]+" must be a finite number.");o[k[i]]=v[k[i]];}return o;}
function only(args,allowed){Object.keys(args).forEach(function(k){if(allowed.indexOf(k)<0)throw te("Unknown argument: "+k+".");});}
function rnd(v){return typeof v==="number"?Math.round(v*1e6)/1e6:v;}
function specTable(spec){var o={},k;for(k in spec)o[k]={default:spec[k][0],min:spec[k][1],max:spec[k][2],integer:!!spec[k][3]};return o;}
function create(deps,opts){opts=opts||{};var G=deps.G,A=deps.A,T=deps.T,L=deps.L,REG=deps.REG,allowed=(opts.allowedOrigins||[]).slice(),rate=opts.ratePerMin===undefined?30:opts.ratePerMin,token=opts.authToken||"",buckets=new Map();
 function simulate(a){var seed=intArg(a.seed,"seed",0,2147483647,1),seasons=intArg(a.seasons,"seasons",1,40,10),logTail=intArg(a.logTail,"logTail",0,30,0),policy=numMap(a.policy,"policy"),tune=numMap(a.tune,"tune"),th=A.resolve(policy),tn=T.resolve(tune),def=T.defaults(),s,pol,ticks,t,applied={},k,probs;
  s=G.create({seed:seed,registry:REG,tune:tn});ticks=seasons*s.tune.seasonTicks;if(ticks>MAX_TICKS)throw te("That is "+ticks+" ticks; the limit is "+MAX_TICKS+" per call. Lower seasons or tune.seasonTicks.");
  pol=A.make(th,null,G,L);for(t=0;t<ticks;t++){G.step(s);pol(s);}
  for(k in tn)if(tn[k]!==def[k])applied[k]=tn[k];probs=G.problems(s);
  var houses=s.houses.map(function(h){return {id:h.id,name:h.name,crowned:h.crowned,treasury:rnd(h.treasury),K:rnd(h.K),lab:h.lab,mesh:!!h.mesh,wins:h.wins,losses:h.losses,trust:rnd(h.trust)};});
  var digest=crypto.createHash("sha256").update(JSON.stringify({v:1,seed:seed,seasons:seasons,policy:th,tune:tn,houses:houses,king:s.king.house,season:s.season,stats:s.stats})).digest("hex");
  return {simulation:true,banner:BANNER,seed:seed,seasons:seasons,ticks:ticks,policy:th,tuningApplied:applied,king:{house:s.king.house,since:s.king.since},season:s.season,houses:houses,stats:s.stats,ruleProblems:probs,
   logTail:logTail?s.log.slice(-logTail).map(function(e){return {tick:e.tick,type:e.type,id:e.id,cause:e.cause};}):[],digest:digest};}
 var TOOLS=[
  {name:"game_parameters",title:"Game parameters",description:"List every tuning number of the game simulation and every number the automatic steward can change, with default, minimum, maximum and whether it must be an integer. Read-only.",
   inputSchema:{type:"object",additionalProperties:false},annotations:{title:"Game parameters",readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
   run:function(a){only(a,[]);return {simulation:true,banner:BANNER,tuning:specTable(T.SPEC),policy:specTable(A.SPEC),limits:{seed:[0,2147483647],seasons:[1,40],maxTicksPerCall:MAX_TICKS,logTail:[0,30]}};}},
  {name:"game_run",title:"Run a seeded game",description:"Run one seeded game simulation with the automatic steward and return the houses, crown holder, statistics, kernel rule-check problems (an empty list means clean) and a replay digest. The same inputs always give the same digest. Simulation only.",
   inputSchema:{type:"object",properties:{seed:{type:"integer",minimum:0,maximum:2147483647,default:1,description:"Game seed."},seasons:{type:"integer",minimum:1,maximum:40,default:10,description:"Seasons to play."},policy:{type:"object",additionalProperties:{type:"number"},description:"Optional steward policy numbers, clamped to the ranges listed by game_parameters."},tune:{type:"object",additionalProperties:{type:"number"},description:"Optional game tuning numbers, clamped to the ranges listed by game_parameters."},logTail:{type:"integer",minimum:0,maximum:30,default:0,description:"How many of the newest log lines to include."}},additionalProperties:false},
   annotations:{title:"Run a seeded game",readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
   run:function(a){only(a,["seed","seasons","policy","tune","logTail"]);return simulate(a);}},
  {name:"game_verify_replay",title:"Verify a replay digest",description:"Re-run a seeded game and compare its replay digest with an expected one. Returns match true or false. Read-only.",
   inputSchema:{type:"object",properties:{seed:{type:"integer",minimum:0,maximum:2147483647},seasons:{type:"integer",minimum:1,maximum:40},policy:{type:"object",additionalProperties:{type:"number"}},tune:{type:"object",additionalProperties:{type:"number"}},expectedDigest:{type:"string",pattern:"^[0-9a-f]{64}$",description:"The digest from an earlier game_run."}},required:["expectedDigest"],additionalProperties:false},
   annotations:{title:"Verify a replay digest",readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
   run:function(a){only(a,["seed","seasons","policy","tune","expectedDigest"]);if(typeof a.expectedDigest!=="string"||!/^[0-9a-f]{64}$/.test(a.expectedDigest))throw te("expectedDigest must be 64 lowercase hex characters.");
    var r=simulate({seed:a.seed,seasons:a.seasons,policy:a.policy,tune:a.tune});return {simulation:true,banner:BANNER,match:r.digest===a.expectedDigest,digest:r.digest,expected:a.expectedDigest,seed:r.seed,seasons:r.seasons};}}];
 function body(status,obj,extra){return {status:status,headers:Object.assign({"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"},extra||{}),body:obj===null?"":JSON.stringify(obj)};}
 function text(status,s,extra){return {status:status,headers:Object.assign({"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"},extra||{}),body:s};}
 function err(status,id,code,message,data,extra){var e={code:code,message:message},o;if(data!==undefined)e.data=data;o={jsonrpc:"2.0",error:e};if(id!==undefined&&id!==null)o.id=id;return body(status,o,extra);}
 function ok(id,result){var r=Object.assign({resultType:"complete"},result);r._meta={"io.modelcontextprotocol/serverInfo":SERVER};return body(200,{jsonrpc:"2.0",id:id,result:r});}
 function decode(v){var m=/^=\?base64\?(.*)\?=$/.exec(v);return m?Buffer.from(m[1],"base64").toString("utf8"):v;}
 function limited(ip){var now=Date.now(),b;if(!rate)return false;b=buckets.get(ip);if(!b||b.reset<=now){if(buckets.size>5000)buckets.clear();b={n:0,reset:now+60000};buckets.set(ip,b);}b.n++;return b.n>rate;}
 function handle(req){var path=(req.url||"/").split("?")[0],m=req.method,h=req.headers||{},msg,id,params,meta,hv,mv,name,tool,args,r,ownId;
  if(path==="/healthz")return m==="GET"||m==="HEAD"?text(200,"ok"):text(405,"method not allowed",{Allow:"GET, HEAD"});
  if(path==="/")return m==="GET"||m==="HEAD"?text(200,INFO):text(405,"method not allowed",{Allow:"GET, HEAD"});
  if(path!=="/mcp")return text(404,"not found");
  if(m!=="POST")return text(405,"method not allowed",{Allow:"POST"});
  if(h.origin!==undefined&&allowed.indexOf(h.origin)<0)return err(403,null,-32600,"Origin not allowed");
  if(token&&h.authorization!=="Bearer "+token)return err(401,null,-32600,"Authorization required",undefined,{"WWW-Authenticate":"Bearer"});
  if(limited(req.ip||"?"))return err(429,null,-32000,"Rate limit exceeded",undefined,{"Retry-After":"60"});
  if(typeof req.body!=="string"||req.body.length>MAX_BODY)return err(413,null,-32600,"Request too large");
  try{msg=JSON.parse(req.body);}catch(e){return err(400,null,-32700,"Parse error: invalid JSON");}
  if(!msg||typeof msg!=="object"||Array.isArray(msg)||msg.jsonrpc!=="2.0"||typeof msg.method!=="string")return err(400,null,-32600,"Invalid request");
  ownId=Object.prototype.hasOwnProperty.call(msg,"id");if(!ownId)return {status:202,headers:{"Cache-Control":"no-store"},body:""};
  id=msg.id;if(typeof id!=="string"&&typeof id!=="number")return err(400,null,-32600,"Invalid request: id must be a string or number");
  params=msg.params&&typeof msg.params==="object"&&!Array.isArray(msg.params)?msg.params:{};
  if(msg.method==="initialize")return err(400,id,-32022,"Unsupported protocol version: this server speaks "+VERSIONS.join(", ")+" only and does not use initialize",{supported:VERSIONS,requested:typeof params.protocolVersion==="string"?params.protocolVersion:null});
  meta=params._meta&&typeof params._meta==="object"?params._meta:null;hv=h["mcp-protocol-version"];mv=meta?meta["io.modelcontextprotocol/protocolVersion"]:undefined;
  if(hv===undefined)return err(400,id,-32020,"Header mismatch: the MCP-Protocol-Version header is required");
  if(typeof mv!=="string")return err(400,id,-32602,"Invalid params: _meta must carry io.modelcontextprotocol/protocolVersion");
  if(hv!==mv)return err(400,id,-32020,"Header mismatch: MCP-Protocol-Version header '"+hv+"' does not match body value '"+mv+"'");
  if(VERSIONS.indexOf(mv)<0)return err(400,id,-32022,"Unsupported protocol version",{supported:VERSIONS,requested:mv});
  if(!meta["io.modelcontextprotocol/clientCapabilities"]||typeof meta["io.modelcontextprotocol/clientCapabilities"]!=="object")return err(400,id,-32602,"Invalid params: _meta must carry io.modelcontextprotocol/clientCapabilities");
  if(h["mcp-method"]===undefined)return err(400,id,-32020,"Header mismatch: the Mcp-Method header is required");
  if(h["mcp-method"]!==msg.method)return err(400,id,-32020,"Header mismatch: Mcp-Method header '"+h["mcp-method"]+"' does not match body value '"+msg.method+"'");
  if(msg.method==="tools/call"){if(h["mcp-name"]===undefined)return err(400,id,-32020,"Header mismatch: the Mcp-Name header is required for tools/call");
   if(decode(h["mcp-name"])!==params.name)return err(400,id,-32020,"Header mismatch: Mcp-Name header does not match the tool name in the body");}
  if(msg.method==="server/discover")return ok(id,{supportedVersions:VERSIONS,capabilities:{tools:{listChanged:false}},instructions:INSTRUCTIONS,ttlMs:TTL,cacheScope:"public"});
  if(msg.method==="tools/list"){if(params.cursor!==undefined&&params.cursor!=="")return err(200,id,-32602,"Invalid cursor");
   return ok(id,{tools:TOOLS.map(function(t){return {name:t.name,title:t.title,description:t.description,inputSchema:t.inputSchema,annotations:t.annotations};}),ttlMs:TTL,cacheScope:"public"});}
  if(msg.method==="tools/call"){name=params.name;if(typeof name!=="string")return err(200,id,-32602,"Invalid params for tools/call: name must be a string");
   tool=TOOLS.filter(function(t){return t.name===name;})[0];if(!tool)return err(200,id,-32602,"Unknown tool: "+name);
   args=params.arguments===undefined?{}:params.arguments;if(!args||typeof args!=="object"||Array.isArray(args))return err(200,id,-32602,"Invalid params for tools/call: 'arguments' must be an object");
   try{r=tool.run(args);}catch(e){if(e&&e.toolError)return ok(id,{content:[{type:"text",text:e.message}],isError:true});return err(500,id,-32603,"Internal error");}
   return ok(id,{content:[{type:"text",text:JSON.stringify(r)}],structuredContent:r,isError:false});}
  return err(404,id,-32601,"Method not found: "+msg.method);}
 return {handle:handle,tools:TOOLS};}
function createServer(deps,opts){var c=create(deps,opts);
 return http.createServer(function(req,res){var chunks=[],size=0,done=false;
  function send(r){if(done)return;done=true;res.writeHead(r.status,r.headers);res.end(r.body);}
  req.on("data",function(d){size+=d.length;if(size>MAX_BODY+1024){send({status:413,headers:{"Content-Type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",error:{code:-32600,message:"Request too large"}})});req.destroy();return;}chunks.push(d);});
  req.on("end",function(){var fwd=req.headers["x-forwarded-for"],ip=(typeof fwd==="string"&&fwd.split(",")[0].trim())||req.socket.remoteAddress;
   send(c.handle({method:req.method,url:req.url,headers:req.headers,ip:ip,body:Buffer.concat(chunks).toString("utf8")}));});
  req.on("error",function(){send({status:400,headers:{"Content-Type":"text/plain"},body:"bad request"});});});}
function defaults(){return {G:require("../../docs/world/game/kernel.js"),T:require("../../docs/world/game/tuning.js"),A:require("../../docs/world/game/autopilot.js"),L:require("../../docs/world/game/learn.js"),REG:require("../../docs/crx-agents.json")};}
module.exports={create:create,createServer:createServer,defaults:defaults,VERSIONS:VERSIONS,MAX_TICKS:MAX_TICKS};
if(require.main===module){var port=Number(process.env.PORT)||10000,srv=createServer(defaults(),{allowedOrigins:(process.env.ALLOWED_ORIGINS||"").split(",").map(function(x){return x.trim();}).filter(Boolean),authToken:process.env.MCP_AUTH_TOKEN||"",ratePerMin:process.env.RATE_PER_MIN===undefined?30:Number(process.env.RATE_PER_MIN)});
 srv.requestTimeout=15000;srv.headersTimeout=10000;srv.listen(port,"0.0.0.0",function(){console.log("codeximmortal-game-sim MCP server on port "+port+" (spec "+VERSIONS[0]+")");});}
