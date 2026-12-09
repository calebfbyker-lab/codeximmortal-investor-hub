"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const Sim=require("../../docs/world/lots/sim.js");
const L=require("../../docs/world/lots/layer.js");
function fakeCtx(){var c={tm:0,D:[],DL:[],reduced:false,flyLog:[],calls:[],
 box:function(D,cx,y,cz,w,h,d,col,m){c.calls.push({k:"box",cx:cx,y:y,cz:cz,w:w,h:h,d:d,col:col,m:m});D.push([cx,y,cz,w,h,d]);},
 prism:function(D,cx,cz,r,y,h,n,col,m){c.calls.push({k:"prism",cx:cx,y:y,cz:cz,r:r,h:h,n:n,col:col,m:m});D.push([cx,y,cz,r,h,n]);},
 fly:function(o){c.flyLog.push(o);}};return c;}
function fakeApi(){var a={labels:{},ticks:[],frames:[],flights:[],onTick:function(n,f){a.ticks.push([n,f]);return true;},onFrame:function(n,f){a.frames.push([n,f]);return true;},
 addLabel:function(id,text,x,y,z){a.labels[id]={text:text,x:x,y:y,z:z};return true;},removeLabel:function(id){delete a.labels[id];},flyTo:function(o){a.flights.push(o);}};return a;}
function El(tag){this.tag=tag;this.style={};this.children=[];this.listeners={};this.textContent="";this.parentNode=null;this.value="";this.type="";}
El.prototype.appendChild=function(c){c.parentNode=this;this.children.push(c);return c;};
El.prototype.removeChild=function(c){var i=this.children.indexOf(c);if(i>=0)this.children.splice(i,1);c.parentNode=null;return c;};
El.prototype.addEventListener=function(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f);};
El.prototype.click=function(){(this.listeners.click||[]).forEach(function(f){f({});});};
function fakeDoc(){var stage=new El("div");return {stage:stage,createElement:function(t){return new El(t);},getElementById:function(id){return id==="stage"?stage:null;}};}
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
 assert.equal(boxes.filter(b=>b.h===.14).length,Sim.ZONES.length,"one slab per zone");
 assert.ok(boxes.length+prisms.length>=S.objs.length+7+14+Sim.ZONES.length,"every object drawn");
 assert.ok(prisms.length>=25,"trees, plants and the fountain are prisms");
 c.calls.forEach(k=>Object.keys(k).forEach(f=>{if(typeof k[f]==="number")assert.ok(isFinite(k[f]),f);}));
 c.calls.forEach(k=>assert.ok(k.y>=0,"below ground"));
 const mid=layer.toWorld(24,21);
 c.calls.forEach(k=>{assert.ok(Math.abs(k.cx-mid[0])<=Sim.W/2*sc+3,"x outside quarter "+k.cx);assert.ok(Math.abs(k.cz-mid[1])<=Sim.H/2*sc+3,"z outside quarter "+k.cz);});});
test("the world draws without a prism helper and a new purchase shows up in the next frame",()=>{
 const layer=L.create({api:fakeApi()}),c1=fakeCtx();layer.drawWorld(c1);
 const c0={D:[],calls:0,box:function(){c0.calls++;}};layer.drawWorld(c0);assert.ok(c0.calls>c1.calls.filter(k=>k.k==="box").length-1);
 const s=Sim.state().sims[0],P=Sim.HPOS[s.h];let ok=false;for(let y=P[1];y<P[1]+6&&!ok;y++)for(let x=P[0];x<P[0]+7&&!ok;x++)if(Sim.canPlace(s.id,"bookshelf",x,y)){ok=Sim.place(s.id,"bookshelf",x,y);}
 assert.ok(ok);const c2=fakeCtx();layer.drawWorld(c2);assert.equal(c2.calls.length,c1.calls.length+1);});
test("figures: body and head per sim, a crown marker on the ruling house, a selection ring, and one label each saying simulation",()=>{
 const api=fakeApi(),layer=L.create({api:api}),c=fakeCtx();layer.draw(c);const S=Sim.state();
 const figs=c.calls.filter(k=>k.k==="box"&&k.m&&k.m[0]===1&&k.m[1]>=11&&k.m[1]<14*37+13);
 assert.equal(figs.length,S.sims.length*2,"body and head per sim");
 assert.equal(c.calls.filter(k=>k.k==="box"&&k.m&&k.m[0]===2&&Math.abs(k.w-layer.scale*1.5)<1e-9).length,1,"selection ring");
 assert.equal(Object.keys(api.labels).filter(k=>k!=="lots-crown").length,S.sims.length);
 Object.keys(api.labels).forEach(k=>assert.ok(/simulation$/.test(api.labels[k].text),api.labels[k].text));
 Sim.advance(60*24*8);assert.ok(S.crown.house!==null);
 const c2=fakeCtx();layer.draw(c2);assert.equal(c2.calls.filter(k=>k.k==="box"&&k.m&&k.m[0]===2&&Math.abs(k.w-.26)<1e-9).length,S.sims.filter(s=>s.h===S.crown.house).length);
 assert.ok(api.labels["lots-crown"]);});
