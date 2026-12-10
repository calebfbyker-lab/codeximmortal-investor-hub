"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const SRC=path.join(__dirname,"train_brain_parallel.js"),T=require(SRC);
let Sim=null,Brain=null;try{Sim=require("../../docs/world/lots/sim.js");Brain=require("../../docs/world/lots/brain.js");}catch(e){}
const hooked=!!(Sim&&Brain&&typeof Sim.setBrain==="function"&&typeof Sim.candidates==="function"&&typeof Sim.score==="function");
test("fitFrom averages the games and reports a rule violation as -1e9",()=>{
  assert.equal(T.fitFrom([{f:1},{f:3}]),2);assert.equal(T.fitFrom([{f:1},{bad:1}]),-1e9);});
test("parseArgs keeps the serial defaults and accepts overrides",()=>{
  const d=T.parseArgs([]);assert.equal(d.gens,20);assert.equal(d.pop,16);assert.equal(d.seeds,3);assert.equal(d.days,2);assert.ok(d.workers>=1&&d.workers<=16);assert.equal(d.out,"docs/world/lots/brain.json");
  const o=T.parseArgs(["--gens","5","--workers","3","--bench","--out","x.json"]);assert.equal(o.gens,5);assert.equal(o.workers,3);assert.equal(o.bench,true);assert.equal(o.out,"x.json");});
test("the batched search gives exactly the same answer as the serial search (toy problem, same random numbers)",async()=>{
  const target=Float64Array.from([.5,-1,2,.25,-.75]),fit=t=>-t.reduce((s,v,i)=>s+(v-target[i])*(v-target[i]),0);
  const mk=()=>{const r=T.mulberry(7);return()=>{let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r());};};
  const a=T.es(new Float64Array(5),fit,12,8,.3,.2,"t",null,mk());
  const b=await T.esAsync(new Float64Array(5),async c=>c.map(fit),12,8,.3,.2,"t",null,mk());
  assert.deepEqual(Array.from(b.theta),Array.from(a.theta));assert.equal(b.fitness,a.fitness);});
test("worker threads give the same game results as one thread (needs the sim.js hooks)",async t=>{
  if(!hooked){t.skip("sim.js hooks not present");return;}
  const th=Brain.init(Brain.CFG,(()=>{const r=T.mulberry(3);return()=>{let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r());};})());
  const tasks=[];for(const sd of [1,2,3,4])for(const x of [null,th])tasks.push({theta:x,seed:sd,days:1});
  const inline=T.makePool(0),pool=T.makePool(2);
  try{const a=await inline.run(tasks),b=await pool.run(tasks);assert.deepEqual(b,a);
   const f=await T.evalMany(pool,[th,th],[1,2],1);assert.equal(f[0],f[1]);assert.equal(f[0],T.fitFrom([a[1],a[3]]));}
  finally{await pool.close();}});
test("a pool of one thread starts and closes cleanly",async()=>{
  const pool=T.makePool(1);await pool.close();assert.ok(true);});
test("the trainer uses no network, eval, child process or browser storage",()=>{
  const src=fs.readFileSync(SRC,"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  ["fetch(","XMLHttpRequest","eval(","new Function","child_process","localStorage","sessionStorage","require(\"http","require(\"net"].forEach(w=>assert.ok(!src.includes(w),w));});
