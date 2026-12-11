/* tools/agents/llm.js: a small client for a local Ollama server (default http://localhost:11434). No dependencies; needs Node 18+ for fetch.
   It asks for JSON that matches a schema, then checks the reply itself, because the server's constraint is not trusted on its own.
   It never throws: every failure comes back as {ok:false, reason}, so callers fall back to deterministic text and tests run with no model.
   It only talks to the model. It reads and writes no files, runs no commands and edits nothing. What the model returns is a proposal, not an action. */
'use strict';
const DEFAULTS={host:process.env.OLLAMA_HOST||'http://localhost:11434',model:process.env.CODEX_MODEL||'qwen3.5:4b',timeoutMs:120000,retries:1,temperature:0};
function check(schema,v,path){
 path=path||'$';
 const t=schema.type;
 if(schema.enum&&schema.enum.indexOf(v)<0)return path+': not one of the allowed values';
 if(t==='object'){
  if(v===null||typeof v!=='object'||Array.isArray(v))return path+': expected object';
  const props=schema.properties||{};
  for(const k of schema.required||[])if(!(k in v))return path+'.'+k+': missing';
  for(const k of Object.keys(v)){
   if(!props[k]){if(schema.additionalProperties===false)return path+'.'+k+': not allowed';continue;}
   const e=check(props[k],v[k],path+'.'+k);if(e)return e;}
  return null;}
 if(t==='array'){
  if(!Array.isArray(v))return path+': expected array';
  if(schema.maxItems!==undefined&&v.length>schema.maxItems)return path+': too many items';
  for(let i=0;i<v.length;i++){const e=schema.items?check(schema.items,v[i],path+'['+i+']'):null;if(e)return e;}
  return null;}
 if(t==='string'){if(typeof v!=='string')return path+': expected string';if(schema.maxLength!==undefined&&v.length>schema.maxLength)return path+': too long';return null;}
 if(t==='integer'){return Number.isInteger(v)?null:path+': expected integer';}
 if(t==='number'){return typeof v==='number'&&isFinite(v)?null:path+': expected number';}
 if(t==='boolean'){return typeof v==='boolean'?null:path+': expected boolean';}
 return null;}
function parseJson(text){
 if(typeof text!=='string')return {error:'no text'};
 try{return {value:JSON.parse(text)};}catch(e){}
 const m=/\{[\s\S]*\}/.exec(text);
 if(m){try{return {value:JSON.parse(m[0])};}catch(e){}}
 return {error:'reply was not valid JSON'};}
async function post(url,body,timeoutMs,fetchImpl){
 const ctl=new AbortController(),timer=setTimeout(function(){ctl.abort();},timeoutMs);
 try{
  const res=await fetchImpl(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:ctl.signal});
  if(!res.ok)return {error:'server answered '+res.status};
  return {json:await res.json()};
 }catch(e){return {error:e&&e.name==='AbortError'?'timed out after '+timeoutMs+' ms':'could not reach the model server ('+(e&&e.message||e)+')'};}
 finally{clearTimeout(timer);}}
async function chat(opts){
 const o=Object.assign({},DEFAULTS,opts),fetchImpl=o.fetchImpl||globalThis.fetch;
 if(!fetchImpl)return {ok:false,reason:'fetch is not available (Node 18 or later is needed)'};
 let last='no attempt made';
 for(let attempt=0;attempt<=o.retries;attempt++){
  const r=await post(o.host.replace(/\/$/,'')+'/api/chat',{model:o.model,messages:o.messages,stream:false,format:o.schema||undefined,options:{temperature:o.temperature}},o.timeoutMs,fetchImpl);
  if(r.error){last=r.error;if(/reach|timed out/.test(r.error))break;continue;}
  const text=r.json&&r.json.message&&r.json.message.content,p=parseJson(text);
  if(p.error){last=p.error;continue;}
  const bad=o.schema?check(o.schema,p.value):null;
  if(bad){last='reply did not match the schema: '+bad;continue;}
  return {ok:true,data:p.value,model:o.model,attempts:attempt+1};}
 return {ok:false,reason:last};}
async function available(opts){
 const o=Object.assign({},DEFAULTS,opts),fetchImpl=o.fetchImpl||globalThis.fetch;
 try{
  const res=await fetchImpl(o.host.replace(/\/$/,'')+'/api/tags');
  if(!res.ok)return {up:false,reason:'server answered '+res.status};
  const names=((await res.json()).models||[]).map(function(m){return m.name;});
  return {up:true,hasModel:names.some(function(n){return n===o.model||n.split(':')[0]===o.model;}),models:names};
 }catch(e){return {up:false,reason:'could not reach the model server'};}}
module.exports={chat:chat,available:available,check:check,parseJson:parseJson,DEFAULTS:DEFAULTS};
