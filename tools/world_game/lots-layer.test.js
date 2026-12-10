"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const Sim=require("../../docs/world/lots/sim.js");
const L=require("../../docs/world/lots/layer.js");
function fakeCtx(proj){var c={tm:0,D:[],DL:[],reduced:false,flyLog:[],calls:[],proj:proj,
 box:function(D,cx,y,cz,w,h,d,col,m){c.calls.push({k:"box",cx:cx,y:y,cz:cz,w:w,h:h,d:d,col:col,m:m});D.push([cx,y,cz,w,h,d]);},
 prism:function(D,cx,cz,r,y,h,n,col,m){c.calls.push({k:"prism",cx:cx,y:y,cz:cz,r:r,h:h,n:n,col:col,m:m});D.push([cx,y,cz,r,h,n]);},
 fly:function(o){c.flyLog.push(o);}};return c;}
function fakeApi(){var a={labels:{},ticks:[],frames:[],flights:[],errors:0,onTick:function(n,f){a.ticks.push([n,f]);return true;},onFrame:function(n,f){a.frames.push([n,f]);return true;},
 addLabel:function(id,text,x,y,z){a.labels[id]={text:text,x:x,y:y,z:z};return true;},removeLabel:function(id){delete a.labels[id];},flyTo:function(o){a.flights.push(o);},stats:function(){return {errors:a.errors};}};return a;}
function El(tag){this.tag=tag;this.style={};this.children=[];this.listeners={};this.textContent="";this.parentNode=null;this.value="";this.type="";}
El.prototype.appendChild=function(c){c.parentNode=this;this.children.push(c);return c;};
El.prototype.removeChild=function(c){var i=this.children.indexOf(c);if(i>=0)this.children.splice(i,1);c.parentNode=null;return c;};
El.prototype.addEventListener=function(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f);};
El.prototype.getBoundingClientRect=function(){return {left:10,top:20};};
El.prototype.click=function(){(this.listeners.click||[]).forEach(function(f){f({});});};
function fire(el,type,ev){(el.listeners[type]||[]).forEach(function(f){f(ev);});}
function fakeDoc(){var stage=new El("div"),canvas=new El("canvas"),doc={stage:stage,canvas:canvas,listeners:{},createElement:function(t){return new El(t);},
 getElementById:function(id){return id==="stage"?stage:id==="city"?canvas:null;},addEventListener:function(t,f){(doc.listeners[t]=doc.listeners[t]||[]).push(f);}};return doc;}
function all(e,out){out=out||[];out.push(e);e.children.forEach(function(c){all(c,out);});return out;}
function button(doc,re){const b=all(doc.stage).find(e=>e.tag==="button"&&re.test(e.textContent));assert.ok(b,"no button "+re);return b;}
function hud(){const api=fakeApi(),doc=fakeDoc(),layer=L.create({api:api});layer.hud=L.createHud(layer,doc,doc.stage);return {api,doc,layer};}
test("tick advances sim time at the configured speed with a step cap, and pause stops it",()=>{
 const layer=L.create({simMinutesPerSecond:4,api:fakeApi()});const t0=Sim.state().min;layer.tick(2);
 assert.ok(Math.abs(Sim.state().min-(t0+8))<=.5,"advanced "+(Sim.state().min-t0));
 layer.tick(1e9);assert.ok(Sim.state().min-(t0+8)<=10.01,"cap held");
 layer.setSpeed(0);const t1=Sim.state().min;layer.tick(5);assert.equal(Sim.state().min,t1);
 layer.setSpeed(12);assert.equal(layer.getSpeed(),12);});
