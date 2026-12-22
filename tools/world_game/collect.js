"use strict";
/* tools/world_game/collect.js: the human-gated specialized data collector - the ONLY place live data may enter this ecosystem.
   Doctrine (non-negotiable): the docs/ pages never touch the network; synthetic data is the default; live collection is a Phase-2 human-gated capability.
   This tool is fail-closed three ways:
     1. DRY by default. Without --live it validates policy and prints what it WOULD fetch, and performs no network I/O at all.
     2. Allowlist only. https URLs, no credentials, no localhost/private hosts, and the host must be on the allowlist (default: the project's own domains).
     3. Gated corpus. Even a successful --live batch lands in corpus/inbox/ marked status:"gated" with a provenance manifest (url, time, sha256 per doc).
        Nothing enters the training corpus until a human promotes it (rename the manifest to *.ready) - the same human-gate discipline as the warlab.
   Usage: node tools/world_game/collect.js --dry URL [URL...]        (policy check only)
          node tools/world_game/collect.js --live URL [URL...]      (fetch, hash, write a gated manifest)
          node tools/world_game/collect.js --allow host URL ...     (extend the allowlist for this run)
   The fetch function is injectable for tests; the CLI is the only caller that passes a real one. */
const fs=require("fs"),path=require("path"),crypto=require("crypto");
const DEFAULT_ALLOW=["calebfbyker-lab.github.io","codeximmortal.com","honeyhivenexus.com"];
function sha256(text){return crypto.createHash("sha256").update(String(text),"utf8").digest("hex");}
function hostOf(u){try{return new URL(u).hostname;}catch(e){return null;}}
function isPrivate(host){return !host||/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|::1)/i.test(host)||/^172\.(1[6-9]|2\d|3[01])\./.test(host);}
function validateSource(url,allow){const u=String(url||"");
 if(!/^https:\/\//i.test(u))return {ok:false,reason:"only https URLs are accepted"};
 if(/:\/\/[^\/@]*@/.test(u))return {ok:false,reason:"credentials in URLs are never accepted"};
 const h=hostOf(u);if(isPrivate(h))return {ok:false,reason:"private or local hosts are never accepted"};
 if((allow||[]).indexOf(h)<0)return {ok:false,reason:"host not on the allowlist (use --allow to extend it deliberately)"};
 return {ok:true,host:h};}
function manifest(batchId,results,now){const docs=results.filter(function(r){return r.ok;}).map(function(r){return {url:r.url,sha256:sha256(r.text),bytes:Buffer.byteLength(String(r.text),"utf8")};});
 return {id:batchId,status:"gated",fetchedAt:now,allowlistUsed:true,
  docs:docs,
  refused:results.filter(function(r){return !r.ok;}).map(function(r){return {url:r.url,reason:r.reason};}),
  note:"Gated batch. Nothing here is training data until a human renames this manifest to .ready (the human gate)."};}
async function collectBatch(urls,fetchFn,allow,now){const results=[];
 for(const u of (urls||[])){const v=validateSource(u,allow);
  if(!v.ok){results.push({url:u,ok:false,reason:v.reason});continue;}
  try{const r=await fetchFn(u);const text=await r.text();
   results.push({url:u,ok:r.ok,text:text});}
  catch(e){results.push({url:u,ok:false,reason:"fetch failed: "+e.message});}}
 return manifest("BATCH-"+sha256(JSON.stringify(urls)).slice(0,12),results,now||"not-fetched");}
function writeManifest(dir,m){const file=path.join(dir,m.id+".json");
 if(!fs.existsSync(dir))fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(file,JSON.stringify(m,null,1));return file;}
module.exports={validateSource:validateSource,collectBatch:collectBatch,manifest:manifest,writeManifest:writeManifest,sha256:sha256,DEFAULT_ALLOW:DEFAULT_ALLOW};
if(require.main===module){
 const argv=process.argv.slice(2),live=argv.indexOf("--live")>=0,allow=DEFAULT_ALLOW.slice();
 let urls=argv.filter(function(a,i){return a!=="--live"&&a!=="--dry";});
 const ai=urls.indexOf("--allow");if(ai>=0){allow.push(urls[ai+1]);urls=urls.filter(function(_,j){return j!==ai&&j!==ai+1;});}
 if(!urls.length){console.error("collect: give at least one URL. --dry (default) checks policy only; --live fetches into a gated inbox.");process.exit(1);}
 if(!live){let bad=0;
  urls.forEach(function(u){const v=validateSource(u,allow);
   if(!v.ok)  {bad++;console.log("REFUSED "+u+" - "+v.reason);}
   else console.log("WOULD FETCH "+u+" (host "+v.host+" is on the allowlist; dry run: no network I/O was performed)");});
  console.log("collect: dry run done, "+(urls.length-bad)+" of "+urls.length+" would fetch. Re-run with --live to fetch into corpus/inbox (still gated).");
  process.exit(bad?1:0);}
 (async function(){const m=await collectBatch(urls,fetch,allow,new Date().toISOString());
  const file=writeManifest(path.join(__dirname,"..","corpus","inbox"),m);
  console.log("collect: "+m.docs.length+" doc(s) gated at "+file+". Refused: "+m.refused.length+".");
  console.log("collect: nothing is training data until a human renames the manifest to .ready.");})().catch(function(e){console.error("collect: "+e.message);process.exit(1);});}
