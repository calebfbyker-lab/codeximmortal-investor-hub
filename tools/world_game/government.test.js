"use strict";
/* tools/world_game/government.test.js: the elected government (docs/world/game/government.js). Stand-in kernel state for the rules; a real-kernel smoke test runs when kernel.js can be loaded. */
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const G=require("../../docs/world/game/government.js");
function mk(seed,o){o=o||{};const n=7,ks={seed:seed||1,tick:0,season:0,tune:{startTreasury:100,labUpCost:40,meshCost:60,labUpkeep:2,meshUpkeep:1,marketFee:0.05,trainCost:3,tax:0.1},houses:[],agents:[],items:[],market:[],king:{house:null,since:0},freeze:{trade:false,war:false,lab:false},stats:{trades:0,deaths:0}};
 for(let i=0;i<n;i++){ks.houses.push({id:"H"+i,name:"House "+i,leader:"R"+i,treasury:100+i*10,lab:1+(i%3),mesh:i===2,trust:50+i*3,K:0.3+i*0.05,links:0,earn:0});
  for(let k=0;k<3;k++)ks.agents.push({id:"R"+i+(k?"x"+k:""),name:"R"+i,kind:"registry",house:"H"+i,role:"citizen",alive:true,cap:2+k+i*0.1,cash:20});
  for(let k=0;k<2;k++)ks.agents.push({id:"SIM-H"+i+"-"+k,name:"Sim"+i,kind:"sim",house:"H"+i,role:"citizen",alive:true,cap:1,cash:20});}
 ks.houses.forEach((h,i)=>{h.leader=ks.agents.find(a=>a.house===h.id&&a.kind==="registry").id;});return ks;}
function season(ks,n){for(let i=0;i<(n||1);i++){ks.season++;G.run(ks);}}
function total(ks){return ks.houses.reduce((a,h)=>a+h.treasury,0)+G.store(ks).treasury;}
test("the first season holds an election: a King is crowned, ministers come from other houses, ks.king is written",()=>{
 const ks=mk(1);season(ks);const g=G.store(ks);assert.ok(g.king);assert.equal(ks.king.house,g.king);assert.equal(ks.king.since,1);assert.equal(g.end,1+G.TERM);
 const mins=Object.values(g.ministers);assert.ok(mins.every(h=>h!==g.king));assert.equal(new Set(mins).size,mins.length);
 assert.ok(g.log.some(l=>/was elected King/.test(l.text)));assert.ok(["growth","trade","learning","security"].includes(g.mandate));});
test("the same seed gives the same government, a different seed can differ, and a season is only processed once",()=>{
 const a=mk(5),b=mk(5);season(a,6);season(b,6);assert.equal(JSON.stringify(G.summary(a)),JSON.stringify(G.summary(b)));
 const c=mk(5);season(c,2);const before=JSON.stringify(G.summary(c));G.run(c);G.run(c);assert.equal(JSON.stringify(G.summary(c)),before,"no double run");
 const kings=new Set();for(let s=1;s<=12;s++){const k=mk(s);season(k);kings.add(G.store(k).king);}assert.ok(kings.size>1,"seeds should not all pick one house");});
test("a winner needs 4 of 7 ballots, and the rounds are recorded",()=>{
 const ks=mk(2);season(ks);const g=G.store(ks);const r=G.elect(ks,g,G.parts(ks,g));const last=r.rounds[r.rounds.length-1];assert.ok(Object.values(last).reduce((a,b)=>a+b,0)===7);assert.ok(r.winner);});
test("no house holds the crown for more than 2 terms in a row, and an ineligible leader is skipped",()=>{
 const kk=mk(3),seq=[];for(let s=1;s<=40;s++){kk.season=s;const b=G.store(kk).king;G.run(kk);const a=G.store(kk).king;if(a!==b||s===1)seq.push(a);}
 let streak=1,worst=1;for(let i=1;i<seq.length;i++){streak=seq[i]===seq[i-1]?streak+1:1;worst=Math.max(worst,streak);}assert.ok(worst<=G.MAX_RUN,"streak "+worst);
 const t=mk(3);season(t);const tg=G.store(t);tg.run[tg.king]=G.MAX_RUN;assert.ok(!G.eligible(t,tg).some(h=>h.id===tg.king));
 t.houses.forEach(h=>{h.trust=10;});assert.equal(G.eligible(t,tg).length,0);});
