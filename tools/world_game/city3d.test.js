"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const geo=require("../../docs/world/primitives.js"),C3=require("../../docs/world/game/city3d.js"),SRC=path.join(__dirname,"../../docs/world/game/city3d.js");
function ctx(tm,reduced){return {tm:tm||0,reduced:!!reduced,D:[],DL:[],box:geo.box,lineSeg:geo.lineSeg};}
function state(over){const houses=[];for(let i=0;i<7;i++)houses.push({id:"H"+i,name:"House "+i,K:0.5,treasury:200+i*150,lab:1+(i%3),mesh:i===1,fault:i===2,trust:50});
  return Object.assign({tick:100,houses:houses,king:{house:"H3"},items:[{house:"H0",status:"certified",dur:10},{house:"H0",status:"certified",dur:10},{house:"H1",status:"tested",dur:10}],pending:null,wars:[]},over||{});}
function node(tag){const n={tag:tag,children:[],attrs:{},style:{},handlers:{},_text:"",parent:null,id:"",title:"",type:"",
 get firstChild(){return n.children[0]||null;},get parentNode(){return n.parent;},
 appendChild(c){n.children.push(c);c.parent=n;return c;},removeChild(c){n.children.splice(n.children.indexOf(c),1);c.parent=null;return c;},
 setAttribute(k,v){n.attrs[k]=v;},addEventListener(t,f){(n.handlers[t]=n.handlers[t]||[]).push(f);},
 set textContent(v){n._text=String(v);},get textContent(){return n._text;}};return n;}
function fakeAPI(){const hooks={};return {hooks:hooks,flew:null,onFrame(n,f){hooks[n]=f;return true;},flyTo(o){this.flew=o;}};}
function bootRoot(search,api,stateFn){const stage=node("div"),root={location:{search:search},CityAPI:api||fakeAPI(),document:{createElement:node,getElementById:id=>id==="stage"?stage:null},__game:{state:stateFn||(()=>state())}};C3.boot(root);return {root:root,stage:stage};}

test("it is on with ?game=on alone",function(){
  assert.equal(C3.enabled("?game=on"),true);assert.equal(C3.enabled("?game=on&world=on"),true);assert.equal(C3.enabled("?world=on"),false);assert.equal(C3.enabled(""),false);});
test("the plot default and bounded override stay as before",function(){
  assert.deepEqual(C3.plotFrom(""),{x:0,z:-72,sp:12});assert.equal(C3.plotFrom("?gameplot=10,-60").z,-60);assert.equal(C3.plotFrom("?gameplot=999,0").x,0);});
test("drawing gives whole vertices, finite numbers, nothing below ground and nothing outside the plot",function(){
  const c=ctx(),p=C3.plotFrom("");C3.draw(c,state(),p);assert.ok(c.D.length>0);assert.equal(c.D.length%geo.STRIDE,0);
  for(let i=0;i<c.D.length;i+=geo.STRIDE){assert.ok(isFinite(c.D[i])&&isFinite(c.D[i+1])&&isFinite(c.D[i+2]));assert.ok(c.D[i+1]>=0,"y");assert.ok(Math.abs(c.D[i]-p.x)<=36+8&&Math.abs(c.D[i+2]-p.z)<=8,"inside plot");}});
test("war beams appear only for a pending war or a war that ended in the last 12 ticks",function(){
  const p=C3.plotFrom(""),none=ctx(0,true),pend=ctx(0,true),recent=ctx(0,true),old=ctx(0,true);
  C3.draw(none,state(),p);C3.draw(pend,state({pending:{att:"H0",def:"H5",at:103}}),p);
  C3.draw(recent,state({wars:[{tick:95,att:"H1",def:"H4",winner:"H1"}]}),p);C3.draw(old,state({wars:[{tick:50,att:"H1",def:"H4",winner:"H1"}]}),p);
  assert.equal(none.DL.length,0);assert.ok(pend.DL.length>0);assert.ok(recent.DL.length>0);assert.equal(old.DL.length,0);assert.equal(pend.DL.length%12,0);});
test("the beam blinks unless motion is reduced",function(){
  const p=C3.plotFrom(""),s=state({pending:{att:"H0",def:"H5",at:103}});let on=0,off=0;
  for(let t=0;t<40;t++){const c=ctx(t*.1,false);C3.draw(c,s,p);if(c.DL.length)on++;else off++;}assert.ok(on>0&&off>0);
  const r=ctx(1.7,true);C3.draw(r,s,p);assert.ok(r.DL.length>0);});
test("boot does nothing without the flag, or without CityAPI, and registers one frame hook with both",function(){
  const off=bootRoot("?world=on",null);assert.equal(off.root.__game3d.active(),false);
  const noApi={location:{search:"?game=on"},document:{createElement:node,getElementById:()=>null}};C3.boot(noApi);assert.equal(noApi.__game3d.active(),false);
  const on=bootRoot("?game=on");assert.equal(on.root.__game3d.active(),true);
  const api=on.root.CityAPI;assert.deepEqual(Object.keys(api.hooks),["game3d"]);
  const c=ctx();api.hooks.game3d(c);assert.ok(c.D.length>0);assert.equal(on.stage.children.length,1);
  assert.equal(on.root.__game3d.flyTo("H2"),true);assert.equal(api.flew.id,"game3d-H2");assert.equal(on.root.__game3d.flyTo("H9"),false);});
test("labels are this file's own violet chips, say simulation, follow the projection and are cleaned up",function(){
  const s0=state(),on=bootRoot("?game=on",null,()=>s0),api=on.root.CityAPI,c=ctx();
  api.hooks.game3d(Object.assign(c,{proj:(x,y,z)=>[x+50,y+50,z]}));
  const layer=on.stage.children[0];assert.equal(layer.children.length,8);
  layer.children.forEach(e=>{assert.ok(/simulation$/.test(e.textContent),e.textContent);assert.ok(e.style.cssText.indexOf("80,45,140")>=0,"violet");});
  assert.ok(layer.children.some(e=>e.textContent.indexOf("\u2605")===0));
  s0.houses.pop();
  api.hooks.game3d(Object.assign(ctx(),{proj:(x,y,z)=>[x,y,z]}));assert.equal(layer.children.length,7);
  api.hooks.game3d(ctx());layer.children.forEach(e=>assert.equal(e.style.display,"none"));
  api.hooks.game3d(Object.assign(ctx(),{proj:(x,y,z)=>[x,y,z]}));layer.children.forEach(e=>assert.equal(e.style.display,"block"));});
test("the source uses no innerHTML, eval, storage or network calls",function(){
  const src=fs.readFileSync(SRC,"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  ["innerHTML","eval(","new Function","localStorage","sessionStorage","fetch(","XMLHttpRequest","document.write"].forEach(w=>assert.ok(!src.includes(w),w));});
test("with the real kernel, a played game draws cleanly (runs only where the kernel file exists)",function(t){
  let G,REG;try{G=require("../../docs/world/game/kernel.js");REG=require("../../docs/crx-agents.json");}catch(e){t.skip("kernel not present");return;}
  const s=G.run({seed:2,registry:REG},1200,true);const c=ctx(1);C3.draw(c,s,C3.plotFrom(""));
  assert.equal(c.D.length%geo.STRIDE,0);for(let i=0;i<c.D.length;i++)assert.ok(isFinite(c.D[i]));});
