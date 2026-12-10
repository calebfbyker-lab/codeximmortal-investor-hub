"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const G=require("./build_agent_cards.js");
const ROOT=path.join(__dirname,"..","..","docs","a2a");
test("four MN-NET cards with the required A2A fields",()=>{
  const r=G.build();assert.deepEqual(Object.keys(r.cards).sort(),["archivist","executor","sentinel","strategist"]);
  for(const c of Object.values(r.cards))assert.deepEqual(G.check(c),[]);
});
test("every card says it is a simulation and the endpoint is not live",()=>{
  for(const c of Object.values(G.build().cards)){assert.match(c.description,/not a running agent/);assert.match(c.description,/not live/);}
});
test("build is repeatable and hashing ignores key order",()=>{
  const a=G.build(),b=G.build();assert.equal(a.index.chain,b.index.chain);
  assert.notEqual(G.sha3({x:1}),G.sha3({x:2}));assert.equal(G.sha3({a:1,b:2}),G.sha3({b:2,a:1}));
});
test("committed cards and registry match the generator output",()=>{
  const r=G.build();
  for(const id of Object.keys(r.cards)){const f=path.join(ROOT,id,"agent-card.json");assert.ok(fs.existsSync(f),f);assert.deepEqual(JSON.parse(fs.readFileSync(f,"utf8")),r.cards[id]);}
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(ROOT,"index.json"),"utf8")),r.index);
});
test("no network, eval or storage in the generator",()=>{
  const s=fs.readFileSync(path.join(__dirname,"build_agent_cards.js"),"utf8");
  assert.ok(!/\b(fetch|XMLHttpRequest|eval|localStorage|child_process)\b/.test(s));
});
