"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),C=require("../../docs/city-console.js"),D=require("../../docs/city-dock.js"),E=require("../../docs/city-engine.js");
test("parse understands the documented commands",()=>{
 const cases=[["help","help"],["What can I say?","help"],["play","play"],["Start","play"],["go","play"],["pause","pause"],["stop","pause"],["faster","faster"],["slow down","slower"],
  ["speed 4","speed"],["16x","speed"],["go to tick 300","go"],["tick 50","go"],["jump to 120","go"],["new seed 42","seed"],["new seed","seed"],["reset","reset"],
  ["growth 0.8","policy"],["set caution to 20%","policy"],["status","status"],["how's the city","status"],["what happened","recent"],["latest","recent"],
  ["why was sim-5 rejected?","explain"],["explain sim-12","explain"],["fly to codeximmortalmaster","fly"],["show codeximmortal.com","fly"],["tell me a joke","unknown"],["","empty"]];
 cases.forEach(([t,i])=>assert.equal(C.parse(t).intent,i,t));});
test("parse reads numbers and clamps policy values",()=>{
 assert.equal(C.parse("go to tick 300").tick,300);assert.equal(C.parse("new seed 42").seed,42);assert.equal(C.parse("new seed").seed,null);
 assert.equal(C.parse("growth 80%").value,.8);assert.equal(C.parse("growth 0.8").value,.8);assert.equal(C.parse("caution 250").value,1);assert.equal(C.parse("caution 20%").value,.2);
 assert.equal(C.parse("why was sim-5 rejected").why,true);assert.equal(C.parse("explain sim-5").why,false);});
test("findNodes never returns private buildings and prefers exact names",()=>{
 const nodes=[{name:"alpha",vis:"public"},{name:"alpha-lab",vis:"public"},{name:"secretalpha",vis:"private"}];
 assert.deepEqual(C.findNodes(nodes,"alpha").map(n=>n.name),["alpha"]);assert.deepEqual(C.findNodes(nodes,"lab").map(n=>n.name),["alpha-lab"]);assert.equal(C.findNodes(nodes,"secret").length,0);});
function stubEnv(nodes){const calls=[];let speed=1,s=E.runTo({seed:1,canon:[{id:"a",name:"Alpha",d:"web"}]},0);
 const api={play:()=>calls.push("play"),pause:()=>calls.push("pause"),getSpeed:()=>speed,setSpeed:v=>{speed=v;calls.push("speed"+v);return true;},reset:()=>calls.push("reset"),newSeed:n=>calls.push("seed"+n),
  setPolicy:(k,v)=>calls.push(k+v),go:t=>{s=E.runTo({seed:1,canon:[{id:"a",name:"Alpha",d:"web"}]},t);calls.push("go"+t);}};
 return {calls,env:{E,api,state:()=>s,nodes:nodes||[],select:n=>{calls.push("select"+n.name);return true;}}};}
test("run sends commands to the dock api and answers in plain text",()=>{const {calls,env}=stubEnv();
 assert.match(C.run("play",env),/Playing at 1x/);C.run("faster",env);C.run("faster",env);assert.match(C.run("faster",env),/Already at 16x/);C.run("slower",env);
 assert.match(C.run("speed 8",env),/Speeds are 1, 4 and 16/);C.run("go to tick 100",env);C.run("new seed 7",env);C.run("reset",env);C.run("growth 80%",env);C.run("pause",env);
 assert.deepEqual(calls,["play","speed4","speed16","speed4","go100","seed7","reset","growth0.8","pause"]);});
test("run answers status, recent and explain from the engine state",()=>{const {env}=stubEnv();env.api.go(400);
 assert.match(C.run("status",env),/Seed 1, tick 400/);assert.match(C.run("what happened",env),/tick \d+:/);
 const s=env.state(),e=s.log[s.log.length-1];assert.match(C.run("explain "+e.id,env),new RegExp(e.id));assert.match(C.run("why was "+e.id+" rejected",env),/because/);
 assert.match(C.run("explain sim-99999",env),/no record/);});