test("labels follow the figures within three frames",()=>{
 const api=fakeApi(),layer=L.create({api:api}),c=fakeCtx();layer.draw(c);const s=Sim.state().sims[0];
 s.px+=5;layer.draw(c);layer.draw(c);layer.draw(c);const w=layer.toWorld(s.px,s.py);
 assert.ok(Math.abs(api.labels["lots-S0"].x-w[0])<1e-9,"label did not follow");});
test("the crown flies the camera once, with the same target fields the game houses use",()=>{
 const layer=L.create({api:fakeApi()});const c0=fakeCtx();layer.draw(c0);assert.equal(c0.flyLog.length,0);
 Sim.advance(60*24*8);const c1=fakeCtx();layer.draw(c1);assert.equal(c1.flyLog.length,1);const f=c1.flyLog[0];
 assert.ok(typeof f.id==="string"&&isFinite(f.x)&&isFinite(f.z)&&isFinite(f.d3)&&isFinite(f.top)&&typeof f.name==="string",JSON.stringify(f));
 const c2=fakeCtx();layer.draw(c2);assert.equal(c2.flyLog.length,0);});
test("install is inert without the game flag, wires hooks with it, stamps districts and adds the panel only when there is a stage",()=>{
 const off={location:{search:"?world=on"},CityAPI:fakeApi()};assert.equal(L.install(off),null);assert.equal(off.CityAPI.ticks.length,0);
 const on={location:{search:"?world=on&game=on&lotsplot=10,-95"},CityAPI:fakeApi(),LotsSim:Sim};const layer=L.install(on);
 assert.ok(layer&&on.LotsCity===layer);assert.equal(on.CityAPI.ticks.length,1);assert.equal(on.CityAPI.frames.length,1);assert.equal(layer.hud,null);assert.deepEqual(layer.center,[10,-95]);
 const doc=fakeDoc(),on2={location:{search:"?game=on"},CityAPI:fakeApi(),LotsSim:Sim,document:doc,WorldLayout:require("../../docs/world/layout.js"),NODES:[{id:"n1",d:"warlab",type:"module"}]};
 const l2=L.install(on2);assert.ok(l2&&l2.hud&&l2.stamped()>0);assert.equal(doc.stage.children.length,1);});
test("the panel lists every sim, selects one, shows six need bars, and keeps itself in sync with the game",()=>{
 const {doc,layer}=hud(),S=Sim.state();
 S.sims.forEach(s=>button(doc,new RegExp("^"+Sim.nm(s)+" \u00b7")));
 button(doc,new RegExp("^"+Sim.nm(S.sims[5])+" \u00b7")).click();assert.equal(layer.selected(),"S5");
 assert.equal(all(doc.stage).filter(e=>/^\d+%$/.test(e.style.width||"")).length,6,"six need bars");
 Sim.advance(30);layer.hud.refresh();assert.ok(all(doc.stage).some(e=>e.textContent===Sim.fmtT(S.min)),"clock in sync");
 assert.ok(all(doc.stage).some(e=>/^Mood: /.test(e.textContent)));assert.ok(all(doc.stage).some(e=>/simulation/.test(e.textContent)));});
test("panel actions: Watch TV queues the action, speed and pause buttons work, free will toggles",()=>{
 const {doc,layer}=hud(),s=Sim.state().sims[0];s.needs.fun=10;
 button(doc,/^Watch TV$/).click();assert.ok(s.act&&s.act.id==="tv","tv not started");
 button(doc,/^12x$/).click();assert.equal(layer.getSpeed(),12);button(doc,/^Pause$/).click();assert.equal(layer.getSpeed(),0);
 button(doc,/^Free will: on$/).click();assert.equal(s.free,false);assert.ok(all(doc.stage).some(e=>e.textContent==="Free will: off"));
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
test("the layer uses no network, eval, storage or innerHTML",()=>{
 const src=fs.readFileSync(path.join(__dirname,"../../docs/world/lots/layer.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","child_process","innerHTML","outerHTML","insertAdjacentHTML","document.write"].forEach(w=>assert.ok(!src.includes(w),w));});
