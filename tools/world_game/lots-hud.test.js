"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const Sim=require("../../docs/world/lots/sim.js"),Layer=require("../../docs/world/lots/layer.js"),U=require("../../docs/world/lots/ui/ui-core.js"),IC=require("../../docs/world/lots/ui/icons.js"),Hud=require("../../docs/world/lots/ui/hud.js");
function El(tag){this.tag=tag;this.style={};this.children=[];this.listeners={};this.attrs={};this.textContent="";this.parentNode=null;this.className="";}
El.prototype.appendChild=function(c){c.parentNode=this;this.children.push(c);return c;};
El.prototype.removeChild=function(c){const i=this.children.indexOf(c);if(i>=0)this.children.splice(i,1);c.parentNode=null;return c;};
El.prototype.addEventListener=function(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f);};
El.prototype.setAttribute=function(k,v){this.attrs[k]=String(v);};El.prototype.getAttribute=function(k){return k in this.attrs?this.attrs[k]:null;};El.prototype.removeAttribute=function(k){delete this.attrs[k];};
El.prototype.getBoundingClientRect=function(){return {left:0,top:0};};
function fire(el,type,ev){(el.listeners[type]||[]).forEach(f=>f(ev||{target:el}));}
function press(el){fire(el,"pointerenter");fire(el,"pointerdown");fire(el,"click");}
function mkDoc(w,h){const stage=new El("div"),canvas=new El("canvas"),doc={stage,canvas,listeners:{},createElement:t=>new El(t),createElementNS:(ns,t)=>new El(t),
 getElementById:id=>id==="stage"?stage:id==="city"?canvas:null,addEventListener:(t,f)=>{(doc.listeners[t]=doc.listeners[t]||[]).push(f);}};stage.clientWidth=w||1280;stage.clientHeight=h||720;return doc;}
function all(e,o){o=o||[];o.push(e);e.children.forEach(c=>all(c,o));return o;}
function byId(ctl,id){const n=all(ctl.root).find(e=>e.attrs["data-id"]===id);assert.ok(n,"no node "+id);return n;}
function maybe(ctl,id){return all(ctl.root).find(e=>e.attrs["data-id"]===id)||null;}
function text(e){return e.textContent+e.children.map(text).join("");}
function key(doc,k,extra){const ev=Object.assign({key:k,target:{tagName:"BODY"},stopped:false,prevented:false,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;}},extra||{});for(const f of (doc.listeners.keydown||[])){f(ev);if(ev.stopped)break;}return ev;}
function boot(o){o=o||{};const doc=mkDoc(o.width,o.height),layer=Layer.create({api:null}),old=Layer.createHud(layer,doc,doc.stage);layer.hud=old;let t=1000;const clk={now:()=>t,advance:ms=>{t+=ms;}};
 const calls=[],orig=Sim.queueAct;Sim.queueAct=function(id,spec,n){calls.push({id,spec});return orig.apply(Sim,arguments);};
 const root={LotsCity:layer,document:doc,CityAPI:null,setInterval:null};const ctl=Hud.mount(root,Object.assign({now:clk.now,reducedMotion:false},o.mount||{}));return {doc,layer,old,ctl,clk,calls,root,restore:()=>{Sim.queueAct=orig;}};}
function worldProj(layer){return (x,y,z)=>[x*20+640,z*20+360];}
function clickAt(b,layer,wx,wz){const px=wx*20+640,py=wz*20+360;fire(b.doc.canvas,"pointerdown",{clientX:px,clientY:py});fire(b.doc.canvas,"pointerup",{clientX:px,clientY:py});b.ctl.frame({proj:worldProj(layer)});}
function away(){Sim.state().sims.forEach((s,i)=>{if(i>0){s.px=30.5+i;s.py=36.5;}});}
test("mount adds the HUD over the stage, hides the old panel and takes over layer.hud",()=>{
 const b=boot();assert.ok(b.ctl);assert.ok(b.doc.stage.children.includes(b.ctl.root));assert.equal(b.old.panel.style.display,"none");assert.notEqual(b.layer.hud,b.old);assert.equal(typeof b.layer.hud.refresh,"function");
 assert.equal(Hud.mount({},{}),null);assert.equal(Hud.mount({LotsCity:b.layer,document:{getElementById:()=>null}},{}),null);b.ctl.stop();assert.equal(b.layer.hud,b.old);assert.ok(!b.doc.stage.children.includes(b.ctl.root));b.restore();});
