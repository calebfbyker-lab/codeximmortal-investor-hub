"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const geo=require("../../docs/world/primitives.js"),C3=require("../../docs/world/game/city3d.js"),GD=require("../../docs/graph-data.js"),
 SRC=path.join(__dirname,"../../docs/world/game/city3d.js"),CITY=path.join(__dirname,"../../docs/city.js"),GRAPH=path.join(__dirname,"../../docs/graph-data.js");
function ctx(tm,reduced){return {tm:tm||0,reduced:!!reduced,D:[],DL:[],box:geo.box,lineSeg:geo.lineSeg};}
function state(over){const houses=[];for(let i=0;i<7;i++)houses.push({id:"H"+i,name:"House "+i,K:0.5,treasury:200+i*150,lab:1+(i%3),mesh:i===1,fault:i===2,trust:50});
  return Object.assign({tick:100,houses:houses,king:{house:"H3"},items:[{house:"H0",status:"certified",dur:10},{house:"H0",status:"certified",dur:10},{house:"H1",status:"tested",dur:10}],pending:null,wars:[]},over||{});}
function node(tag){const n={tag:tag,children:[],attrs:{},style:{},handlers:{},_text:"",parent:null,id:"",title:"",type:"",
 get firstChild(){return n.children[0]||null;},get parentNode(){return n.parent;},
 appendChild(c){n.children.push(c);c.parent=n;return c;},removeChild(c){n.children.splice(n.children.indexOf(c),1);c.parent=null;return c;},
 setAttribute(k,v){n.attrs[k]=v;},addEventListener(t,f){(n.handlers[t]=n.handlers[t]||[]).push(f);},
 set textContent(v){n._text=String(v);},get textContent(){return n._text;}};return n;}
function fakeAPI(){const hooks={};return {hooks:hooks,flew:null,onFrame(n,f){hooks[n]=f;return true;},flyTo(o){this.flew=o;}};
 }
function bootRoot(search,api,stateFn){const stage=node("div"),root={location:{search:search},CityAPI:api||fakeAPI(),document:{createElement:node,getElementById:id=>id==="stage"?stage:null},__game:{state:stateFn||(()=>state())}};C3.boot(root);return {root:root,stage:stage};}
const ROW={x:0,z:-72,sp:12,custom:true};

test("it is on with ?game=on alone",function(){
  assert.equal(C3.enabled("?game=on"),true);assert.equal(C3.enabled("?game=on&world=on"),true);assert.equal(C3.enabled("?world=on"),false);assert.equal(C3.enabled(""),false);});
test("the plot default and bounded override work, and only an override marks the plot as custom",function(){
  assert.deepEqual(C3.plotFrom(""),{x:0,z:-72,sp:12});assert.equal(C3.plotFrom("?gameplot=10,-60").z,-60);assert.equal(C3.plotFrom("?gameplot=10,-60").custom,true);
  assert.equal(C3.plotFrom("?gameplot=999,0").x,0);assert.equal(C3.plotFrom("?gameplot=999,0").custom,undefined);});
test("the district table matches the layout in city.js and graph-data.js, and the node counts",function(){
  const city=fs.readFileSync(CITY,"utf8"),graph=fs.readFileSync(GRAPH,"utf8");
  Object.keys(C3.DIST).forEach(k=>{const d=C3.DIST[k],txt=k==="proto"?graph:city;
    const m=new RegExp(k+":\\{c:\\[(-?[\\d.]+),(-?[\\d.]+)\\],cols:(\\d+),sp:([\\d.]+)\\}").exec(txt);
    assert.ok(m,"layout entry for "+k);assert.deepEqual([+m[1],+m[2],+m[3],+m[4]],[d.c[0],d.c[1],d.cols,d.sp],k);
    assert.equal(GD.NODES.filter(n=>n.d===k).length,d.count,k+" node count");});});
test("every mapped district exists and the default layout is used only for exactly seven houses",function(){
  C3.HOUSE_DISTRICT.forEach(k=>assert.ok(C3.DIST[k],k));assert.equal(C3.HOUSE_DISTRICT.length,7);
  assert.equal(C3.mode(7,C3.plotFrom("")),"district");assert.equal(C3.mode(7,C3.plotFrom("?gameplot=0,-72")),"row");assert.equal(C3.mode(6,C3.plotFrom("")),"row");});
