"use strict";
const test=require("node:test"),assert=require("node:assert");
const Layer=require("../../docs/world/lots/layer.js");
function fake(){const labs={};return {labs,api:{addLabel:(id,t,x,y,z)=>{labs[id]=t;return true;},removeLabel:id=>{delete labs[id];}}};}
function ctx(ppu,off){return {D:[],box(){},tm:0,W:1100,proj:(x,y,z)=>off?[-500,-500]:[550+x*ppu,300+(z+92)*ppu-y*ppu*.3]};}
function overlap(a,b){return a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;}
function pairs(L){const b=L.labelsShown();let n=0;for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++)if(overlap(b[i],b[j]))n++;return n;}
function frames(L,c,n){for(let i=0;i<n;i++)L.draw(c);}
test("without the declutter option every label is added, as before",()=>{
 const f=fake(),L=Layer.create({api:f.api});L.draw(ctx(2));assert.equal(Object.keys(f.labs).length,21);assert.equal(L.labelsShown().length,0);});
test("zoomed out: at most 18 labels, none overlapping, and the selected sim is kept",()=>{
 const f=fake(),L=Layer.create({api:f.api,declutter:true});L.draw(ctx(2));const n=Object.keys(f.labs).length;
 assert.ok(n>0&&n<21&&n<=18,"labels "+n);assert.equal(n,L.labelsShown().length);assert.equal(pairs(L),0);assert.ok(f.labs["lots-S0"],"selected sim label");});
test("zoomed in: at least as many labels as zoomed out, still none overlapping and at most 18",()=>{
 const a=fake(),La=Layer.create({api:a.api,declutter:true});La.draw(ctx(2));
 const b=fake(),Lb=Layer.create({api:b.api,declutter:true});Lb.draw(ctx(12));
 assert.ok(Lb.labelsShown().length>=La.labelsShown().length);assert.ok(Lb.labelsShown().length<=18);assert.equal(pairs(Lb),0);});
test("labels that move off screen are removed from the API, not just hidden",()=>{
 const f=fake(),L=Layer.create({api:f.api,declutter:true});L.draw(ctx(2));assert.ok(Object.keys(f.labs).length>0);
 frames(L,ctx(2,true),3);assert.equal(Object.keys(f.labs).length,0);assert.equal(L.labelsShown().length,0);});
test("selecting another sim gives that sim a label",()=>{
 const f=fake(),L=Layer.create({api:f.api,declutter:true});L.draw(ctx(2));L.select("S5");frames(L,ctx(2),3);assert.ok(f.labs["lots-S5"],"S5 label");assert.equal(pairs(L),0);});