test("every element sits exactly where the layout solver puts it, and the five persistent elements are always shown",()=>{
 const b=boot(),L=U.layout(1280,720,{selected:"S0",toasts:0,panel:null});
 ["clock","badge","score","rail","camera","simcard","ctxbar"].forEach(id=>{const n=b.ctl.nodes[id],r=L.rects[id];assert.notEqual(n.style.display,"none",id);if(id==="camera"){assert.equal(parseInt(n.style.left)+parseInt(n.style.width),Math.round(r.x+r.w),"camera right edge");assert.ok(parseInt(n.style.width)<=Math.round(r.w));}else{assert.equal(n.style.left,Math.round(r.x)+"px",id+" left");assert.equal(n.style.width,Math.round(r.w)+"px");}assert.equal(n.style.top,Math.round(r.y)+"px",id+" top");assert.equal(n.style.height,Math.round(r.h)+"px");});
 assert.equal(b.ctl.nodes.build.style.display,"none");assert.equal(b.ctl.nodes.toasts.style.display,"none");assert.equal(text(b.ctl.nodes.badge),"SIMULATION");b.restore();});
test("the clock shows game time and the speed buttons drive the layer",()=>{
 const b=boot();assert.equal(b.ctl.nodes.clockText.textContent,Sim.fmtT(Sim.state().min));
 press(byId(b.ctl,"speed:12"));assert.equal(b.layer.getSpeed(),12);assert.equal(byId(b.ctl,"speed:12").getAttribute("aria-pressed"),"true");assert.equal(byId(b.ctl,"speed:4").getAttribute("aria-pressed"),"false");
 press(byId(b.ctl,"speed:0"));assert.equal(b.layer.getSpeed(),0);b.restore();});
test("the portrait rail has 14 sims, selecting one updates the card with six need bars",()=>{
 const b=boot(),S=Sim.state();assert.equal(all(b.ctl.root).filter(e=>/^sim:/.test(e.attrs["data-id"]||"")).length,14);
 press(byId(b.ctl,"sim:S5"));assert.equal(b.layer.selected(),"S5");assert.equal(b.ctl.selected(),"S5");assert.equal(b.ctl.nodes.cardName.textContent,Sim.nm(S.sims[5]));
 const rows=all(b.ctl.nodes.needs).filter(e=>/^need:/.test(e.attrs["data-id"]||""));assert.equal(rows.length,6);
 S.sims[5].needs.hunger=12;b.ctl.refresh();const hb=all(rows[0]).find(e=>/%$/.test(e.style.width||""));assert.equal(hb.style.width,"12%");assert.equal(hb.style.background,"var(--c-bad)");
 assert.ok(text(byId(b.ctl,"need:hunger")).includes("12"));b.restore();});
test("clicking an object in the city opens a radial menu of that object's actions, and a slice queues the action",()=>{
 const b=boot(),S=Sim.state(),fr=S.objs.find(o=>o.type==="fridge"&&o.h===0),w=b.layer.toWorld(fr.x+.5,fr.y+.5);
 clickAt(b,b.layer,w[0],w[1]);const m=b.ctl.menu();assert.ok(m,"menu opened");assert.equal(m.title,"Fridge");assert.equal(m.lay.mode,"radial");
 const s=byId(b.ctl,"slice:eat");assert.equal(s.getAttribute("aria-label"),"Cook a meal");press(s);
 assert.deepEqual(b.calls.pop(),{id:"S0",spec:{id:"eat",obj:fr.id}});assert.equal(b.ctl.menu(),null,"menu closes after a choice");b.restore();});
test("a slice that cannot run is dimmed, shows the reason in the centre and as a toast, and does nothing",()=>{
 const b=boot(),S=Sim.state(),co=S.objs.find(o=>o.type==="couch"&&o.h===0);co.user="S9";away();const w=b.layer.toWorld(co.x+.5,co.y+.5);clickAt(b,b.layer,w[0],w[1]);
 const relax=byId(b.ctl,"slice:relax");assert.equal(relax.getAttribute("data-fb"),"disabled");const n0=b.calls.length;press(relax);
 assert.equal(b.calls.length,n0);assert.ok(b.ctl.menu(),"menu stays open");assert.ok(/In use/.test(b.ctl.menu().center.textContent),b.ctl.menu().center.textContent);assert.ok(all(b.ctl.nodes.toasts).some(e=>e.textContent==="In use"));b.restore();});
