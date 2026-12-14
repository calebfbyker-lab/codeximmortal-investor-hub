/* Tests for world/game/agents-wire.js and the city3d boot that loads it: off by default, loads the four modules in order only with &agents=on, runs each season once, builds its panel section, draws rivalry lines, and never touches the kernel shape. Pure logic with a fake page; no browser. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const AW=require("../../docs/world/game/agents-wire.js"),A=require("../../docs/world/game/actions.js"),RV=require("../../docs/world/game/rivalry.js"),PR=require("../../docs/world/game/proposals.js"),C3=require("../../docs/world/game/city3d.js"),geo=require("../../docs/world/primitives.js");
let K=null;try{K=require("../../docs/world/game/kernel.js");}catch(e){K=null;}
function node(tag){const n={tag:tag,children:[],style:{},attrs:{},src:"",parentNode:null,_t:"",
 appendChild(c){c.parentNode=n;n.children.push(c);return c;},removeChild(c){const i=n.children.indexOf(c);if(i>=0)n.children.splice(i,1);c.parentNode=null;return c;},
 insertBefore(c,ref){c.parentNode=n;const i=ref?n.children.indexOf(ref):-1;if(i<0)n.children.push(c);else n.children.splice(i,0,c);return c;},
 get firstChild(){return n.children[0]||null;},get nextSibling(){if(!n.parentNode)return null;const s=n.parentNode.children,i=s.indexOf(n);return s[i+1]||null;},
 setAttribute(k,v){n.attrs[k]=v;},addEventListener(){},set textContent(v){n._t=String(v);n.children=[];},get textContent(){return n._t+n.children.map(c=>c.textContent).join("");}};return n;}
function ks(over){const houses=[],agents=[];
 for(let h=0;h<7;h++){houses.push({id:"H"+h,name:"House "+h,treasury:300,lab:1,mesh:false,fault:false,trust:50,K:0.3+h*0.05,links:0,earn:0,leader:null});
  for(let n=1;n<=2;n++)agents.push({id:"SIM-H"+h+"-"+n,name:"Sim agent "+n+", house "+h,kind:"sim",alive:true,house:"H"+h,cap:2,cash:10});}
 return Object.assign({seed:1,tick:100,season:0,tune:{seasonTicks:100,refBase:4,band:0.35,marketFee:0.05,arsenalCap:6,labUpCost:30,meshCost:40},houses:houses,agents:agents,items:[],market:[],caps:{},
  freeze:{trade:false,war:false,lab:false},king:{house:"H6",since:1},wars:[],log:[],stats:{trades:0}},over||{});}
function page(search,state,extra){const body=node("body"),host=node("div"),panel=node("section");panel.id="game-panel";host.appendChild(panel);
 const timers=[],hooks={},byId={"game-panel":panel,stage:node("div")};
 const root=Object.assign({location:{search:search},document:{body:body,hidden:false,createElement:node,getElementById:id=>byId[id]||null},CityAPI:{onFrame(id,fn){hooks[id]=fn;return true;},flyTo(){}},
  setInterval(fn,ms){timers.push({fn:fn,ms:ms});return timers.length;},__game:{state:()=>state.k,render(){state.renders=(state.renders||0)+1;}},
  WorldGameActions:A,WorldGameRivalry:RV,WorldGameProposals:PR},extra||{});
 return {root:root,body:body,host:host,panel:panel,timers:timers,hooks:hooks,byId:byId};}
test("it does nothing without ?game=on, and without &agents=on it only says it is off",()=>{
 const a=page("",{k:ks()});assert.equal(AW.boot(a.root),null);assert.equal(a.timers.length,0);assert.equal(Object.keys(a.hooks).length,0);
 const b=page("?game=on",{k:ks()});const r=AW.boot(b.root);assert.equal(r.active(),false);assert.match(r.reason,/agents=on/);assert.equal(b.timers.length,0);assert.equal(Object.keys(b.hooks).length,0);});
test("with &agents=on it registers one frame hook and one half-second poll, and waits quietly for the game",()=>{
 const st={k:null},p=page("?game=on&agents=on",st);const r=AW.boot(p.root);assert.equal(r.active(),true);assert.equal(p.timers.length,1);assert.equal(p.timers[0].ms,500);assert.equal(typeof p.hooks["game-agents"],"function");
 assert.doesNotThrow(()=>p.timers[0].fn());assert.equal(p.host.children.length,1);assert.equal(r.summary(),null);assert.deepEqual(r.run(),[]);
 assert.doesNotThrow(()=>p.hooks["game-agents"]({D:[],DL:[],lineSeg:geo.lineSeg}));});
test("agents act once when a season begins, not before, and not twice in the same season",()=>{
 const st={k:ks({season:0})},p=page("?game=on&agents=on",st);AW.boot(p.root);const tick=p.timers[0].fn;
 tick();assert.equal(A.counts(st.k).campaign===undefined&&Object.keys(A.counts(st.k)).length,0,"season 0: nobody acts");
 st.k.season=1;tick();const n=Object.values(A.counts(st.k)).reduce((x,y)=>x+y,0);assert.ok(n>=10,"most of the 14 agents act: "+n);assert.ok(st.renders>=1,"the panel is redrawn after agents act");
 const before=JSON.stringify(A.counts(st.k));tick();tick();assert.equal(JSON.stringify(A.counts(st.k)),before);
 st.k.season=2;st.k.tick=200;tick();assert.ok(Object.values(A.counts(st.k)).reduce((x,y)=>x+y,0)>n);});
test("the panel section sits under the game panel, says simulation, and lists counts, rivalries and the latest actions in plain words",()=>{
 const st={k:ks({season:1})},p=page("?game=on&agents=on",st);AW.boot(p.root);p.timers[0].fn();
 const sec=p.host.children[1];assert.equal(sec.id,"game-agents");assert.equal(p.host.children[0],p.panel);assert.match(sec.attrs["aria-label"],/simulation/);
 const text=sec.textContent;assert.match(text,/Agent actions/);assert.match(text,/simulation/);assert.match(text,/actions so far/);assert.match(text,/Rivalries|No rivalries/);assert.match(text,/season 1: /);assert.match(text,/steward/);
 const proposals=node("section");proposals.id="game-proposals";const st2={k:ks({season:1})},p2=page("?game=on&agents=on",st2);p2.host.insertBefore(proposals,p2.panel.nextSibling);p2.byId["game-proposals"]=proposals;AW.boot(p2.root);p2.timers[0].fn();
 assert.deepEqual(p2.host.children.map(c=>c.id),["game-panel","game-proposals","game-agents"]);
 const box=sec.children[2],first=box.children[0];p.timers[0].fn();assert.equal(box.children[0],first,"unchanged state does not rebuild the list");
 st.k.season=2;st.k.tick=200;p.timers[0].fn();assert.notEqual(box.children[0],first,"a changed state does rebuild it");});
test("a rivalry shows in the panel and is drawn as red-orange lines between the two houses, hotter ones higher",()=>{
 const st={k:ks({season:1})},p=page("?game=on&agents=on",st);p.root.__game3d={layout:()=>[0,1,2,3,4,5,6].map(i=>({x:i*10,z:-5}))};AW.boot(p.root);
 RV.declare(st.k,{agent:"SIM-H0-1",target:"H3"});p.timers[0].fn();assert.match(p.host.children[1].textContent,/House 0 and House 3 \(intensity \d+\)/);
 const c={D:[],DL:[],lineSeg:geo.lineSeg};p.hooks["game-agents"](c);const one=[];geo.lineSeg(one,[0,0,0],[1,0,0],[1,0,0]);assert.equal(c.DL.length,2*one.length);assert.equal(c.D.length,0);
 const c2={D:[],DL:[],lineSeg:geo.lineSeg};const q=page("?game=on&agents=on",{k:ks({season:1})});AW.boot(q.root);q.hooks["game-agents"](c2);assert.equal(c2.DL.length,0,"no 3D layer, no lines");});
test("one broken agent run is reported once and does not stop the poll or the page",()=>{
 const st={k:ks({season:1})},warns=[],w=console.warn;console.warn=m=>warns.push(m);
 try{const p=page("?game=on&agents=on",st,{WorldGameActions:Object.assign({},A,{run(){throw new Error("boom");}})});AW.boot(p.root);p.timers[0].fn();p.timers[0].fn();}finally{console.warn=w;}
 assert.equal(warns.length,1);assert.match(warns[0],/boom/);});
test("the kernel state keeps its shape: no new enumerable keys after agents have acted for several seasons",()=>{
 const st={k:ks({season:0})},p=page("?game=on&agents=on",st);AW.boot(p.root);const keys=Object.keys(st.k).join();
 for(let s=1;s<=6;s++){st.k.season=s;st.k.tick=s*100;p.timers[0].fn();}assert.equal(Object.keys(st.k).join(),keys);assert.ok(!JSON.stringify(st.k).includes("__"));});
function boot3d(search,extra){const body=node("body"),root=Object.assign({location:{search:search},CityAPI:{onFrame(){return true;},flyTo(){}},document:{body:body,createElement:node,getElementById:()=>null},__game:{state:()=>null}},extra||{});C3.boot(root);return {root:root,body:body};}
test("the city boot loads rivalry, actions and agents-wire, in that order with async off, only with &agents=on",()=>{
 const on=boot3d("?game=on&agents=on",{WorldRoads:{}});assert.deepEqual(on.body.children.map(c=>c.src),["world/game/roadjoin.js","world/game/proposals.js","world/game/rivalry.js","world/game/actions.js","world/game/agents-wire.js"]);
 assert.ok(on.body.children.every(c=>c.async===false));
 const off=boot3d("?game=on",{WorldRoads:{}});assert.deepEqual(off.body.children.map(c=>c.src),["world/game/roadjoin.js","world/game/proposals.js"]);
 const some=boot3d("?game=on&agents=on",{WorldRoads:{},WorldRoadJoin:{},WorldGameProposals:{},WorldGameRivalry:{},WorldGameActions:{},WorldGameAgents:{}});assert.deepEqual(some.body.children.map(c=>c.src),[]);
 const nothing=boot3d("?agents=on");assert.deepEqual(nothing.body.children.map(c=>c.src),[]);});
test("the module has no network, eval, storage, randomness or innerHTML",()=>{
 const src=fs.readFileSync(path.join(__dirname,"../../docs/world/game/agents-wire.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","Math.random","Date.now","innerHTML","outerHTML","insertAdjacentHTML"].forEach(w=>assert.ok(!src.includes(w),w));});
function registry(){const groups=["Demand and deals","Service delivery","Digital products","Affiliate and sponsors","Marketplace and community","Finance and proof","Opportunity pipeline"],agents=[];
 groups.forEach((n,g)=>{for(let i=0;i<4;i++)agents.push(["CRX-"+(100+g*4+i),"Figure "+g+"-"+i,g,""]);});return {groups:groups,agents:agents};}
test("with the real kernel, the wired poll keeps the rule check as clean as a game without agents, and the game is repeatable",{skip:!K},()=>{
 function play(withAgents){const s=K.create({registry:registry(),seed:5}),st={k:s},p=page("?game=on&agents=on",st);AW.boot(p.root);const n=s.tune.seasonTicks*8;
  for(let i=0;i<n;i++){K.step(s);if(withAgents&&s.tick%s.tune.seasonTicks===0)p.timers[0].fn();K.bot(s);}return {s:s,p:p};}
 const a=play(true),b=play(true),c=play(false);assert.equal(JSON.stringify(a.s),JSON.stringify(b.s));assert.ok(K.problems(a.s).length<=K.problems(c.s).length,JSON.stringify(K.problems(a.s)));
 assert.ok(Object.keys(A.counts(a.s)).length>=3,"agents did several kinds of thing: "+JSON.stringify(A.counts(a.s)));assert.ok(a.p.host.children.some(x=>x.id==="game-agents"));});