test("the quarter stands on open ground north of warlab and ?lotsplot= moves it",()=>{
 const layer=L.create({api:fakeApi()}),mid=layer.toWorld(24,21);
 assert.ok(Math.abs(mid[0]-0)<1e-9&&Math.abs(mid[1]+92)<1e-9,"center "+mid);
 const w0=layer.toWorld(0,0),w1=layer.toWorld(Sim.W,Sim.H);assert.ok(w1[0]-w0[0]<=60&&w1[1]-w0[1]<=52,"quarter size");
 assert.ok(w1[1]<-60,"stays north of the warlab district edge");
 assert.deepEqual(L.plotFrom("?game=on&lotsplot=30,-100"),[30,-100]);assert.deepEqual(L.plotFrom("?game=on"),[0,-92]);assert.deepEqual(L.plotFrom("?lotsplot=999,0"),[0,-92]);
 const moved=L.create({api:fakeApi(),center:[30,-100]}),m2=moved.toWorld(24,21);assert.ok(Math.abs(m2[0]-30)<1e-9&&Math.abs(m2[1]+100)<1e-9);});
test("district rectangles block walk tiles but never household floors or the road, so nobody is trapped",()=>{
 const layer=L.create({api:fakeApi()});const g=Sim.grids(),W=Sim.W;
 let spot=null;for(let y=0;y<Sim.H&&!spot;y++)for(let x=0;x<W&&!spot;x++)if(Sim.free(x,y)&&g.floorOf[y*W+x]<0&&g.tile[y*W+x]!==1)spot=[x,y];
 assert.ok(spot);const p=layer.toWorld(spot[0]+.5,spot[1]+.5);
 layer.stamp([{x:p[0],z:p[1],w:layer.scale,d3:layer.scale}]);assert.equal(Sim.free(spot[0],spot[1]),false);
 layer.stamp([{x:0,z:-92,w:4000,d3:4000}]);
 Sim.state().objs.filter(o=>o.h!==null).forEach(o=>assert.ok(Sim.useTile(o),"trapped "+o.type));
 let roadFree=false;for(let y=18;y<=21&&!roadFree;y++)for(let x=0;x<W;x++)if(g.tile[y*W+x]===1&&Sim.free(x,y)){roadFree=true;break;}
 assert.ok(roadFree,"road stayed walkable");});
test("the world is drawn: zones, seven homes with two walls each, every object, all finite, above ground and inside the quarter",()=>{
 const layer=L.create({api:fakeApi()}),c=fakeCtx();layer.drawWorld(c);const S=Sim.state();
 const boxes=c.calls.filter(k=>k.k==="box"),prisms=c.calls.filter(k=>k.k==="prism"),sc=layer.scale;
 assert.equal(boxes.filter(b=>Math.abs(b.w-7*sc)<1e-9&&Math.abs(b.d-6*sc)<1e-9).length,7,"seven home floors");
 assert.equal(boxes.filter(b=>b.h===2.4).length,14,"two walls per home");
 assert.equal(boxes.filter(b=>b.h===.14&&b.y===.08).length,Sim.ZONES.length,"one slab per zone");
 assert.ok(boxes.length+prisms.length>=S.objs.length+7+14+Sim.ZONES.length,"every object drawn");
 assert.ok(prisms.length>=25,"trees, plants and the fountain are prisms");
 c.calls.forEach(k=>Object.keys(k).forEach(f=>{if(typeof k[f]==="number")assert.ok(isFinite(k[f]),f);}));
 c.calls.forEach(k=>assert.ok(k.y>=0,"below ground"));
 const mid=layer.toWorld(24,21);
 c.calls.forEach(k=>{assert.ok(Math.abs(k.cx-mid[0])<=Sim.W/2*sc+3,"x outside quarter "+k.cx);assert.ok(Math.abs(k.cz-mid[1])<=Sim.H/2*sc+3,"z outside quarter "+k.cz);});});
test("the setting is drawn: a lawn, a road with two sidewalks, and a low front wall with a sign for each of the six venues",()=>{
 const layer=L.create({api:fakeApi()}),c=fakeCtx();layer.drawWorld(c);const sc=layer.scale,boxes=c.calls.filter(k=>k.k==="box");
 assert.equal(boxes.filter(b=>b.m[0]===9&&Math.abs(b.w-(Sim.W+8)*sc)<1e-9).length,1,"one lawn");
 assert.equal(boxes.filter(b=>Math.abs(b.w-Sim.W*sc)<1e-9&&b.h===.04).length,1,"one road");
 assert.equal(boxes.filter(b=>Math.abs(b.w-Sim.W*sc)<1e-9&&b.h===.05).length,2,"two sidewalks");
 const venues=Sim.ZONES.filter(z=>!z.park);assert.equal(boxes.filter(b=>b.h===1.1).length,venues.length,"front walls");
 assert.equal(boxes.filter(b=>b.h===.45&&b.y===1.2).length,venues.length,"signs");});