test("clicking another sim opens a social menu for the selected sim, keeps the selection, and queues the chosen action",()=>{
 const b=boot();b.layer.select("S1");b.layer.hud.select("S1");assert.equal(b.layer.selected(),"S0","selection restored");const m=b.ctl.menu();assert.ok(m);
 assert.deepEqual(m.shown.map(i=>i.id),["chat","joke","compliment","hug","flirt"]);press(byId(b.ctl,"slice:chat"));
 assert.deepEqual(b.calls.pop(),{id:"S0",spec:{id:"social",soc:"chat",target:"S1"}});
 b.layer.select("S1");Sim.state().sims[1].act={id:"sleep"};b.layer.hud.select("S1");assert.ok(byId(b.ctl,"slice:chat").getAttribute("data-fb")==="disabled");press(byId(b.ctl,"slice:hug"));assert.ok(/is busy/.test(b.ctl.menu().center.textContent));b.restore();});
test("clicking your own sim opens a self menu with work, nap and the free will switch",()=>{
 const b=boot();b.layer.hud.select("S0");const m=b.ctl.menu();assert.ok(m);assert.ok(m.shown.some(i=>i.id==="freewill")&&m.shown.some(i=>i.id==="nap"));
 const s=Sim.state().sims[0];press(byId(b.ctl,"slice:freewill"));assert.equal(s.free,false);b.restore();});
test("more than eight options show seven plus a More slice that opens the rest, and a tiny screen falls back to a grid",()=>{
 const b=boot(),items=[...Array(12)].map((_,i)=>({id:"i"+i,label:"Item "+i,icon:"more",reason:null,run:()=>({ok:true})}));
 b.ctl.openMenu("Many",items,640,360);let m=b.ctl.menu();assert.equal(m.shown.length,8);assert.equal(m.shown[7].id,"more");press(byId(b.ctl,"slice:more"));m=b.ctl.menu();assert.equal(m.items.length,5,"the remaining five");
 const t=boot({width:200,height:200});t.ctl.openMenu("Tiny",items.slice(0,5),100,100);assert.equal(t.ctl.menu().lay.mode,"grid");assert.equal(all(t.ctl.root).filter(e=>/^slice:/.test(e.attrs["data-id"]||"")).length,5);b.restore();t.restore();});
test("keys: Escape closes a menu, digits pick a slice without changing the game speed, outside a menu digits are left alone",()=>{
 const b=boot(),S=Sim.state(),fr=S.objs.find(o=>o.type==="fridge"&&o.h===0),w=b.layer.toWorld(fr.x+.5,fr.y+.5);
 away();clickAt(b,b.layer,w[0],w[1]);let ev=key(b.doc,"Escape");assert.equal(b.ctl.menu(),null);assert.ok(ev.stopped);
 const co=S.objs.find(o=>o.type==="couch"&&o.h===0),w2=b.layer.toWorld(co.x+.5,co.y+.5);clickAt(b,b.layer,w2[0],w2[1]);ev=key(b.doc,"2");assert.ok(ev.stopped,"the layer never sees the key");
 assert.deepEqual(b.calls.pop(),{id:"S0",spec:{id:"nap",obj:co.id}});assert.equal(b.ctl.menu(),null);ev=key(b.doc,"3");assert.equal(ev.stopped,false,"no menu, the speed hotkey passes through");b.restore();});
test("clicking empty ground closes a menu, and clicking directly on a sim leaves it to the sim handler",()=>{
 const b=boot(),S=Sim.state();b.ctl.openMenu("x",[{id:"a",label:"A",icon:"more",reason:null,run:()=>({ok:true})}],300,300);clickAt(b,b.layer,-50,-50);assert.equal(b.ctl.menu(),null);
 const s=S.sims[2],w=b.layer.toWorld(s.px,s.py);clickAt(b,b.layer,w[0],w[1]);assert.equal(b.ctl.menu(),null,"HUD does not open an object menu on a sim");b.restore();});