test("run limits go to the tick cap and handles unknown input",()=>{const {env}=stubEnv();assert.match(C.run("go to tick 9999999",env),/the limit/);assert.match(C.run("sing me a song",env),/did not understand/);assert.match(C.run("",env),/Type a command/);});
test("fly to finds one building, reports many or none, and never names private ones",()=>{
 const nodes=[{name:"Alpha Repo",vis:"public"},{name:"Beta Repo",vis:"public"},{name:"Hidden Thing",vis:"private"}];const {calls,env}=stubEnv(nodes);
 assert.match(C.run("fly to alpha",env),/Opened Alpha Repo/);assert.deepEqual(calls.slice(-1),["selectAlpha Repo"]);
 assert.match(C.run("fly to repo",env),/2 buildings match: Alpha Repo, Beta Repo/);assert.match(C.run("fly to hidden",env),/No building matches/);assert.ok(!C.run("fly to hidden",env).includes("Hidden Thing"));});

// End to end with a tiny fake page: real dock + real console.
function fakePage(search,withKey){
 const byId={};let timers=[],nextTimer=1,clicked=[];
 class El{constructor(t){this.tag=t;this.attrs={};this.children=[];this.listeners={};this.parentNode=null;this._text="";this.value="";this.max="";this.className="";this.scrollTop=0;this.scrollHeight=0;}
  setAttribute(k,v){this.attrs[k]=String(v);if(k==="id")byId[v]=this;if(k==="value")this.value=String(v);}
  getAttribute(k){return k in this.attrs?this.attrs[k]:null;}
  appendChild(c){c.parentNode=this;this.children.push(c);return c;}
  removeChild(c){const i=this.children.indexOf(c);if(i>=0)this.children.splice(i,1);return c;}
  insertBefore(c,ref){c.parentNode=this;const i=this.children.indexOf(ref);this.children.splice(i<0?this.children.length:i,0,c);return c;}
  get firstChild(){return this.children[0]||null;}
  get nextSibling(){const p=this.parentNode;if(!p)return null;const i=p.children.indexOf(this);return p.children[i+1]||null;}
  set textContent(v){this._text=String(v);this.children=[];}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join("");}
  addEventListener(n,f){(this.listeners[n]=this.listeners[n]||[]).push(f);}
  click(){clicked.push(this.textContent);this.fire("click");}
  querySelectorAll(sel){const out=[];(function walk(e){e.children.forEach(c=>{if(c.tag===sel)out.push(c);walk(c);});})(this);return out;}
  fire(n){(this.listeners[n]||[]).forEach(f=>f({preventDefault(){}}));}}
 const body=new El("body"),stage=new El("div");stage.setAttribute("id","stage");const key=new El("ul");key.className="key";body.appendChild(stage);if(withKey!==false)body.appendChild(key);
 const live=new El("div");live.setAttribute("id","live");body.appendChild(live);
 const list=new El("div");list.setAttribute("id","list");const lb=new El("button");lb._text="Alpha";list.appendChild(lb);body.appendChild(list);
 const doc={readyState:"complete",hidden:false,createElement:t=>new El(t),createTextNode:t=>{const e=new El("#text");e._text=t;return e;},
  getElementById:id=>byId[id]||null,querySelector:sel=>sel===".key"&&withKey!==false?key:null,addEventListener(){}};
 const urls=[];
 const root={document:doc,CityEngine:E,location:{search:search||"",hash:""},history:{replaceState:(a,b,u)=>urls.push(u)},
  setInterval:(f)=>{timers.push({id:nextTimer,f});return nextTimer++;},clearInterval:id=>{timers=timers.filter(t=>t.id!==id);},
  tick:n=>{for(let i=0;i<n;i++)timers.forEach(t=>t.f());},timers:()=>timers.length,urls,clicked};
 return {root,doc,byId,body,key};
}
const NODES_FIXTURE=[{id:"a",name:"Alpha",d:"web",vis:"public"},{id:"b",name:"Beta",d:"infra",vis:"public"},{id:"p",name:"PrivateOne",d:"warlab",vis:"private"}];
function boot(search,withKey){const pg=fakePage(search,withKey);global.NODES=NODES_FIXTURE;D.boot(pg.root);C.boot(pg.root);return pg;}
function say(pg,text){pg.root.__console.run(text);}
function lastCity(pg){const log=pg.byId["cx-console"].children.find(c=>c.attrs.role==="log");return log.children[log.children.length-1].textContent;}
test("the console appears right after the dock, before the evidence key, and starts with a ready message",()=>{
 const pg=boot("");const b=pg.body.children,iD=b.indexOf(pg.byId["cx-dock"]),iC=b.indexOf(pg.byId["cx-console"]),iK=b.indexOf(pg.key);
 assert.ok(iD>=0&&iC===iD+1&&iK===iC+1);assert.match(lastCity(pg),/Ready/);assert.ok(pg.byId["cx-console"].textContent.includes("not an AI"));});