test("objects are small models: composites, glowing screens only while in use, foliage material on trees and plants, and a fallback without prisms",()=>{
 const layer=L.create({api:fakeApi()}),S=Sim.state();
 const bed=S.objs.find(o=>o.type==="bed"),tv=S.objs.find(o=>o.type==="tv"),count=o=>{const c=fakeCtx();layer.drawWorld(c);return c.calls.length;};
 const base=count();const c1=fakeCtx();layer.drawWorld(c1);
 const glow=c=>c.calls.filter(k=>k.k==="box"&&k.m[0]===2&&Math.abs(k.w-1.2*.68)<1e-9).length;
 assert.equal(glow(c1),0,"no screen glows when nobody uses a TV");
 tv.user="S0";const c2=fakeCtx();layer.drawWorld(c2);assert.equal(glow(c2),1,"the TV in use glows");tv.user=null;
 assert.ok(c1.calls.filter(k=>k.m&&k.m[0]===9).length>=25+1,"trees, plants and the lawn use the foliage material");
 assert.ok(c1.calls.length>S.objs.length*2,"models are made of several parts, "+c1.calls.length+" calls for "+S.objs.length+" objects");
 const noPrism={D:[],n:0,box:function(){noPrism.n++;}};layer.drawWorld(noPrism);assert.ok(noPrism.n>S.objs.length,"fallback draws boxes");});
test("the world draws without a prism helper and a new purchase shows up in the next frame",()=>{
 const layer=L.create({api:fakeApi()}),c1=fakeCtx();layer.drawWorld(c1);
 const s=Sim.state().sims[0],P=Sim.HPOS[s.h];let ok=false;for(let y=P[1];y<P[1]+6&&!ok;y++)for(let x=P[0];x<P[0]+7&&!ok;x++)if(Sim.canPlace(s.id,"bookshelf",x,y)){ok=Sim.place(s.id,"bookshelf",x,y);}
 assert.ok(ok);const c2=fakeCtx();layer.drawWorld(c2);assert.ok(c2.calls.length>c1.calls.length,"the bookshelf is drawn");});
test("figures have legs, arms, torso, head and hair, selection ring, crown marker, and lie down to sleep",()=>{
 const api=fakeApi(),layer=L.create({api:api}),c=fakeCtx(),S=Sim.state();layer.drawFigures(c);
 const bodyHead=c.calls.filter(k=>k.k==="box"&&k.m&&k.m[0]===1&&k.m[1]>=11&&k.m[1]<14*37+13);
 assert.equal(bodyHead.length,S.sims.length*2,"torso and head per sim");
 assert.ok(c.calls.filter(k=>k.k==="box").length>=S.sims.length*7,"seven parts per figure");
 assert.equal(c.calls.filter(k=>k.k==="box"&&k.m&&k.m[0]===2&&Math.abs(k.w-layer.scale*1.5)<1e-9).length,1,"selection ring");
 const s=S.sims[0];s.act={id:"sleep",phase:"do"};s.vx=Sim.HPOS[0][0]+.5;s.vy=Sim.HPOS[0][1]+.5;
 const c2=fakeCtx();layer.drawFigures(c2);const torso=c2.calls.find(k=>k.m&&k.m[1]===11),head=c2.calls.find(k=>k.m&&k.m[1]===12);
 assert.ok(torso.w>torso.d,"torso lies flat");assert.ok(torso.y>.5&&torso.y<.8,"on the bed");assert.ok(head.cx<torso.cx,"head at the pillow end");
 c2.calls.forEach(k=>assert.ok(isFinite(k.cx)&&isFinite(k.cz)&&k.y>=0));});
