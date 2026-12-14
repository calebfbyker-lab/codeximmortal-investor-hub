"use strict";
const test=require("node:test"),assert=require("node:assert");
const geo=require("../../docs/world/primitives.js"),C3=require("../../docs/world/game/city3d.js");
function ctx(){return {tm:0,reduced:true,D:[],DL:[],box:geo.box,lineSeg:geo.lineSeg};}
function state(over){const houses=[];for(let i=0;i<7;i++)houses.push({id:"H"+i,name:"House "+i,K:0.5,treasury:200,lab:1,mesh:false,fault:false,trust:50});
 return Object.assign({tick:100,houses:houses,king:{house:"H3"},season:4,
  items:[{house:"H0",status:"draft",dur:10},{house:"H0",status:"tested",dur:10},{house:"H1",status:"certified",dur:10}],
  market:[{item:"IT-1",ask:10,seller:"H0",tick:1},{item:"IT-2",ask:12,seller:"H1",tick:2},{item:"IT-3",ask:14,seller:"H2",tick:3}],
  stats:{wars:3,trades:2},freeze:{trade:false,war:false,lab:false},pending:null,wars:[]},over||{});}
test("the quarter draws the four sites and the Game gate, on the ground, with whole vertices",function(){
  const d=ctx();C3.quarter(d,state());assert.ok(d.D.length>0);assert.equal(d.D.length%geo.STRIDE,0);
  const pts=[];for(let i=0;i<d.D.length;i+=geo.STRIDE){assert.ok(isFinite(d.D[i])&&isFinite(d.D[i+1])&&isFinite(d.D[i+2]));
   assert.ok(d.D[i+1]>=0,"above ground");pts.push([d.D[i],d.D[i+2]]);}
  const S=C3.SITES;["council","market","yard","war"].forEach(k=>assert.ok(pts.some(p=>Math.abs(p[0]-S[k].x)<=S[k].hw+1&&Math.abs(p[1]-S[k].z)<=S[k].hd+1),k+" is drawn at its site"));
  assert.ok(pts.some(p=>Math.abs(p[0])<=4&&Math.abs(p[1]+59)<=2.5),"the Game gate is drawn where the quarter road ends");});
test("draw adds the quarter in district mode and not in row mode, exactly",function(){
  const p=C3.plotFrom(""),row={x:0,z:-72,sp:12,custom:true},a=ctx(),b=ctx(),q=ctx();
  C3.draw(a,state(),p);C3.draw(b,state(),row);C3.quarter(q,state());
  assert.equal(a.D.length-b.D.length,q.D.length);});
test("quarter counts clamp and survive an empty state",function(){
  assert.deepEqual(C3.quarterCounts({}),{asks:0,wip:0,wars:0,season:0,frozen:false});
  assert.deepEqual(C3.quarterCounts(state()),{asks:3,wip:2,wars:3,season:4,frozen:false});
  const big=state({market:Array.from({length:9},(_,k)=>({ask:k})),stats:{wars:9},season:40,
   items:Array.from({length:9},(_,k)=>({status:"tested",dur:1})),freeze:{trade:true,war:false,lab:false}});
  assert.deepEqual(C3.quarterCounts(big),{asks:6,wip:6,wars:5,season:12,frozen:true});});
test("quarter chips name what they show and end with simulation",function(){
  const chips=C3.quarterChips(state());
  assert.deepEqual(chips.map(c=>c.id),["game3d-b-council","game3d-b-market","game3d-b-yard","game3d-b-war"]);
  chips.forEach(c=>{assert.ok(/simulation$/.test(c.t),c.t);assert.ok(isFinite(c.x)&&isFinite(c.y)&&isFinite(c.z));});
  assert.ok(chips[1].t.indexOf("3 asks")>=0);assert.ok(chips[2].t.indexOf("2 in test")>=0);assert.ok(chips[3].t.indexOf("3 wars")>=0);
  ["council","market","yard","war"].forEach((k,i)=>{assert.equal(chips[i].x,C3.SITES[k].x,k+" chip x");assert.equal(chips[i].z,C3.SITES[k].z,k+" chip z");});});
test("pick returns the nearest hotspot inside the radius and null outside",function(){
  const hot=[{id:"H0",sx:100,sy:100},{id:"H1",sx:130,sy:100},{id:"H2",sx:null,sy:null}];
  assert.equal(C3.pick(hot,104,102,26),"H0");
  assert.equal(C3.pick(hot,126,100,26),"H1");
  assert.equal(C3.pick(hot,160,100,26),null);
  assert.equal(C3.pick([],100,100,26),null);});
test("draw highlights only the selected house with one extra box",function(){
  const p=C3.plotFrom(""),a=ctx(),b=ctx();
  C3.draw(a,state(),p);C3.draw(b,state(),p,"H3");
  assert.ok(b.D.length>a.D.length);assert.equal((b.D.length-a.D.length)%geo.STRIDE,0);});
