"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const geo=require("../../docs/world/primitives.js"),C3=require("../../docs/world/game/city3d.js"),SRC=path.join(__dirname,"../../docs/world/game/city3d.js");
function ctx(tm,reduced){return {tm:tm||0,reduced:!!reduced,D:[],DL:[],box:geo.box,lineSeg:geo.lineSeg};}
function state(over){const houses=[];for(let i=0;i<7;i++)houses.push({id:"H"+i,name:"House "+i,K:0.5,treasury:200+i*150,lab:1+(i%3),mesh:i===1,fault:i===2,trust:50});
  return Object.assign({tick:100,houses:houses,king:{house:"H3"},items:[{house:"H0",status:"certified",dur:10},{house:"H0",status:"certified",dur:10},{house:"H1",status:"tested",dur:10}],pending:null,wars:[]},over||{});}
function fakeAPI(){const labels={},hooks={};return {labels:labels,hooks:hooks,onFrame(n,f){hooks[n]=f;return true;},addLabel(id,t,x,y,z){labels[id]={t:t,x:x,y:y,z:z};return true;},removeLabel(id){delete labels[id];},flyTo(o){this.flew=o;}};}

test("it is on only with both ?game=on and ?world=on",function(){
  assert.equal(C3.enabled("?game=on&world=on"),true);assert.equal(C3.enabled("?game=on"),false);assert.equal(C3.enabled("?world=on"),false);});
test("the plot defaults north of the War Lab and accepts a bounded override",function(){
  assert.deepEqual(C3.plotFrom(""),{x:0,z:-72,sp:12});assert.equal(C3.plotFrom("?gameplot=10,-60").z,-60);assert.equal(C3.plotFrom("?gameplot=999,0").x,0);});
test("houses sit in a row centred on the plot",function(){
  const p=C3.plotFrom("");assert.equal(C3.slot(0,7,p).x,-36);assert.equal(C3.slot(6,7,p).x,36);assert.equal(C3.slot(3,7,p).x,0);});
test("drawing gives whole vertices, finite numbers, nothing below ground and nothing outside the plot",function(){
  const c=ctx(),p=C3.plotFrom("");C3.draw(c,state(),p);assert.ok(c.D.length>0);assert.equal(c.D.length%geo.STRIDE,0);
  for(let i=0;i<c.D.length;i+=geo.STRIDE){assert.ok(isFinite(c.D[i])&&isFinite(c.D[i+1])&&isFinite(c.D[i+2]));assert.ok(c.D[i+1]>=0,"y");assert.ok(Math.abs(c.D[i]-p.x)<=36+8&&Math.abs(c.D[i+2]-p.z)<=8,"inside plot");}});
test("a rich house is taller than a poor one, up to a cap",function(){
  const h=C3.height;assert.ok(h({treasury:900})>h({treasury:100}));assert.equal(h({treasury:1e9}),18);assert.equal(h({treasury:0}),4);});
test("the crown adds geometry only for the king",function(){
  const a=ctx(),b=ctx();C3.draw(a,state(),C3.plotFrom(""));C3.draw(b,state({king:{house:null}}),C3.plotFrom(""));assert.ok(a.D.length>b.D.length);});
test("war beams appear only for a pending war or a war that ended in the last 12 ticks",function(){
  const p=C3.plotFrom(""),none=ctx(0,true),pend=ctx(0,true),recent=ctx(0,true),old=ctx(0,true);
  C3.draw(none,state(),p);C3.draw(pend,state({pending:{att:"H0",def:"H5",at:103}}),p);
  C3.draw(recent,state({wars:[{tick:95,att:"H1",def:"H4",winner:"H1"}]}),p);C3.draw(old,state({wars:[{tick:50,att:"H1",def:"H4",winner:"H1"}]}),p);
  assert.equal(none.DL.length,0);assert.ok(pend.DL.length>0);assert.ok(recent.DL.length>0);assert.equal(old.DL.length,0);assert.equal(pend.DL.length%12,0);});
test("the beam blinks unless motion is reduced",function(){
  const p=C3.plotFrom(""),s=state({pending:{att:"H0",def:"H5",at:103}});let on=0,off=0;
  for(let t=0;t<40;t++){const c=ctx(t*.1,false);C3.draw(c,s,p);if(c.DL.length)on++;else off++;}assert.ok(on>0&&off>0);
  const r=ctx(1.7,true);C3.draw(r,s,p);assert.ok(r.DL.length>0);});
test("labels are violet-style, say simulation, stay inside the label limit and are cleaned up",function(){
  const api=fakeAPI(),p=C3.plotFrom(""),s=state();let shown=C3.syncLabels(api,s,p,{});
  const ids=Object.keys(api.labels);assert.equal(ids.length,8);ids.forEach(id=>assert.ok(/simulation$/.test(api.labels[id].t),id));assert.ok(api.labels["game3d-H3"].t.startsWith("\u2605 "));
  assert.ok(ids.length+3<=32);s.houses.pop();shown=C3.syncLabels(api,s,p,shown);assert.equal(Object.keys(api.labels).length,7);assert.equal(api.labels["game3d-H6"],undefined);});
test("boot does nothing without both flags and registers one frame hook with them",function(){
  const off={location:{search:"?game=on"}};C3.boot(off);assert.equal(off.__game3d.active(),false);
  const api=fakeAPI(),on={location:{search:"?game=on&world=on"},CityAPI:api,__game:{state:()=>state()}};C3.boot(on);
  assert.equal(on.__game3d.active(),true);assert.deepEqual(Object.keys(api.hooks),["game3d"]);
  const c=ctx();api.hooks.game3d(c);assert.ok(c.D.length>0);assert.equal(Object.keys(api.labels).length,8);
  assert.equal(on.__game3d.flyTo("H2"),true);assert.equal(api.flew.id,"game3d-H2");assert.equal(on.__game3d.flyTo("H9"),false);
  const noGame=fakeAPI(),on2={location:{search:"?game=on&world=on"},CityAPI:noGame};C3.boot(on2);const c2=ctx();noGame.hooks.game3d(c2);assert.equal(c2.D.length,0);
  const noApi={location:{search:"?game=on&world=on"}};C3.boot(noApi);assert.equal(noApi.__game3d.active(),false);});
test("the source uses no innerHTML, eval, storage or network calls",function(){
  const src=fs.readFileSync(SRC,"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  ["innerHTML","eval(","new Function","localStorage","sessionStorage","fetch(","XMLHttpRequest","document.write"].forEach(w=>assert.ok(!src.includes(w),w));});
test("with the real kernel, a played game draws cleanly (runs only where the kernel file exists)",function(t){
  let G,REG;try{G=require("../../docs/world/game/kernel.js");REG=require("../../docs/crx-agents.json");}catch(e){t.skip("kernel not present");return;}
  const s=G.run({seed:2,registry:REG},1200,true);const c=ctx(1);C3.draw(c,s,C3.plotFrom(""));
  assert.equal(c.D.length%geo.STRIDE,0);for(let i=0;i<c.D.length;i++)assert.ok(isFinite(c.D[i]));});
