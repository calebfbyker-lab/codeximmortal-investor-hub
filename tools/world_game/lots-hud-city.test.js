"use strict";
/* tools/world_game/lots-hud-city.test.js: the City tile in the Lots HUD (docs/world/lots/ui/hud.js). Uses the real sim.js, nav.js, layer.js, errands.js and hud.js, with a stand-in kernel and actions module. */
const test=require("node:test"),assert=require("node:assert");
const Sim=require("../../docs/world/lots/sim.js"),Nav=require("../../docs/world/lots/nav.js"),Layer=require("../../docs/world/lots/layer.js"),Errands=require("../../docs/world/lots/errands.js"),Hud=require("../../docs/world/lots/ui/hud.js");
function El(tag){this.tag=tag;this.style={};this.children=[];this.listeners={};this.attrs={};this.textContent="";this.parentNode=null;this.className="";}
El.prototype.appendChild=function(c){c.parentNode=this;this.children.push(c);return c;};
El.prototype.removeChild=function(c){const i=this.children.indexOf(c);if(i>=0)this.children.splice(i,1);c.parentNode=null;return c;};
El.prototype.addEventListener=function(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f);};
El.prototype.setAttribute=function(k,v){this.attrs[k]=String(v);};El.prototype.getAttribute=function(k){return k in this.attrs?this.attrs[k]:null;};El.prototype.removeAttribute=function(k){delete this.attrs[k];};
El.prototype.getBoundingClientRect=function(){return {left:0,top:0};};
function fire(el,type,ev){(el.listeners[type]||[]).forEach(f=>f(ev||{target:el}));}
function press(el){fire(el,"pointerenter");fire(el,"pointerdown");fire(el,"click");}
function mkDoc(){const stage=new El("div"),canvas=new El("canvas"),doc={stage,canvas,listeners:{},createElement:t=>new El(t),createElementNS:(ns,t)=>new El(t),
 getElementById:id=>id==="stage"?stage:id==="city"?canvas:null,addEventListener:(t,f)=>{(doc.listeners[t]=doc.listeners[t]||[]).push(f);}};stage.clientWidth=1280;stage.clientHeight=720;return doc;}
function all(e,o){o=o||[];o.push(e);e.children.forEach(c=>all(c,o));return o;}
function byId(ctl,id){const n=all(ctl.root).find(e=>e.attrs["data-id"]===id);assert.ok(n,"no node "+id);return n;}
function text(e){return e.textContent+e.children.map(text).join("");}
function boot(o){o=o||{};
 const doc=mkDoc(),layer=Layer.create({api:null}),old=Layer.createHud(layer,doc,doc.stage);layer.hud=old;let t=1000;
 const root={LotsCity:layer,document:doc,CityAPI:null,setInterval:null},store={cool:{},used:{},count:{},log:[]},calls=[],ks={season:2,tick:5,houses:Sim.CAST.map((c,i)=>({id:"H"+i})),agents:[]};
 ks.houses.forEach(h=>{for(let k=0;k<2;k++)ks.agents.push({id:h.id+"-"+k,name:h.id+"-"+k,kind:"sim",alive:true,house:h.id});});
 root.__game={state:()=>ks,render(){}};
 root.WorldGameActions={store:()=>store,plan:()=>({campaign:.3,rival:0,truce:0,fight:0,buildLab:0,buildMesh:0,sell:0,buy:0,barter:0,propose:.3}),resolve:(k,a,id)=>{calls.push(a.id+":"+id);return {ok:true,text:a.id+" did "+id};}};
 let err=null;
 if(o.errands){const g=layer.toWorld(24,43),V=[{x:g[0],z:g[1],a:[]}];let last=0;for(let i=1;i<=16;i++){const id=Nav.addVertex(V,g[0],g[1]+i*4);Nav.link(V,last,id);last=id;}
  const ven=(id,name)=>({id,name,vertex:last,x:V[last].x,z:V[last].z,fx:{social:.5},open:[0,24],dur:30});
  layer.city={ok:true,gate:{tile:[24,40],vertex:0,x:g[0],z:g[1]},venues:[ven("council","Council hall"),ven("market","Marketplace")]};
  err=Errands.create({Sim,Nav,layer,getV:()=>V});root.LotsErrandsInstance=err;root.LotsErrands=Errands;}
 const ctl=Hud.mount(root,{now:()=>t,reducedMotion:false});return {doc,layer,ctl,root,calls,store,err};}
test("with agents on, the City tile takes the place of the fifth suggestion so the context bar still fits 400 px",()=>{
 const b=boot(),tiles=b.ctl.nodes.tiles.children;assert.equal(tiles.length,6,"four suggestions, More and City");assert.ok(all(b.ctl.root).some(e=>e.attrs["data-id"]==="act:city"));
 const w=t=>Number(/width:(\d+)px/.exec(t.style.cssText)[1]),sum=tiles.reduce((a,t)=>a+w(t),0)+8*(tiles.length-1);assert.ok(sum+8+36<=400-16-2,"context bar content is "+(sum+44)+" px");b.ctl.stop();});
test("with errands off, a city action runs at once",()=>{
 const b=boot();press(byId(b.ctl,"act:city"));assert.equal(b.ctl.menu().title,"City actions");press(byId(b.ctl,"slice:city:campaign"));
 assert.deepEqual(b.calls,["H0-0:campaign"]);assert.equal(b.store.log[0].manual,true);b.ctl.stop();});
test("with errands on, the sim walks to the place and the action runs when it arrives",()=>{
 const b=boot({errands:true}),s=Sim.simBy("S0");Sim.advance(210);press(byId(b.ctl,"act:city"));press(byId(b.ctl,"slice:city:campaign"));
 assert.deepEqual(b.calls,[],"nothing runs at the click");assert.ok(s.errand&&s.chat.errand);assert.ok(all(b.ctl.nodes.toasts).some(e=>/heading to the Council hall/.test(e.textContent)));
 b.ctl.refresh();assert.ok(/On a city errand/.test(text(b.ctl.nodes.cardAct)),text(b.ctl.nodes.cardAct));
 press(byId(b.ctl,"act:city"));assert.equal(b.ctl.menu().items[0].reason,"Away on an errand");b.ctl.closeMenu();
 for(let i=0;i<600&&s.errand;i++){Sim.advance(2);b.err.tick();}
 assert.ok(!s.errand,"the sim is back");assert.deepEqual(b.calls,["H0-0:campaign"]);assert.equal(b.store.log[0].manual,true);b.ctl.stop();});
test("a place that does not exist is refused with its reason and nothing runs",()=>{
 const b=boot({errands:true}),s=Sim.simBy("S0");Sim.advance(210);b.root.LotsCity.city.venues=b.root.LotsCity.city.venues.filter(v=>v.id!=="council");
 press(byId(b.ctl,"act:city"));press(byId(b.ctl,"slice:city:campaign"));assert.ok(!s.errand);assert.deepEqual(b.calls,[]);
 assert.ok(all(b.ctl.nodes.toasts).some(e=>e.textContent==="No such place"));b.ctl.stop();});