test("figures: one label each plus one per place, all saying simulation, and a crown marker on the ruling house",()=>{
 const api=fakeApi(),layer=L.create({api:api}),c=fakeCtx();layer.draw(c);const S=Sim.state();
 assert.equal(Object.keys(api.labels).filter(k=>/^lots-S\d+$/.test(k)).length,S.sims.length);
 assert.equal(Object.keys(api.labels).filter(k=>/^lots-zone-/.test(k)).length,Sim.ZONES.length,"a label for every place");
 assert.ok(Object.keys(api.labels).length<=32,"within the CityAPI label limit");
 Object.keys(api.labels).forEach(k=>assert.ok(/simulation$/.test(api.labels[k].text),api.labels[k].text));
 Sim.advance(60*24*8);assert.ok(S.crown.house!==null);
 const c2=fakeCtx();layer.draw(c2);assert.equal(c2.calls.filter(k=>k.k==="box"&&k.m&&k.m[0]===2&&Math.abs(k.w-.26)<1e-9).length,S.sims.filter(s=>s.h===S.crown.house).length);
 assert.ok(api.labels["lots-crown"]);assert.ok(Object.keys(api.labels).length<=32);});
test("labels follow the figures within three frames",()=>{
 const api=fakeApi(),layer=L.create({api:api}),c=fakeCtx();layer.draw(c);const s=Sim.state().sims[0];
 s.px+=5;layer.draw(c);layer.draw(c);layer.draw(c);const w=layer.toWorld(s.px,s.py);
 assert.ok(Math.abs(api.labels["lots-S0"].x-w[0])<1e-9,"label did not follow");});
test("the crown flies the camera once, with the same target fields the game houses use",()=>{
 const layer=L.create({api:fakeApi()});const c0=fakeCtx();layer.draw(c0);assert.equal(c0.flyLog.length,0);
 Sim.advance(60*24*8);const c1=fakeCtx();layer.draw(c1);assert.equal(c1.flyLog.length,1);const f=c1.flyLog[0];
 assert.ok(typeof f.id==="string"&&isFinite(f.x)&&isFinite(f.z)&&isFinite(f.d3)&&isFinite(f.top)&&typeof f.name==="string",JSON.stringify(f));
 const c2=fakeCtx();layer.draw(c2);assert.equal(c2.flyLog.length,0);});
test("clicking a figure in the 3D view selects it, a drag does not, and a click on nothing changes nothing",()=>{
 const {doc,layer}=hud(),S=Sim.state(),proj=(x,y,z)=>[x*20+400,z*20+300],c=fakeCtx(proj);
 layer.bindInput(doc);const target=S.sims[7],w=layer.toWorld(target.px,target.py),sx=w[0]*20+400+10,sy=w[1]*20+300+20;
 fire(doc.canvas,"pointerdown",{clientX:sx,clientY:sy});fire(doc.canvas,"pointerup",{clientX:sx+2,clientY:sy+1});layer.draw(c);
 assert.equal(layer.selected(),"S7","figure picked");assert.ok(all(doc.stage).some(e=>e.textContent===Sim.nm(target)+" \u00b7 "+Sim.CAST[target.h].n),"panel switched to the picked sim");
 fire(doc.canvas,"pointerdown",{clientX:100,clientY:100});fire(doc.canvas,"pointerup",{clientX:160,clientY:100});layer.draw(c);assert.equal(layer.selected(),"S7","a drag is not a click");
 fire(doc.canvas,"pointerdown",{clientX:5,clientY:5});fire(doc.canvas,"pointerup",{clientX:5,clientY:5});layer.draw(c);assert.equal(layer.selected(),"S7","a click on empty ground keeps the selection");});
test("keyboard: Space pauses and resumes, 1 to 4 set the speed, typing in a field is ignored",()=>{
 const {doc,layer}=hud();layer.bindInput(doc);const key=(k,tag)=>doc.listeners.keydown.forEach(f=>f({key:k,target:{tagName:tag||"BODY"},preventDefault(){}}));
 layer.setSpeed(12);key(" ");assert.equal(layer.getSpeed(),0);key(" ");assert.equal(layer.getSpeed(),12);
 key("1");assert.equal(layer.getSpeed(),1);key("2");assert.equal(layer.getSpeed(),4);key("3");assert.equal(layer.getSpeed(),12);key("4");assert.equal(layer.getSpeed(),40);
 key("1","INPUT");assert.equal(layer.getSpeed(),40,"ignored while typing");key("x");assert.equal(layer.getSpeed(),40);});
