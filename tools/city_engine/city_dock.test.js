"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),D=require("../../docs/city-dock.js"),E=require("../../docs/city-engine.js");
test("loading the module in Node does not touch a page",()=>{assert.equal(typeof D.boot,"function");});
test("mergeQuery sets the four values and keeps other parameters",()=>{
 const q=D.mergeQuery("?labels=all&seed=1&tick=5",{seed:42,tick:300,growth:.5,caution:.3}),p=new URLSearchParams(q);
 assert.equal(p.get("labels"),"all");assert.equal(p.get("seed"),"42");assert.equal(p.get("tick"),"300");assert.equal(p.get("growth"),"0.5");assert.equal(p.get("caution"),"0.3");});
test("mergeQuery output is read back by the engine",()=>{const o={seed:9,tick:77,growth:.8,caution:.1};assert.deepEqual(E.parseQuery(D.mergeQuery("",o)),o);});
test("stepCount advances the right number of ticks per second at each speed",()=>{
 for(const sp of D.SPEEDS){let acc=0,total=0;for(let i=0;i<4;i++){const r=D.stepCount(acc,sp);acc=r.acc;total+=r.n;}assert.equal(total,sp);}});
test("scrubMax always covers the current tick and never shrinks as time passes",()=>{let prev=0;
 for(let t=0;t<5000;t+=37){const m=D.scrubMax(t);assert.ok(m>t);assert.ok(m>=prev);prev=m;}});
test("logRows returns newest first, at most the limit, with names and causes",()=>{
 const s=E.runTo({seed:3,canon:[{id:"a",name:"Alpha",d:"web"},{id:"b",name:"Beta",d:"infra"}]},400),rows=D.logRows(s,8);
 assert.ok(rows.length>0&&rows.length<=8);for(let i=1;i<rows.length;i++)assert.ok(rows[i-1].tick>=rows[i].tick);
 rows.forEach(r=>{assert.ok(r.cause.length>0);assert.ok(r.name.length>0);assert.ok(D.rowText(r).includes(r.cause));});});
test("canonFrom drops civic and malformed entries and keeps vis so the engine can skip private ones",()=>{
 const out=D.canonFrom([{id:"x",name:"X",d:"web",vis:"public"},{id:"gr-1",name:"G",d:"civic"},{id:"y",name:"Y",d:"warlab",vis:"private"},null,{id:1,name:"bad"}]);
 assert.deepEqual(out.map(n=>n.id),["x","y"]);
 const s=E.runTo({seed:2,canon:out},800);assert.ok(!JSON.stringify(s).includes('"Y'));assert.ok(s.b.length+s.archive.length>0);});
test("readout names the seed, tick and counts",()=>{const s=E.runTo({seed:6,canon:[{id:"a",name:"A",d:"web"}]},100),t=D.readout(s,E);
 assert.ok(t.includes("Seed 6")&&t.includes("tick 100")&&t.includes("of "+E.LIMITS.maxActive));});

// Wiring smoke test with a tiny fake page (no real browser): builds the dock, presses Play, advances the timer, scrubs, resets, and checks fallbacks.
function fakePage(search,withKey){
 const byId={};let timers=[],nextTimer=1;
 class El{constructor(t){this.tag=t;this.attrs={};this.children=[];this.listeners={};this.parentNode=null;this._text="";this.value="";this.max="";this.className="";}
  setAttribute(k,v){this.attrs[k]=String(v);if(k==="id")byId[v]=this;if(k==="value")this.value=String(v);}
  getAttribute(k){return k in this.attrs?this.attrs[k]:null;}
  appendChild(c){c.parentNode=this;this.children.push(c);return c;}
  removeChild(c){const i=this.children.indexOf(c);if(i>=0)this.children.splice(i,1);return c;}
  insertBefore(c,ref){c.parentNode=this;const i=this.children.indexOf(ref);this.children.splice(i<0?this.children.length:i,0,c);return c;}
  get firstChild(){return this.children[0]||null;}
  set textContent(v){this._text=String(v);this.children=[];}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join("");}
  addEventListener(n,f){(this.listeners[n]=this.listeners[n]||[]).push(f);}
  fire(n){(this.listeners[n]||[]).forEach(f=>f({}));}}
 const body=new El("body"),stage=new El("div");stage.setAttribute("id","stage");const key=new El("ul");key.className="key";body.appendChild(stage);if(withKey!==false)body.appendChild(key);
 const live=new El("div");live.setAttribute("id","live");body.appendChild(live);
 const doc={readyState:"complete",hidden:false,createElement:t=>new El(t),createTextNode:t=>{const e=new El("#text");e._text=t;return e;},
  getElementById:id=>byId[id]||null,querySelector:sel=>sel===".key"&&withKey!==false?key:null,addEventListener(){}};
 const urls=[];
 const root={document:doc,CityEngine:E,location:{search:search||"",hash:"#node=x"},history:{replaceState:(a,b,u)=>urls.push(u)},
  setInterval:(f,ms)=>{timers.push({id:nextTimer,f});return nextTimer++;},clearInterval:id=>{timers=timers.filter(t=>t.id!==id);},
  tick:n=>{for(let i=0;i<n;i++)timers.forEach(t=>t.f());},timers:()=>timers.length,urls};
 return {root,doc,byId,body,key};
}
const NODES_FIXTURE=[{id:"a",name:"Alpha",d:"web",vis:"public"},{id:"b",name:"Beta",d:"infra",vis:"public"},{id:"p",name:"PrivateOne",d:"warlab",vis:"private"}];
function boot(search,withKey){const pg=fakePage(search,withKey);global.NODES=NODES_FIXTURE;D.boot(pg.root);return pg;}
function buttons(pg,label){const out=[];(function walk(e){if(e.tag==="button"&&e.textContent===label)out.push(e);e.children.forEach(walk);})(pg.body);return out[0];}
test("the dock appears before the evidence key, paused at tick 0 with controls",()=>{
 const pg=boot("");const dock=pg.byId["cx-dock"];assert.ok(dock);assert.equal(pg.body.children.indexOf(dock),pg.body.children.indexOf(pg.key)-1);
 assert.equal(pg.root.__dock.state().tick,0);assert.equal(pg.root.__dock.playing(),false);assert.equal(pg.root.timers(),0);assert.ok(buttons(pg,"Play"));assert.ok(dock.textContent.includes("SIMULATION"));});
