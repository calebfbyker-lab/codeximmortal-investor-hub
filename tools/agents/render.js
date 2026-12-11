/* tools/agents/render.js: turns a structured agent report into a short message a person would write: first person, plain words, what I did, why,
   what I checked, what I am not sure about, what I need from you. The template does the work and always works with no model.
   An optional model pass (polish) may only rephrase: its text is thrown away, and the template is used instead, if it adds a number or file name that is not in
   the report, hides an uncertainty or a request, or overclaims. Nothing here reads or writes files. A message is not a decision and not canon. */
'use strict';
const L=require('./llm.js');
const S=function(n){return {type:'string',maxLength:n};};
const LIST=function(m){return {type:'array',maxItems:m,items:S(200)};};
const REPORT_SCHEMA={type:'object',required:['agent','did','why','evidence','unsure','need'],additionalProperties:false,properties:{agent:S(40),did:S(300),why:S(300),evidence:LIST(8),unsure:LIST(6),need:LIST(4)}};
const POLISH_SCHEMA={type:'object',required:['text'],additionalProperties:false,properties:{text:S(1200)}};
const FOOTER='This is a proposal. Nothing has been changed for real, and you decide what happens next.';
const RULES='You rewrite a status report as a short, friendly message from one teammate to another. Use plain words, first person, no hype. Use only the facts, numbers and file names that are in the JSON; do not add any. If "unsure" has items, say plainly what you are not sure about. If "need" has items, ask for them. Reply as JSON: {"text": "..."}.';
function sentence(s){s=String(s).trim().replace(/[.\s]+$/,'');return s?s.charAt(0).toUpperCase()+s.slice(1)+'.':'';}
function bullets(a){return a.map(function(x){return '- '+sentence(x);}).join('\n');}
function render(report){
 const bad=L.check(REPORT_SCHEMA,report);
 if(bad)return {ok:false,reason:'report is malformed: '+bad};
 const parts=['Hi, it\'s '+report.agent+'. '+sentence(report.did),'Here is why: '+sentence(report.why)];
 parts.push(report.evidence.length?'What I checked:\n'+bullets(report.evidence):'I have no checks to report.');
 parts.push(report.unsure.length?'What I am not sure about:\n'+bullets(report.unsure):'I have not flagged anything as uncertain.');
 parts.push(report.need.length?'What I need from you:\n'+bullets(report.need):'I do not need anything from you right now.');
 parts.push(FOOTER);
 return {ok:true,text:parts.join('\n\n')};}
function facts(report){return [report.agent,report.did,report.why].concat(report.evidence,report.unsure,report.need).join('\n');}
const NUM=/\d+(?:\.\d+)?/g,PATH=/[\w.\-]+(?:\/[\w.\-]+)+|\b[\w\-]+\.(?:js|json|md|html|css|yml|csv)\b/g;
const OVERCLAIM=/\b(guarantee[sd]?|definitely|certainly|flawless|perfect|proven)\b|100\s*%/gi;
function guard(report,text){
 if(typeof text!=='string'||text.trim().length<40||text.length>1200)return {ok:false,reason:'text is missing, too short or too long'};
 if(/```/.test(text))return {ok:false,reason:'text contains a code block'};
 const f=facts(report),have=function(re,s){return new Set((s.match(re)||[]).map(function(x){return x.replace(/[.\-]+$/,'');}));};
 const nf=have(NUM,f),pf=have(PATH,f),fl=f.toLowerCase();
 for(const n of have(NUM,text))if(!nf.has(n))return {ok:false,reason:'it added the number '+n};
 for(const p of have(PATH,text))if(!pf.has(p))return {ok:false,reason:'it added the file name '+p};
 for(const w of (text.match(OVERCLAIM)||[]))if(fl.indexOf(w.toLowerCase())<0)return {ok:false,reason:'it overclaims ("'+w+'")'};
 if(report.unsure.length&&!/not sure|unsure|uncertain|don't know|do not know|unknown/i.test(text))return {ok:false,reason:'it hid the uncertainty'};
 if(report.need.length&&!/need|please|could you|would you|can you/i.test(text))return {ok:false,reason:'it dropped the request'};
 return {ok:true};}
async function polish(report,opts){
 const base=render(report);
 if(!base.ok)return base;
 const r=await L.chat(Object.assign({},opts,{messages:[{role:'system',content:RULES},{role:'user',content:JSON.stringify(report)}],schema:POLISH_SCHEMA}));
 if(!r.ok)return {ok:true,text:base.text,source:'template',reason:r.reason};
 const g=guard(report,r.data.text);
 if(!g.ok)return {ok:true,text:base.text,source:'template',reason:'model text rejected: '+g.reason};
 return {ok:true,text:r.data.text.trim()+'\n\n'+FOOTER,source:'model'};}
module.exports={render:render,polish:polish,guard:guard,REPORT_SCHEMA:REPORT_SCHEMA,FOOTER:FOOTER};