test("typing commands drives the real dock: play, tick, pause, go to tick, seed, policy",()=>{
 const pg=boot("");say(pg,"play");assert.equal(pg.root.__dock.playing(),true);assert.equal(pg.root.timers(),1);pg.root.tick(8);assert.ok(pg.root.__dock.state().tick>=1);
 say(pg,"speed 16");pg.root.tick(4);const t=pg.root.__dock.state().tick;assert.ok(t>=16);say(pg,"pause");assert.equal(pg.root.__dock.playing(),false);assert.equal(pg.root.timers(),0);
 say(pg,"go to tick 300");const s=pg.root.__dock.state();assert.equal(s.tick,300);
 assert.equal(E.digest(s),E.digest(E.runTo({seed:1,policy:{growth:.5,caution:.3},canon:D.canonFrom(NODES_FIXTURE)},300)));
 say(pg,"new seed 42");assert.equal(pg.root.__dock.state().seed,42);assert.equal(pg.root.__dock.state().tick,0);
 say(pg,"growth 80%");assert.equal(pg.root.__dock.state().policy.growth,.8);say(pg,"caution 0");assert.equal(pg.root.__dock.state().policy.caution,0);
 say(pg,"reset");assert.equal(pg.root.__dock.state().tick,0);assert.ok(pg.root.urls.length>=3);});
test("the form and the example buttons both submit, and input is cleared",()=>{
 const pg=boot("");const box=pg.byId["cx-console"],form=box.children.find(c=>c.tag==="form"),inp=pg.byId["cx-console-input"];
 inp.value="status";form.fire("submit");assert.equal(inp.value,"");assert.match(lastCity(pg),/Seed 1, tick 0/);
 const chip=(function find(e){for(const c of e.children){if(c.tag==="button"&&c.textContent==="what happened")return c;const r=find(c);if(r)return r;}return null;})(box);chip.fire("click");assert.match(lastCity(pg),/Nothing has happened yet/);});
test("fly to opens the matching list button and never names private buildings",()=>{
 const pg=boot("");say(pg,"fly to alpha");assert.deepEqual(pg.root.clicked,["Alpha"]);assert.match(lastCity(pg),/Opened Alpha/);
 say(pg,"fly to privateone");assert.match(lastCity(pg),/No building matches/);assert.ok(!pg.byId["cx-console"].textContent.includes("PrivateOne"));});
test("long conversations are trimmed and long input is cut to 200 characters",()=>{
 const pg=boot("");for(let i=0;i<60;i++)say(pg,"status");assert.ok(pg.root.__console.messages()<=40);say(pg,"x".repeat(500));
 const log=pg.byId["cx-console"].children.find(c=>c.attrs.role==="log"),you=log.children[log.children.length-2];assert.ok(you.textContent.length<=206);});
test("without the dock the console adds nothing",()=>{const pg=fakePage("");global.NODES=NODES_FIXTURE;C.boot(pg.root);assert.equal(pg.byId["cx-console"],undefined);});