test("the address sets the starting seed, tick and policy, and the URL is not touched until you interact",()=>{
 const pg=boot("?seed=42&tick=120&growth=0.8&caution=0.1");const s=pg.root.__dock.state();
 assert.equal(s.seed,42);assert.equal(s.tick,120);assert.equal(s.policy.growth,.8);assert.equal(pg.root.urls.length,0);});
test("Play advances ticks on the timer, Pause stops it and writes the address, keeping the hash",()=>{
 const pg=boot("?labels=all");buttons(pg,"Play").fire("click");assert.equal(pg.root.__dock.playing(),true);assert.equal(pg.root.timers(),1);
 pg.root.tick(8);const t=pg.root.__dock.state().tick;assert.ok(t>=1);
 buttons(pg,"Pause").fire("click");assert.equal(pg.root.timers(),0);const u=pg.root.urls[pg.root.urls.length-1];
 assert.ok(u.includes("labels=all")&&u.includes("seed=1")&&u.includes("tick="+t)&&u.endsWith("#node=x"));assert.ok(pg.byId["live"].textContent.includes("paused"));});
test("a higher speed advances more ticks per timer call",()=>{const a=boot(""),b=boot("");
 buttons(a,"Play").fire("click");a.root.tick(4);buttons(b,"16x").fire("click");buttons(b,"Play").fire("click");b.root.tick(4);
 assert.ok(b.root.__dock.state().tick>a.root.__dock.state().tick);});
test("scrubbing rebuilds the city at that tick and matches a direct replay",()=>{
 const pg=boot("?seed=7");const sc=pg.byId["cx-scrub"];sc.value="300";sc.fire("input");
 const s=pg.root.__dock.state();assert.equal(s.tick,300);
 assert.equal(E.digest(s),E.digest(E.runTo({seed:7,policy:{growth:.5,caution:.3},canon:D.canonFrom(NODES_FIXTURE)},300)));});
test("Reset returns to tick 0 and New seed changes the seed and resets",()=>{
 const pg=boot("?seed=7&tick=200");buttons(pg,"Reset").fire("click");assert.equal(pg.root.__dock.state().tick,0);assert.equal(pg.root.__dock.state().seed,7);
 buttons(pg,"New seed").fire("click");assert.equal(pg.root.__dock.state().tick,0);assert.ok(pg.root.urls.length>=2);});
test("the growth slider changes the policy and replays to the same tick",()=>{
 const pg=boot("?seed=7&tick=100");const g=pg.byId["cx-gro"];g.value="0";g.fire("input");
 assert.equal(pg.root.__dock.state().policy.growth,0);assert.equal(pg.root.__dock.state().tick,100);assert.equal(pg.root.__dock.state().b.length+pg.root.__dock.state().archive.length,0);});
test("private canon names never reach the dock text",()=>{const pg=boot("?seed=3&tick=1500");assert.ok(!pg.byId["cx-dock"].textContent.includes("PrivateOne"));});
test("without the engine or the evidence key the page is left alone or falls back safely",()=>{
 const pg=fakePage("");pg.root.CityEngine=undefined;global.NODES=NODES_FIXTURE;D.boot(pg.root);assert.equal(pg.byId["cx-dock"],undefined);
 const pg2=boot("",false);assert.ok(pg2.byId["cx-dock"]);});