test("district layout: houses stay clear of every district, the ring road, each other and the ground edge",function(){
  const pos=C3.layout(7,C3.plotFrom(""));assert.equal(pos.length,7);
  pos.forEach((p,i)=>{assert.ok(isFinite(p.x)&&isFinite(p.z),"finite "+i);assert.ok(Math.hypot(p.x,p.z)>24,"ring "+i);assert.ok(Math.abs(p.x)<=120&&Math.abs(p.z)<=120,"bounds "+i);
    Object.keys(C3.DIST).forEach(k=>{const d=C3.DIST[k],h=C3.half(k);
      assert.ok(!(Math.abs(p.x-d.c[0])<h[0]+5&&Math.abs(p.z-d.c[1])<h[1]+5),"house "+i+" touches "+k);});});
  for(let i=0;i<7;i++)for(let j=i+1;j<7;j++)assert.ok(Math.hypot(pos[i].x-pos[j].x,pos[i].z-pos[j].z)>=9,"houses "+i+" and "+j);});
test("district layout: each house stands in its mapped district's neighbourhood",function(){
  const pos=C3.layout(7,C3.plotFrom(""));pos.forEach((p,i)=>{const k=C3.HOUSE_DISTRICT[i];assert.equal(p.district,k);
    const d=C3.DIST[k];assert.ok(Math.hypot(p.x-d.c[0],p.z-d.c[1])<45,"house "+i+" is near "+k);});});
test("row layout: a custom plot or another house count puts the houses in a row on the plot",function(){
  const a=C3.layout(7,ROW);assert.equal(a[0].z,-72);assert.ok(a[0].x<a[6].x);assert.equal(a[3].x,0);
  const b=C3.layout(5,C3.plotFrom(""));assert.equal(b.length,5);b.forEach(p=>assert.equal(p.z,-72));});
test("drawing gives whole vertices and finite numbers, nothing below ground, in both layouts",function(){
  [C3.plotFrom(""),ROW].forEach(p=>{const c=ctx();C3.draw(c,state(),p);assert.ok(c.D.length>0);assert.equal(c.D.length%geo.STRIDE,0);
    for(let i=0;i<c.D.length;i+=geo.STRIDE){assert.ok(isFinite(c.D[i])&&isFinite(c.D[i+1])&&isFinite(c.D[i+2]));assert.ok(c.D[i+1]>=0,"y");}});});
test("row layout: nothing is drawn outside the plot",function(){
  const c=ctx();C3.draw(c,state(),ROW);for(let i=0;i<c.D.length;i+=geo.STRIDE){assert.ok(Math.abs(c.D[i])<=36+8&&Math.abs(c.D[i+2]+72)<=8,"inside plot");}});
test("war beams appear only for a pending war or a war that ended in the last 12 ticks",function(){
  const p=C3.plotFrom(""),none=ctx(0,true),pend=ctx(0,true),recent=ctx(0,true),old=ctx(0,true);
  C3.draw(none,state(),p);C3.draw(pend,state({pending:{att:"H0",def:"H5",at:103}}),p);
  C3.draw(recent,state({wars:[{tick:95,att:"H1",def:"H4",winner:"H1"}]}),p);C3.draw(old,state({wars:[{tick:50,att:"H1",def:"H4",winner:"H1"}]}),p);
  assert.equal(none.DL.length,0);assert.ok(pend.DL.length>0);assert.ok(recent.DL.length>0);assert.equal(old.DL.length,0);assert.equal(pend.DL.length%12,0);});
test("the beam blinks unless motion is reduced",function(){
  const p=C3.plotFrom(""),s=state({pending:{att:"H0",def:"H5",at:103}});let on=0,off=0;
  for(let t=0;t<40;t++){const c=ctx(t*.1,false);C3.draw(c,s,p);if(c.DL.length)on++;else off++;}assert.ok(on>0&&off>0);
  const r=ctx(1.7,true);C3.draw(r,s,p);assert.ok(r.DL.length>0);});
test("declutter stacks chips that overlap and leaves distant chips alone",function(){
  const w=C3.chipWidth("House 0 \u00b7 K 0.5 \u00b7 simulation"),items=[{p:[100,200],w:w},{p:[110,200],w:w},{p:[120,205],w:w},{p:[900,50],w:w}];
  C3.declutter(items);const ys=items.map(i=>i.y);assert.equal(new Set(ys).size,4);
  const far=items.find(i=>i.p[0]===900);assert.equal(far.y,50);
  const near=items.filter(i=>i.p[0]<200).map(i=>i.y).sort((a,b)=>a-b);for(let i=1;i<near.length;i++)assert.ok(near[i]-near[i-1]>=12.9);});
