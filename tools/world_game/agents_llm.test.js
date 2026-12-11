/* Tests for tools/agents/llm.js. A throwaway local HTTP server stands in for Ollama, so no model is needed and nothing leaves this machine.
   Run: node --test "tools/world_game/*.test.js" */
'use strict';
const test=require('node:test'),assert=require('node:assert'),http=require('http');
const L=require('../agents/llm.js');
const schema={type:'object',required:['summary','confidence'],additionalProperties:false,properties:{summary:{type:'string',maxLength:20},confidence:{type:'string',enum:['low','medium','high']}}};
const msgs=[{role:'user',content:'hi'}];
function serve(handler){
 return new Promise(function(resolve){
  const seen=[],srv=http.createServer(function(q,s){
   let b='';q.on('data',function(d){b+=d;});
   q.on('end',function(){seen.push({url:q.url,method:q.method,body:b?JSON.parse(b):null});handler(q,s,seen.length-1);});});
  srv.listen(0,'127.0.0.1',function(){resolve({host:'http://127.0.0.1:'+srv.address().port,seen:seen,close:function(){return new Promise(function(r){srv.close(r);});}});});});}
function reply(text){return function(q,s){s.setHeader('Content-Type','application/json');s.end(JSON.stringify({message:{role:'assistant',content:text}}));};}
test('check accepts a matching value and rejects missing, extra, wrong-type, enum and length violations',function(){
 assert.strictEqual(L.check(schema,{summary:'ok',confidence:'low'}),null);
 assert.match(L.check(schema,{summary:'ok'}),/confidence: missing/);
 assert.match(L.check(schema,{summary:'ok',confidence:'low',x:1}),/x: not allowed/);
 assert.match(L.check(schema,{summary:5,confidence:'low'}),/expected string/);
 assert.match(L.check(schema,{summary:'ok',confidence:'sure'}),/not one of the allowed/);
 assert.match(L.check(schema,{summary:'this is much too long for the limit',confidence:'low'}),/too long/);
 assert.match(L.check({type:'array',maxItems:1,items:{type:'integer'}},[1,2]),/too many/);
 assert.match(L.check({type:'array',items:{type:'integer'}},[1.5]),/expected integer/);});
test('parseJson reads plain JSON, pulls JSON out of surrounding text, and reports garbage',function(){
 assert.deepStrictEqual(L.parseJson('{"a":1}').value,{a:1});
 assert.deepStrictEqual(L.parseJson('Sure! {"a":1} Hope that helps').value,{a:1});
 assert.ok(L.parseJson('nothing here').error);
 assert.ok(L.parseJson(undefined).error);});
test('chat sends a non-streaming, temperature-0 request with the schema and returns checked data',async function(){
 const s=await serve(reply('{"summary":"fine","confidence":"high"}'));
 try{
  const r=await L.chat({host:s.host,model:'m1',messages:msgs,schema:schema});
  assert.strictEqual(r.ok,true);assert.deepStrictEqual(r.data,{summary:'fine',confidence:'high'});assert.strictEqual(r.attempts,1);
  const b=s.seen[0].body;
  assert.strictEqual(s.seen[0].url,'/api/chat');assert.strictEqual(s.seen[0].method,'POST');
  assert.strictEqual(b.model,'m1');assert.strictEqual(b.stream,false);assert.strictEqual(b.options.temperature,0);assert.deepStrictEqual(b.format,schema);assert.deepStrictEqual(b.messages,msgs);
 }finally{await s.close();}});
test('chat retries a bad reply and then succeeds',async function(){
 const replies=['not json','{"summary":"x","confidence":"certain"}','{"summary":"ok","confidence":"low"}'];
 const s=await serve(function(q,s2,i){reply(replies[i])(q,s2);});
 try{
  const r=await L.chat({host:s.host,messages:msgs,schema:schema,retries:2});
  assert.strictEqual(r.ok,true);assert.strictEqual(r.attempts,3);assert.strictEqual(s.seen.length,3);
 }finally{await s.close();}});
test('chat gives up with a reason when every reply breaks the schema',async function(){
 const s=await serve(reply('{"summary":"x","confidence":"low","extra":1}'));
 try{
  const r=await L.chat({host:s.host,messages:msgs,schema:schema,retries:1});
  assert.strictEqual(r.ok,false);assert.match(r.reason,/did not match the schema/);assert.strictEqual(s.seen.length,2);
 }finally{await s.close();}});
test('chat reports a server error without retrying forever',async function(){
 const s=await serve(function(q,s2){s2.statusCode=500;s2.end('boom');});
 try{
  const r=await L.chat({host:s.host,messages:msgs,schema:schema,retries:1});
  assert.strictEqual(r.ok,false);assert.match(r.reason,/server answered 500/);
 }finally{await s.close();}});
test('chat does not throw when nothing is listening and does not retry',async function(){
 const r=await L.chat({host:'http://127.0.0.1:1',messages:msgs,schema:schema,retries:3,timeoutMs:3000});
 assert.strictEqual(r.ok,false);assert.match(r.reason,/could not reach the model server/);});
test('chat times out on a server that never answers',async function(){
 const s=await serve(function(){});
 try{
  const r=await L.chat({host:s.host,messages:msgs,schema:schema,timeoutMs:150,retries:0});
  assert.strictEqual(r.ok,false);assert.match(r.reason,/timed out/);
 }finally{await s.close();}});
test('available reports the server and whether the model is installed',async function(){
 const s=await serve(function(q,s2){s2.end(JSON.stringify({models:[{name:'qwen3.5:4b'},{name:'llama3.1:8b'}]}));});
 try{
  const a=await L.available({host:s.host,model:'qwen3.5:4b'});assert.strictEqual(a.up,true);assert.strictEqual(a.hasModel,true);
  const b=await L.available({host:s.host,model:'missing:1b'});assert.strictEqual(b.up,true);assert.strictEqual(b.hasModel,false);
  assert.strictEqual(s.seen[0].url,'/api/tags');
 }finally{await s.close();}
 const c=await L.available({host:'http://127.0.0.1:1'});assert.strictEqual(c.up,false);});
test('a custom fetch can be injected, so callers can test without any server',async function(){
 const f=async function(){return {ok:true,json:async function(){return {message:{content:'{"summary":"ok","confidence":"low"}'}};}};};
 const r=await L.chat({fetchImpl:f,messages:msgs,schema:schema});assert.strictEqual(r.ok,true);});
