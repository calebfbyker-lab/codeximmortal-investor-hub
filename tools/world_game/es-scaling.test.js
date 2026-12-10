"use strict";
const test=require("node:test"),assert=require("node:assert"),T=require("./train_brain.js");
test("a mask leaves every other coordinate exactly unchanged",()=>{
 const n=40,mask=[...Array(10).keys()],th=new Float64Array(n).fill(.5);
 const r=T.es(th,x=>-x.reduce((s,v)=>s+v*v,0),10,16,.05,3,"mask",null,{mask,step:"normalized"});
 for(let j=10;j<n;j++)assert.equal(r.theta[j],.5);});
test("normalized steps with a mask close most of the gap in 400 dimensions",()=>{
 const n=400,t=Array.from({length:n},(_,i)=>((i*37)%11-5)/20),mask=[...Array(100).keys()];
 const fit=x=>-x.reduce((s,v,i)=>s+(v-t[i])**2,0),f0=fit(new Float64Array(n)),gap=t.slice(0,100).reduce((s,v)=>s+v*v,0);
 const r=T.es(new Float64Array(n),fit,50,64,.05,3,"hd",null,{mask,step:"normalized"});
 assert.ok((r.fitness-f0)/gap>.5,"closed "+((r.fitness-f0)/gap).toFixed(3));});