test("boot does nothing without the flag, or without CityAPI, and registers one frame hook with both",function(){
  const off=bootRoot("?world=on",null);assert.equal(off.root.__game3d.active(),false);
  const noApi={location:{search:"?game=on"},document:{createElement:node,getElementById:()=>null}};C3.boot(noApi);assert.equal(noApi.__game3d.active(),false);
  const on=bootRoot("?game=on");assert.equal(on.root.__game3d.active(),true);
  const api=on.root.CityAPI;assert.deepEqual(Object.keys(api.hooks),["game3d"]);
  const c=ctx();api.hooks.game3d(c);assert.ok(c.D.length>0);assert.equal(on.stage.children.length,1);
  assert.equal(on.root.__game3d.layout().length,7);
  assert.equal(on.root.__game3d.flyTo("H2"),true);assert.equal(api.flew.id,"game3d-H2");assert.ok(isFinite(api.flew.x)&&isFinite(api.flew.z)&&isFinite(api.flew.top));
  assert.equal(on.root.__game3d.flyTo("H9"),false);});
test("labels are this file's own violet chips, say simulation, follow the projection, add the quarter chip only in row mode and are cleaned up",function(){
  const s0=state(),on=bootRoot("?game=on",null,()=>s0),api=on.root.CityAPI,c=ctx();
  api.hooks.game3d(Object.assign(c,{proj:(x,y,z)=>[x+200,y+50,z+200]}));
  const layer=on.stage.children[0];assert.equal(layer.children.length,11);
  layer.children.forEach(e=>{assert.ok(/simulation$/.test(e.textContent),e.textContent);assert.ok(e.style.cssText.indexOf("80,45,140")>=0,"violet");});
  ["Council hall","Marketplace","Workshop Yard","War memorial"].forEach(function(n){assert.ok(layer.children.some(function(e){return e.textContent.indexOf(n)===0;}),n);});
  assert.ok(layer.children.some(e=>e.textContent.indexOf("\u2605")===0));assert.ok(!layer.children.some(e=>/^Game quarter/.test(e.textContent)));
  s0.houses.pop();
  api.hooks.game3d(Object.assign(ctx(),{proj:(x,y,z)=>[x+200,y+50,z+200]}));assert.equal(layer.children.length,7);assert.ok(layer.children.some(e=>/^Game quarter/.test(e.textContent)));
  api.hooks.game3d(ctx());layer.children.forEach(e=>assert.equal(e.style.display,"none"));
  api.hooks.game3d(Object.assign(ctx(),{proj:(x,y,z)=>[x+200,y+50,z+200]}));layer.children.forEach(e=>assert.equal(e.style.display,"block"));});
test("chips that land on the same screen spot get different positions",function(){
  const on=bootRoot("?game=on"),api=on.root.CityAPI;api.hooks.game3d(Object.assign(ctx(),{proj:()=>[400,300]}));
  const layer=on.stage.children[0],tr=layer.children.map(e=>e.style.transform);assert.equal(layer.children.length,11);assert.equal(new Set(tr).size,11);});
test("a custom plot shows the row and the quarter chip with seven houses",function(){
  const on=bootRoot("?game=on&gameplot=0,-72"),api=on.root.CityAPI;api.hooks.game3d(Object.assign(ctx(),{proj:(x,y,z)=>[x+200,y,z+200]}));
  const layer=on.stage.children[0];assert.equal(layer.children.length,8);assert.ok(layer.children.some(e=>/^Game quarter/.test(e.textContent)));
  assert.equal(on.root.__game3d.layout()[0].z,-72);});
test("the source uses no innerHTML, eval, storage or network calls",function(){
  const src=fs.readFileSync(SRC,"utf8").replace(/\/*[\s\S]*?\*\//,"");
  ["innerHTML","eval(","new Function","localStorage","sessionStorage","fetch(","XMLHttpRequest","document.write"].forEach(w=>assert.ok(!src.includes(w),w));});
test("with the real kernel, a played game draws cleanly in both layouts (runs only where the kernel file exists)",function(t){
  let G,REG;try{G=require("../../docs/world/game/kernel.js");REG=require("../../docs/crx-agents.json");}catch(e){t.skip("kernel not present");return;}
  const s=G.run({seed:2,registry:REG},1200,true);[C3.plotFrom(""),ROW].forEach(p=>{const c=ctx(1);C3.draw(c,s,p);
    assert.equal(c.D.length%geo.STRIDE,0);for(let i=0;i<c.D.length;i++)assert.ok(isFinite(c.D[i]));});});
