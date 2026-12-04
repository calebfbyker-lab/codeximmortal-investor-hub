(function(root){
"use strict";
/* city-ledger.js: additive, read-only. Fetches city-events.json, re-checks the hash chain and the evidence rules in
   the browser, and shows a "Build ledger" box. It does not modify city.js or any other layer, and it never draws a
   building. Signatures are NOT verified here (presence only). */
var GENESIS=new Array(65).join("0");
var PR=/^https:\/\/github\.com\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\/pull\/[0-9]+$/;
var SHA40=/^[0-9a-f]{40}$/,SHA64=/^[0-9a-f]{64}$/;
var STATES=["construction","built","tested","verified"],RESULTS=["completed","failed","canceled","rejected"];
var subtle=null;
try{if(typeof crypto!=="undefined"&&crypto.subtle)subtle=crypto.subtle;else if(typeof require!=="undefined")subtle=require("crypto").webcrypto.subtle;}catch(e){}
function esc(s){return s.replace(/[\u0080-\uffff]/g,function(c){return "\\u"+("0000"+c.charCodeAt(0).toString(16)).slice(-4);});}
function canon(v){
 if(v===null)return "null";
 if(typeof v==="string")return esc(JSON.stringify(v));
 if(typeof v==="number"||typeof v==="boolean")return JSON.stringify(v);
 if(Array.isArray(v))return "["+v.map(canon).join(",")+"]";
 var ks=Object.keys(v).sort();
 return "{"+ks.map(function(k){return esc(JSON.stringify(k))+":"+canon(v[k]);}).join(",")+"}";}
function eventHash(ev){
 var b={},k;for(k in ev)if(Object.prototype.hasOwnProperty.call(ev,k)&&k!=="hash"&&k!=="sig")b[k]=ev[k];
 if(!subtle)return Promise.resolve(null);
 return subtle.digest("SHA-256",new TextEncoder().encode(canon(b))).then(function(buf){
  return Array.prototype.map.call(new Uint8Array(buf),function(x){return ("0"+x.toString(16)).slice(-2);}).join("");});}
function problems(ev,i){
 var p=[],e=ev&&ev.evidence||{};
 if(!ev||typeof ev!=="object")return ["not an object"];
 if(ev.seq!==i)p.push("seq should be "+i);
 if(typeof ev.task_id!=="string"||!/^T-[0-9]{4,}$/.test(ev.task_id))p.push("bad task_id");
 if(typeof ev.agent_id!=="string"||!/^[a-z0-9-]{3,40}$/.test(ev.agent_id))p.push("bad agent_id");
 if(typeof ev.model!=="string"||!ev.model)p.push("model missing (use [unknown])");
 if(STATES.indexOf(ev.city_state)<0)p.push("bad city_state");
 if(RESULTS.indexOf(ev.result)<0)p.push("bad result");
 if(typeof ev.prev!=="string"||!SHA64.test(ev.prev))p.push("bad prev");
 if(typeof ev.hash!=="string"||!SHA64.test(ev.hash))p.push("bad hash");
 if(ev.result==="completed"){
  if(typeof e.pr_url!=="string"||!PR.test(e.pr_url))p.push("completed needs a github.com PR URL");
  if(typeof e.head_sha!=="string"||!SHA40.test(e.head_sha))p.push("completed needs a 40-hex head_sha");
  if(!Array.isArray(e.files))p.push("completed needs a file list");}
 if(ev.city_state==="tested"||ev.city_state==="verified"){
  if(typeof e.test_output_hash!=="string"||!SHA64.test(e.test_output_hash))p.push("tested needs test_output_hash");
  if(e.test_kind!=="self_run"&&e.test_kind!=="independent")p.push("tested needs test_kind");}
 if(ev.city_state==="verified"){
  if(e.test_kind!=="independent")p.push("verified needs an independent run");
  if(typeof e.verifier!=="string"||!e.verifier)p.push("verified needs a named verifier");}
 if(ev.city_state!=="construction"&&(typeof ev.sig!=="string"||!ev.sig))p.push(ev.city_state+" needs a signature field");
 return p;}
function checkLedger(led){
 if(!led||led.ctp!=="0.1"||!Array.isArray(led.events))return Promise.resolve({ok:false,fatal:"not a CTP 0.1 ledger",rows:[]});
 var rows=[],prev=GENESIS,chain=Promise.resolve(),canHash=!!subtle;
 led.events.forEach(function(ev,i){chain=chain.then(function(){
  var pr=problems(ev,i);
  if(ev&&ev.prev!==prev)pr.push("prev does not match previous hash");
  return eventHash(ev).then(function(h){
   if(h!==null&&h!==ev.hash)pr.push("hash does not match content");
   rows.push({ev:ev,problems:pr});prev=ev&&ev.hash||prev;});});});
 return chain.then(function(){var bad=rows.filter(function(r){return r.problems.length;}).length;
  return {ok:bad===0,rows:rows,bad:bad,hashChecked:canHash};});}
function summarize(res){
 if(res.fatal)return "Ledger unreadable: "+res.fatal+".";
 var n=res.rows.length;
 if(!n)return "No agent builds recorded yet. Nothing in this city is claimed to have been built by an agent.";
 var c={construction:0,built:0,tested:0,verified:0};
 res.rows.forEach(function(r){if(!r.problems.length)c[r.ev.city_state]++;});
 return n+" event"+(n===1?"":"s")+": "+c.construction+" construction, "+c.built+" built, "+c.tested+" tested, "+c.verified+" verified"+(res.bad?"; "+res.bad+" failed checks and are not counted":"")+".";}
function build(res){
 var d=document,list=d.getElementById("list");if(!list||!list.parentNode)return;
 var box=d.createElement("section");box.className="box";box.id="city-ledger";box.style.marginTop="16px";box.setAttribute("aria-label","Build ledger");
 function t(tag,txt,st){var e=d.createElement(tag);e.textContent=txt;if(st)e.style.cssText=st;return e;}
 box.appendChild(t("h2","Build ledger","margin:0 0 4px;font-size:18px"));
 box.appendChild(t("p",summarize(res),"margin:4px 0"));
 var note=res.fatal?"The ledger could not be read, so nothing is shown. [unknown]":
  (res.hashChecked?"Hash chain re-checked in this browser. Signatures are NOT verified here.":"Hash chain could not be checked in this browser context. Signatures are NOT verified here.");
 box.appendChild(t("p",note,"color:var(--text-2);font-size:var(--fs-s);margin:4px 0"));
 if(!res.fatal&&res.rows.length){
  var ul=d.createElement("ul");ul.style.cssText="margin:6px 0;padding-left:18px";
  res.rows.slice(-20).forEach(function(r){var ev=r.ev||{},li=d.createElement("li");
   var label=r.problems.length?"INVALID":(ev.city_state==="tested"&&ev.evidence&&ev.evidence.test_kind==="self_run"?"tested (self-run, not independent)":ev.city_state);
   li.appendChild(t("span",String(ev.task_id)+" "+String(ev.agent_id)+" ["+String(ev.model)+"] "+label+" / "+String(ev.result)+" "));
   if(!r.problems.length&&ev.evidence&&PR.test(ev.evidence.pr_url||"")){var a=d.createElement("a");a.href=ev.evidence.pr_url;a.textContent="PR";a.style.color="var(--link)";li.appendChild(a);}
   if(r.problems.length)li.appendChild(t("span","("+r.problems.join("; ")+")","color:var(--danger)"));
   ul.appendChild(li);});
  box.appendChild(ul);}
 box.appendChild(t("p","A building appears here only after a recorded event with a PR link. Tested means a linked test run; verified means an outside re-run by a named person. The Workshop Yard stays a simulation. No revenue is shown.","color:var(--text-2);font-size:var(--fs-s);margin:4px 0"));
 list.parentNode.parentNode.insertBefore(box,list.parentNode);
 var live=d.getElementById("live");if(live)live.textContent=summarize(res);}
function run(){
 if(typeof fetch!=="function"||typeof document==="undefined")return;
 fetch("city-events.json",{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error("http "+r.status);return r.json();})
  .then(checkLedger).catch(function(e){return {ok:false,fatal:String(e&&e.message||e),rows:[]};}).then(build);}
root.__cityLedger={canon:canon,eventHash:eventHash,problems:problems,checkLedger:checkLedger,summarize:summarize,GENESIS:GENESIS};
if(typeof module!=="undefined"&&module.exports)module.exports=root.__cityLedger;
if(typeof document!=="undefined"){if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",run);else run();}
})(typeof window!=="undefined"?window:globalThis);