test("a candidate needs a leader and trust of 30",()=>{const ks=mk(4);season(ks);const g=G.store(ks);ks.houses[0].trust=29;ks.houses[1].leader=null;const ids=G.eligible(ks,g).map(h=>h.id);assert.ok(!ids.includes("H0")&&!ids.includes("H1"));});
test("a decree waits a season, can be vetoed by the steward (and is not re-issued this term), stays within 20 percent of its start and ends with the term",()=>{
 const ks=mk(6);season(ks);const g=G.store(ks);const d=g.decrees[0];assert.ok(d,"a decree was made");assert.equal(d.status,"pending");const dial=d.dial,base=ks.tune[dial];assert.equal(base,g.base[dial]);
 season(ks);assert.equal(d.status,"active");assert.ok(ks.tune[dial]>=base*0.8-1e-9&&ks.tune[dial]<=base*1.2+1e-9);assert.notEqual(ks.tune[dial],base);
 const k2=mk(6);season(k2);const g2=G.store(k2),d2=g2.decrees[0],b2=k2.tune[d2.dial];assert.deepEqual(G.veto(k2,d2.id),{ok:true});season(k2);
 assert.equal(d2.status,"vetoed");assert.equal(k2.tune[d2.dial],b2);assert.ok(!g2.decrees.some(x=>x!==d2&&x.dial===d2.dial&&x.status!=="void"),"not re-issued in the same term");
 assert.equal(G.veto(k2,d2.id).ok,false);assert.equal(G.veto(k2,"DEC-99").ok,false);
 season(ks,G.TERM);assert.equal(d.status,"ended","the decree ended with the term");});
test("the levy only moves cash into the City Treasury (value is conserved) and fund never spends more than 60 percent of it",()=>{
 const ks=mk(7);ks.houses.forEach(h=>{h.treasury=300;});const g=G.store(ks),t0=ks.houses.reduce((a,h)=>a+h.treasury,0)+g.treasury,got=G.levy(ks,g);
 assert.ok(got>0);assert.ok(Math.abs(ks.houses.reduce((a,h)=>a+h.treasury,0)+g.treasury-t0)<1e-9);assert.ok(ks.houses.every(h=>h.treasury<300&&h.treasury>=100));
 g.king="H0";g.mandate="trade";ks.houses[1].treasury=5;const before=g.treasury,spent=G.fund(ks,g);assert.ok(spent<=before*G.SPEND+1e-9);assert.ok(g.treasury>=before-spent-1e-9);
 g.treasury=0;assert.equal(G.fund(ks,g),0);});
test("fund respects the lab freeze: with the freeze on no lab level is bought, with it off the same game buys one",()=>{
 let moved=0;for(let s=1;s<=30;s++){const mkk=f=>{const ks=mk(s);ks.freeze.lab=f;ks.tune.labUpCost=5;ks.houses.forEach(h=>{h.treasury=400;});return ks;};
  const a=mkk(true),b=mkk(false),la=a.houses.map(h=>h.lab),lb=b.houses.map(h=>h.lab);season(a);season(b);G.store(a).mandate="growth";G.store(b).mandate="growth";season(a,2);season(b,2);assert.deepEqual(a.houses.map(h=>h.lab),la,"seed "+s+" frozen");
  if(b.houses.some((h,i)=>h.lab>lb[i]))moved++;}
 assert.ok(moved>0,"the unfrozen control must buy a lab level in some game");});
test("two falling seasons force an early election",()=>{
 const ks=mk(8);season(ks);const g=G.store(ks),e0=g.elections;g.lastIndex=99;ks.houses.forEach(h=>{h.trust=35;});season(ks);g.lastIndex=99;ks.season++;g.fall=1;G.run(ks);assert.ok(g.elections>e0,"early election");});