test("diagnostics: frame, fps, vertex and hook error counts are shown in the panel and in report(), and errors turn the line red",()=>{
 const {api,doc,layer}=hud(),c=fakeCtx();c.tm=1;layer.draw(c);c.tm=1.02;layer.draw(c);layer.hud.refresh();
 const d=layer.diag();assert.equal(d.frames,2);assert.ok(d.fps>=20&&d.fps<=60,"fps "+d.fps);assert.ok(d.verts>0);assert.equal(d.errors,0);
 const line=all(doc.stage).find(e=>/^Render: /.test(e.textContent));assert.ok(line&&/hook errors 0/.test(line.textContent));assert.notEqual(line.style.color,"#c0504d");
 api.errors=2;layer.hud.refresh();assert.ok(/hook errors 2/.test(line.textContent));assert.equal(line.style.color,"#c0504d");
 const r=JSON.parse(layer.report());assert.equal(r.frames,2);assert.equal(r.hookErrors,2);assert.equal(r.sims,14);assert.ok(r.objects>60);assert.deepEqual(r.center,[0,-92]);assert.ok(typeof r.time==="string");});
test("install is inert without the game flag, wires hooks with it, stamps districts and adds the panel and input only when there is a page",()=>{
 const off={location:{search:"?world=on"},CityAPI:fakeApi()};assert.equal(L.install(off),null);assert.equal(off.CityAPI.ticks.length,0);
 const on={location:{search:"?world=on&game=on&lotsplot=10,-95"},CityAPI:fakeApi(),LotsSim:Sim};const layer=L.install(on);
 assert.ok(layer&&on.LotsCity===layer);assert.equal(on.CityAPI.ticks.length,1);assert.equal(on.CityAPI.frames.length,1);assert.equal(layer.hud,null);assert.deepEqual(layer.center,[10,-95]);
 const doc=fakeDoc(),logs=[],on2={location:{search:"?game=on"},CityAPI:fakeApi(),LotsSim:Sim,document:doc,console:{info:m=>logs.push(m)},WorldLayout:require("../../docs/world/layout.js"),NODES:[{id:"n1",d:"warlab",type:"module"}]};
 const l2=L.install(on2);assert.ok(l2&&l2.hud&&l2.stamped()>0);assert.equal(doc.stage.children.length,1);assert.ok(doc.canvas.listeners.pointerdown&&doc.listeners.keydown,"input bound");
 assert.ok(logs.length===1&&/lots layer installed/.test(logs[0])&&/panel on/.test(logs[0]),logs.join("|"));});
test("the panel lists every sim, selects one, shows six need bars, recent events, and keeps itself in sync with the game",()=>{
 const {doc,layer}=hud(),S=Sim.state();
 S.sims.forEach(s=>button(doc,new RegExp("^"+Sim.nm(s)+" \u00b7")));
 button(doc,new RegExp("^"+Sim.nm(S.sims[5])+" \u00b7")).click();assert.equal(layer.selected(),"S5");
 assert.equal(all(doc.stage).filter(e=>/^\d+%$/.test(e.style.width||"")).length,6,"six need bars");
 Sim.advance(30);layer.hud.refresh();assert.ok(all(doc.stage).some(e=>e.textContent===Sim.fmtT(S.min)),"clock in sync");
 assert.ok(all(doc.stage).some(e=>/^Mood: /.test(e.textContent)));assert.ok(all(doc.stage).some(e=>/simulation/.test(e.textContent)));
 assert.ok(all(doc.stage).some(e=>/A new neighbourhood begins/.test(e.textContent)),"recent events listed");
 Sim.state().log.unshift({m:Sim.state().min,t:"TEST EVENT",toast:false});layer.hud.refresh();assert.ok(all(doc.stage).some(e=>/TEST EVENT/.test(e.textContent)),"new events appear");});