test("the Build drawer opens with B, lists 11 items in a 4-column grid, buys into the home, and explains when it cannot",()=>{
 const b=boot(),S=Sim.state(),s=S.sims[0];key(b.doc,"b");assert.equal(b.ctl.panel(),"build");assert.notEqual(b.ctl.nodes.build.style.display,"none");
 const tiles=all(b.ctl.nodes.build).filter(e=>/^buy:/.test(e.attrs["data-id"]||""));assert.equal(tiles.length,11);assert.equal(new Set(tiles.map(t=>t.style.cssText.match(/left:(\d+)px/)[1])).size,4,"four columns");
 const f0=S.houses[s.h].funds,n0=S.objs.length;press(byId(b.ctl,"buy:plant"));assert.equal(S.objs.length,n0+1);assert.equal(S.houses[s.h].funds,f0-30);assert.ok(all(b.ctl.nodes.toasts).some(e=>/Bought a Plant for 30/.test(e.textContent)));
 S.houses[s.h].funds=5;b.ctl.refresh();assert.equal(byId(b.ctl,"buy:computer").getAttribute("data-fb"),"disabled");press(byId(b.ctl,"buy:computer"));assert.equal(S.objs.length,n0+1);
 assert.equal(byId(b.ctl,"buy:computer").getAttribute("data-fb"),"rejected");key(b.doc,"Escape");assert.equal(b.ctl.panel(),null);assert.equal(b.ctl.nodes.build.style.display,"none");b.restore();});
test("toasts show new important events, stay six seconds, and the toast area appears and disappears with them",()=>{
 const b=boot(),S=Sim.state();assert.equal(b.ctl.nodes.toasts.style.display,"none");S.log.unshift({m:S.min,t:"House 3 took the crown",toast:true});S.log.unshift({m:S.min,t:"quiet event",toast:false});
 b.ctl.refresh();assert.notEqual(b.ctl.nodes.toasts.style.display,"none");assert.ok(all(b.ctl.nodes.toasts).some(e=>e.textContent==="House 3 took the crown"));assert.ok(!all(b.ctl.nodes.toasts).some(e=>e.textContent==="quiet event"));
 b.clk.advance(5999);b.ctl.tick();assert.ok(all(b.ctl.nodes.toasts).some(e=>e.textContent==="House 3 took the crown"));b.clk.advance(2);b.ctl.tick();assert.ok(!all(b.ctl.nodes.toasts).some(e=>e.textContent==="House 3 took the crown"));assert.equal(b.ctl.nodes.toasts.style.display,"none");b.restore();});
test("every control shows feedback state: hover, success after a click, and back to rest after the hold",()=>{
 const b=boot(),btn=byId(b.ctl,"speed:4");fire(btn,"pointerenter");assert.equal(btn.getAttribute("data-fb"),"hover");fire(btn,"pointerdown");assert.equal(btn.getAttribute("data-fb"),"pressed");fire(btn,"click");assert.equal(btn.getAttribute("data-fb"),"success");
 b.clk.advance(650);b.ctl.tick();assert.equal(btn.getAttribute("data-fb"),"hover");fire(btn,"pointerleave");assert.equal(btn.getAttribute("data-fb"),"idle");
 const r=boot({mount:{reducedMotion:true}});assert.ok(r.ctl);b.restore();r.restore();});
test("the suggested actions follow the sim's needs and run on click",()=>{
 const b=boot(),s=Sim.state().sims[0];s.needs.hunger=4;b.ctl.refresh();const tiles=all(b.ctl.nodes.tiles).filter(e=>/^act:/.test(e.attrs["data-id"]||""));assert.equal(tiles[0].attrs["data-id"],"act:eat");assert.ok(tiles.length<=6,"five plus More");
 press(byId(b.ctl,"act:eat"));const c=b.calls.pop();assert.equal(c.spec.id,"eat");assert.equal(c.id,"S0");press(byId(b.ctl,"ctx:freewill"));assert.equal(s.free,false);b.restore();});
test("on a narrow screen the card becomes a compact chip and nothing leaves the screen",()=>{
 const b=boot({width:800,height:600}),r=U.layout(800,600,{selected:"S0"}).rects;assert.equal(b.ctl.nodes.needs.style.display,"none");assert.equal(b.ctl.nodes.simcard.style.width,Math.round(r.simcard.w)+"px");assert.equal(r.simcard.w,220);b.restore();});
