"use strict";
const test=require("node:test"),assert=require("node:assert"),L=require("../../docs/world/game/learn.js");
function lcg(seed){let s=seed>>>0;return function(){s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function data(n,seed,noise){const r=lcg(seed),X=[],y=[];for(let i=0;i<n;i++){const a=r()*2-1,b=r()*2-1,c=r();X.push([a,b,c]);y.push(a*2+b*0.5+(r()-0.5)*noise>0?1:0);}return {X:X,y:y};}
test("it learns a real signal and scores better than the base rate on rows it never saw",function(){
  const tr=data(600,1,0.6),te=data(600,2,0.6),m=L.fit(tr.X,tr.y),sc=L.score(m,te.X,te.y);
  assert.ok(sc.auc>0.9,"auc "+sc.auc);assert.ok(sc.skill>0.4,"skill "+sc.skill);assert.ok(sc.brier<sc.baseBrier);});
test("on pure noise it finds no skill (auc near 0.5, skill near zero or below)",function(){
  const r=lcg(5),X=[],y=[];for(let i=0;i<600;i++){X.push([r(),r(),r()]);y.push(r()<0.5?1:0);}
  const te=[],ty=[];for(let i=0;i<600;i++){te.push([r(),r(),r()]);ty.push(r()<0.5?1:0);}
  const sc=L.score(L.fit(X,y),te,ty);assert.ok(Math.abs(sc.auc-0.5)<0.08,"auc "+sc.auc);assert.ok(sc.skill<0.05,"skill "+sc.skill);});
test("the same rows give exactly the same model, and predictions stay in (0,1)",function(){
  const d=data(200,3,0.4),a=L.fit(d.X,d.y),b=L.fit(d.X,d.y);assert.deepEqual(a,b);
  d.X.forEach(x=>{const p=L.predict(a,x);assert.ok(p>0&&p<1&&isFinite(p));});});
test("bad input is refused instead of silently producing a model",function(){
  assert.throws(()=>L.fit([],[]),/non-empty/);assert.throws(()=>L.fit([[1,2],[1]],[0,1]),/same length/);
  assert.throws(()=>L.fit([[1,NaN]],[1]),/finite/);assert.throws(()=>L.fit([[1,2]],[2]),/0 or 1/);});
test("a constant feature does not break standardization",function(){
  const X=[[1,5],[2,5],[3,5],[4,5]],y=[0,0,1,1],m=L.fit(X,y);assert.ok(isFinite(L.predict(m,[2.5,5])));});
test("the module uses no network, storage or eval",function(){
  const src=require("fs").readFileSync(require("path").join(__dirname,"../../docs/world/game/learn.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  ["fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","innerHTML","Math.random"].forEach(w=>assert.ok(!src.includes(w),w));});