test("panel actions: Watch TV queues the action, speed and pause buttons work, free will toggles, Follow flies to the sim",()=>{
 const {api,doc,layer}=hud(),s=Sim.state().sims[0];s.needs.fun=10;
 button(doc,/^Watch TV$/).click();assert.ok(s.act&&s.act.id==="tv","tv not started");
 button(doc,/^12x$/).click();assert.equal(layer.getSpeed(),12);button(doc,/^Pause$/).click();assert.equal(layer.getSpeed(),0);
 button(doc,/^Free will: on$/).click();assert.equal(s.free,false);assert.ok(all(doc.stage).some(e=>e.textContent==="Free will: off"));
 button(doc,/^Follow: off$/).click();assert.equal(layer.getFollow(),true);assert.ok(api.flights.length>=1,"flew to the sim");assert.ok(all(doc.stage).some(e=>e.textContent==="Follow: on"));
 const bed=Sim.state().objs.find(o=>o.type==="bed"&&o.h===s.h);bed.user="S9";button(doc,/^Sleep$/).click();
 assert.ok(all(doc.stage).some(e=>/^Can't sleep: In use/.test(e.textContent)),"a blocked action explains why");});
test("panel social buttons start a conversation with the chosen sim",()=>{
 const {doc}=hud(),s=Sim.state().sims[0];button(doc,/^Chat$/).click();assert.ok(s.act&&s.act.id==="social"&&s.act.target==="S1");
 button(doc,/^Tell a joke$/).click();assert.equal(s.act.soc,"joke");});
test("panel buy buttons place furniture in the home, charge the household, and say when they cannot",()=>{
 const {doc}=hud(),S=Sim.state(),s=S.sims[0],f0=S.houses[s.h].funds,n0=S.objs.length;
 button(doc,/^Plant \(\$30\)$/).click();assert.equal(S.objs.length,n0+1);assert.equal(S.houses[s.h].funds,f0-30);
 S.houses[s.h].funds=5;button(doc,/^Computer \(\$180\)$/).click();assert.equal(S.objs.length,n0+1);
 assert.ok(all(doc.stage).some(e=>/^Not enough cash/.test(e.textContent)));});
test("panel fly buttons ask the city to fly to the sim and to the quarter, and the panel collapses",()=>{
 const {api,doc,layer}=hud();button(doc,/^Fly to sim$/).click();button(doc,/^Fly to quarter$/).click();
 assert.equal(api.flights.length,2);api.flights.forEach(f=>assert.ok(isFinite(f.x)&&isFinite(f.z)&&isFinite(f.d3)&&typeof f.id==="string"));
 const head=button(doc,/^Lots life sim/);head.click();assert.ok(/\u25b8/.test(head.textContent));head.click();assert.ok(/\u25be/.test(head.textContent));});
test("agent, role and walk expose the walking figures for other layers",()=>{
 const layer=L.create({api:fakeApi()}),S=Sim.state(),id=S.sims[3].id;
 const a=layer.agent(id);assert.equal(a.id,id);assert.ok(isFinite(a.x)&&isFinite(a.z));const r=layer.role(id);assert.ok(r.career&&r.title);
 const w=layer.walk();assert.equal(w.length,S.sims.length);w.forEach(p=>assert.equal(typeof p.moving,"boolean"));});
test("a full simulated day with the world drawn every few minutes never throws and never produces a bad number",()=>{
 const layer=L.create({api:fakeApi()});for(let i=0;i<48;i++){Sim.advance(30);const c=fakeCtx();layer.draw(c);c.calls.forEach(k=>{assert.ok(isFinite(k.cx)&&isFinite(k.cz)&&isFinite(k.y)&&k.y>=0);});}});
test("the layer uses no network, eval, storage or innerHTML",()=>{
 const src=fs.readFileSync(path.join(__dirname,"../../docs/world/lots/layer.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","child_process","innerHTML","outerHTML","insertAdjacentHTML","document.write"].forEach(w=>assert.ok(!src.includes(w),w));});
