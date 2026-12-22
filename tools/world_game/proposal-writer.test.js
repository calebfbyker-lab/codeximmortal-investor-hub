"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),R=require("../../docs/world/game/research.js");
const CORPUS={doctrine:[{id:"d1",text:"The steward may certify, refuse, recall or freeze. War needs a steward delegation. Codex cash is a simulation score, not spendable."}],
 logs:[{id:"l1",text:"house Amber declared war on Cobalt under DEL-3 restrictive rules and took 40 Codex cash"},
  {id:"l2",text:"no-confidence vote passed at 0.72 and Amber took the crown from Cobalt"},
  {id:"l3",text:"house Amber treasury gini rose as its Weapon Lab reached level 5"}],
 graph:{nodes:[{id:"H0",name:"Amber Bastion",kind:"house",note:"simulation"},{id:"H4",name:"Cobalt Lattice",kind:"house",note:"simulation"},{id:"IT-9",name:"Amber Wisp",kind:"item",note:"simulation"}],
  edges:[{a:"H0",b:"H4",rel:"warredWith"},{a:"H0",b:"IT-9",rel:"owns"}]}};
test("BM25 retrieves the passage that matches the query",()=>{
 const idx=R.makeIndex(CORPUS.logs),hits=R.bm25Search(idx,"who declared war",3);
 assert.equal(hits.length>0,true);assert.equal(hits[0].id,"l1","the war declaration outranks the rest");});
test("routing: graph queries follow entity relations, small doctrine rides whole (CAG), big logs retrieve (RAG)",()=>{
 const g=R.route("what does Amber Bastion war with",CORPUS);
 assert.equal(g.mode,"GRAPH");assert.ok(g.passages.some(function(p){return /Cobalt/.test(p.text);}));
 const c=R.route("anything",CORPUS);
 assert.equal(c.mode,"CAG","the small doctrine corpus rides whole");assert.equal(c.passages.length,1);
 const big=[];for(let i=0;i<600;i++)big.push({id:"b"+i,text:"log line "+i+" war trade item test"});
 assert.equal(R.route("war",{doctrine:big}).mode,"RAG","a doctrine corpus over the CAG limit routes to retrieval");
 assert.equal(R.route("war",{logs:big}).mode,"RAG");});
test("the content policy withholds banned claims and currency, fail-closed",()=>{
 const out=R.policyFilter([{id:"a",text:"the house made revenue and profit"},{id:"b",text:"treasury holds 400 Codex cash"}]);
 assert.equal(out.passages.length,1);assert.equal(out.passages[0].id,"b");
 assert.equal(out.held,1);});
test("the reactive layer fires threshold triggers with tuning suggestions",()=>{
 const view={season:7,tick:700,king:"H0",cards:[],
  houses:[{id:"H0",name:"Amber",K:0.9,treasury:2000,crowned:9,fault:false},
   {id:"H4",name:"Cobalt",K:0.2,treasury:50,crowned:1,fault:false},
   {id:"H2",name:"Vesper",K:0.3,treasury:50,crowned:1,fault:true}]};
 const t=R.react(view);
 assert.ok(t.some(function(x){return /gini/.test(x.why);}),"high spread fires the gini trigger");
 assert.ok(t.some(function(x){return /fault/.test(x.why);}),"a lab fault fires the fault trigger");
 assert.ok(t.some(function(x){return /crowns/.test(x.why);}),"a weak house fires the rubber trigger");
 assert.equal(R.react({houses:[]}).length,0,"an empty view fires nothing");});
test("a proposal cites evidence, withholds banned text, and ends in a reviewer box",()=>{
 const view={season:3,tick:300,king:null,cards:[],houses:[{id:"H0",name:"Amber",K:0.5,treasury:800,crowned:2,fault:false}]};
 const trig={why:"treasury gini 0.61 is above 0.6",numbers:{gini:0.61},suggest:[{key:"hoardBleed",direction:"up"}]};
 const text=R.writeProposal(view,R.route("war",{logs:CORPUS.logs}),trig);
 assert.match(text,/SIMULATION PROPOSAL/);
 assert.match(text,/\[l1\]/,"evidence is cited by source id");
 assert.match(text,/mode RAG/);
 assert.match(text,/Reviewer decision \(a human fills this in\): approve \/ hold \/ reject/);
 assert.match(text,/harness\.js 30 30/,"the risk line demands a harness validation");
 const banned=R.writeProposal(view,{mode:"RAG",passages:[{id:"x",text:"we made revenue"}]},trig);
 assert.ok(banned.indexOf("[x]")<0,"banned passages are never shown");assert.match(banned,/\(1 passage\(s\) withheld/);});
test("the writer is deterministic",()=>{
 const view={season:3,tick:300,king:null,cards:[],houses:[{id:"H0",name:"Amber",K:0.5,treasury:800,crowned:2,fault:false}]};
 const trig={why:"treasury gini 0.61 is above 0.6",suggest:[{key:"hoardBleed",direction:"up"}]};
 assert.equal(R.writeProposal(view,R.route("war",{logs:CORPUS.logs}),trig),R.writeProposal(view,R.route("war",{logs:CORPUS.logs}),trig));});