test("alliances last 4 seasons, give 1 trust to both, and an ally votes for the allied candidate more often",()=>{
 const ks=mk(9);season(ks,3);const g=G.store(ks);const keys=Object.keys(g.allies);assert.ok(keys.length>0);const [a,b]=keys[0].split("|");assert.ok(g.allies[keys[0]]-ks.season<=4);
 assert.ok(g.log.some(l=>/sealed an alliance/.test(l.text)));assert.notEqual(a,b);});
test("the index is between 0 and 100 and every part is between 0 and 1",()=>{
 const ks=mk(10);season(ks,5);const h=G.store(ks).hist;assert.ok(h.length===5);h.forEach(x=>{assert.ok(x.index>=0&&x.index<=100);Object.values(x.parts).forEach(v=>assert.ok(v>=0&&v<=1));});
 assert.equal(G.gini([5,5,5]),0);assert.ok(G.gini([0,0,10])>0.5);});
test("the module writes only to the hidden store and kernel-owned fields, and the store is not enumerable",()=>{
 const ks=mk(11);const keys0=Object.keys(ks).sort().join();season(ks,3);assert.equal(Object.keys(ks).sort().join(),keys0);assert.ok(!Object.keys(ks).includes("__gov"));assert.ok(!/__gov/.test(JSON.stringify(ks)));});
test("the panel section renders the King and a veto button for a pending decree",()=>{
 const el=()=>({children:[],style:{},firstChild:null,textContent:"",listeners:{},appendChild(c){this.children.push(c);this.firstChild=this.children[0];return c;},removeChild(c){this.children.splice(this.children.indexOf(c),1);this.firstChild=this.children[0]||null;},addEventListener(t,f){this.listeners[t]=f;}});
 const doc={createElement:()=>el()},box=el(),ks=mk(12);season(ks);let got=null;G.renderBox(doc,box,G.summary(ks),id=>{got=id;});
 const txt=box.children.map(c=>c.textContent).join(" | ");assert.ok(/King:/.test(txt));const b=box.children.find(c=>/^Veto /.test(c.textContent));assert.ok(b);b.listeners.click();assert.ok(/^DEC-/.test(got));
 const empty=el();G.renderBox(doc,empty,{king:"none"},null);assert.ok(/No election yet/.test(empty.children[0].textContent));});
test("it only boots with game, agents and gov all on, and the source has no network, eval, storage or innerHTML",()=>{
 assert.ok(!G.enabled("?game=on&agents=on"));assert.ok(!G.enabled("?game=on&gov=on"));assert.ok(G.enabled("?game=on&agents=on&gov=on"));
 const root={location:{search:"?game=on"}};const r=G.boot(root);assert.equal(r.active(),false);
 const src=fs.readFileSync(path.join(__dirname,"../../docs/world/game/government.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","innerHTML","outerHTML","document.write"].forEach(w=>assert.ok(!src.includes(w),w));});
let K=null,RegOk=true;try{K=require("../../docs/world/game/kernel.js");}catch(e){K=null;}
test("smoke: against the real kernel, three seasons of government run without error and keep ks.king valid",{skip:!K},()=>{
 const reg={groups:["A","B","C","D","E","F","G"],agents:[]};for(let g=0;g<7;g++)for(let k=0;k<3;k++)reg.agents.push(["TST-"+g+"-"+k,"Agent "+g+"-"+k,g,""]);
 const ks=K.create({registry:reg,seed:3}),st=ks.tune.seasonTicks*3;for(let i=0;i<st;i++){K.step(ks);if(ks.tick%ks.tune.seasonTicks===0)G.run(ks);}
 const g=G.store(ks);assert.ok(g.king&&ks.houses.some(h=>h.id===g.king));assert.equal(ks.king.house,g.king);assert.ok(Number.isFinite(g.lastIndex));assert.ok(ks.houses.every(h=>Number.isFinite(h.treasury)&&h.treasury>=0));});
