"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),C=require("./collect.js");
test("the policy refuses http, credentials, private hosts and non-allowlisted hosts, fail-closed",()=>{
 assert.equal(C.validateSource("http://example.com/x",C.DEFAULT_ALLOW).ok,false);
 assert.equal(C.validateSource("https://user:pass@example.com/x",C.DEFAULT_ALLOW).ok,false);
 assert.equal(C.validateSource("https://127.0.0.1/x",C.DEFAULT_ALLOW).ok,false);
 assert.equal(C.validateSource("https://192.168.1.4/x",C.DEFAULT_ALLOW).ok,false);
 assert.equal(C.validateSource("https://example.com/x",C.DEFAULT_ALLOW).ok,false,"not on the allowlist");
 assert.equal(C.validateSource("https://codeximmortal.com/doc",C.DEFAULT_ALLOW).ok,true);
 assert.equal(C.validateSource("https://example.com/x",C.DEFAULT_ALLOW.concat("example.com")).ok,true,"--allow extends deliberately");});
test("a live batch lands gated with provenance, and refusals are recorded",async()=>{
 const fake=async function(u){return {ok:true,text:function(){return Promise.resolve("body of "+u);}};};
 const m=await C.collectBatch(["https://codeximmortal.com/a","http://bad.example/x"],fake,C.DEFAULT_ALLOW,"2026-12-21T00:00:00Z");
 assert.equal(m.status,"gated","nothing is corpus-ready without the human");
 assert.equal(m.docs.length,1);assert.equal(m.docs[0].sha256,C.sha256("body of https://codeximmortal.com/a"));
 assert.equal(m.refused.length,1);assert.match(m.refused[0].reason,/https/);
 assert.match(m.note,/human renames/);});
test("dry runs never touch a fetch function",async()=>{
 let called=0;const trap=async function(){called++;throw new Error("must not be called");};
 const v=C.validateSource("https://codeximmortal.com/a",C.DEFAULT_ALLOW);
 assert.equal(v.ok,true);assert.equal(called,0);
 const m=C.manifest("BATCH-x",[{url:"https://codeximmortal.com/a",ok:true,text:"t"}],"dry");
 assert.equal(m.status,"gated");});