test("fullscreen: the stage fills the window while the HUD is mounted, F toggles, Escape leaves when nothing else is open, and fullscreen:false leaves the page alone",()=>{
 const b=boot();assert.ok(b.ctl.isFull());assert.ok(/position:fixed/.test(b.doc.stage.style.cssText)&&/100vw/.test(b.doc.stage.style.cssText)&&/100vh/.test(b.doc.stage.style.cssText));
 b.ctl.openMenu("x",[{id:"a",label:"A",icon:"more",reason:null,run:()=>({ok:true})}],300,300);key(b.doc,"Escape");assert.equal(b.ctl.menu(),null);assert.ok(b.ctl.isFull(),"first Escape only closed the menu");
 key(b.doc,"Escape");assert.ok(!b.ctl.isFull());assert.ok(!/position:fixed/.test(b.doc.stage.style.cssText||""));key(b.doc,"f");assert.ok(b.ctl.isFull());key(b.doc,"F");assert.ok(!b.ctl.isFull());
 const p=boot({mount:{fullscreen:false}});assert.ok(!p.ctl.isFull());assert.ok(!/position:fixed/.test(p.doc.stage.style.cssText||""));b.ctl.stop();p.ctl.stop();b.restore();p.restore();});
test("layout hardening: the stage sits above the site header, every HUD button resets the page's minimum size, camera chips are icon-only, and the context bar content fits its 400 px",()=>{
 const b=boot();assert.ok(/z-index:100000/.test(b.doc.stage.style.cssText),"stage z-index");
 const buttons=all(b.ctl.root).filter(e=>e.tag==="button");assert.ok(buttons.length>20,"buttons "+buttons.length);
 buttons.forEach(e=>assert.ok(/min-width:/.test(e.style.cssText)&&/min-height:/.test(e.style.cssText),(e.attrs["data-id"]||"?")+" has no minimum size reset"));
 ["cam:quarter","cam:follow"].forEach(id=>{const n=byId(b.ctl,id);assert.ok(n.children.every(c=>c.tag==="svg"),id+" shows text");assert.ok(n.attrs.title,id+" has no tooltip");});
 const tiles=b.ctl.nodes.tiles.children,w=t=>Number(/width:(\d+)px/.exec(t.style.cssText)[1]),sum=tiles.reduce((a,t)=>a+w(t),0)+8*(tiles.length-1),fw=byId(b.ctl,"ctx:freewill");
 assert.equal(w(fw),36);assert.ok(sum+8+36<=400-16-2,"context bar content is "+(sum+44)+" px");b.ctl.stop();b.restore();});
test("the icon family: every id the game uses has a drawing, all paths are well-formed, and svg() builds a 24 grid stroke icon",()=>{
 assert.ok(IC.names().length>=44,"icons "+IC.names().length);IC.names().forEach(n=>assert.ok(/^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\- ]+$/.test(IC.PATHS[n]),n+" path"));
 ["eat","sleep","nap","shower","toilet","tv","game","logic","paint","workout","read","relax","cafe","work"].forEach(a=>assert.ok(IC.PATHS[IC.forAct(a)]&&IC.forAct(a)!=="more",a));
 ["hunger","energy","social","fun","hygiene","bladder"].forEach(k=>assert.equal(IC.forNeed(k),k));["chat","joke","compliment","hug","flirt"].forEach(k=>assert.equal(IC.forSoc(k),k));
 ["bed","fridge","tv","shower","toilet","computer","easel","treadmill","bookshelf","couch","plant"].forEach(t=>assert.ok(IC.PATHS[IC.forObj(t)],t));
 ["pause","play","fast","faster","build","home","follow","crown","cash","close","more","details","settings","freewill"].forEach(n=>assert.ok(IC.PATHS[n],n));
 const d=mkDoc(),e=IC.svg(d,"crown",16);assert.equal(e.tag,"svg");assert.equal(e.attrs.viewBox,"0 0 24 24");assert.equal(e.attrs.width,"16");assert.equal(e.attrs["stroke-width"],"2");assert.equal(e.attrs.stroke,"currentColor");assert.equal(e.children[0].attrs.d,IC.PATHS.crown);assert.equal(IC.svg(d,"nope").children[0].attrs.d,IC.PATHS.more);});
test("the HUD uses design tokens only: no raw colours, no network, eval, storage or innerHTML",()=>{
 const dir=path.join(__dirname,"../../docs/world/lots/ui");["hud.js","icons.js"].forEach(f=>{const src=fs.readFileSync(path.join(dir,f),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(src),f+" has a raw hex colour");assert.ok(!/rgba?\(/.test(src),f+" has a raw rgb colour");
  ["fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","child_process","innerHTML","outerHTML","insertAdjacentHTML","document.write"].forEach(w=>assert.ok(!src.includes(w),f+" "+w));});});
