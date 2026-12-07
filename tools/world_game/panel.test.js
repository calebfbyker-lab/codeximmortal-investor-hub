"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const PANEL=path.join(__dirname,"../../docs/world/game/panel.js");
const G=require("../../docs/world/game/kernel.js"),T=require("../../docs/world/game/tuning.js"),REG=require("../../docs/crx-agents.json");
function node(tag){const n={tag:tag,children:[],attrs:{},style:{},handlers:{},_text:"",parent:null,id:"",title:"",type:"",
 get firstChild(){return n.children[0]||null;},appendChild(c){n.children.push(c);c.parent=n;return c;},removeChild(c){n.children.splice(n.children.indexOf(c),1);return c;},
 setAttribute(k,v){n.attrs[k]=v;},addEventListener(t,f){(n.handlers[t]=n.handlers[t]||[]).push(f);},
 set textContent(v){n._text=String(v);},get textContent(){return n._text+n.children.map(c=>c.textContent).join("");}};return n;}
function all(n,out){out=out||[];out.push(n);n.children.forEach(c=>all(c,out));return out;}
function button(root,text){return all(root).find(n=>n.tag==="button"&&n.textContent===text);}
function click(b){assert.ok(b,"button exists");b.handlers.click.forEach(f=>f({}));}
async function boot(search,fetchImpl){
  const host=node("section"),timers=[],fetched=[],body=node("body");
  global.window=global;global.location={search:search};
  global.document={readyState:"complete",hidden:false,body:body,createElement:node,getElementById:id=>id==="city-section"?host:null,addEventListener(){}};
  global.fetch=fetchImpl||function(u){fetched.push(u);return Promise.resolve({ok:true,json:()=>Promise.resolve(REG)});};
  global.setInterval=function(f){timers.push(f);return timers.length;};global.clearInterval=function(){};
  global.WorldGame=G;global.WorldGameTuning=T;delete global.__game;delete global.__game3d;
  delete require.cache[PANEL];require(PANEL);await new Promise(r=>setImmediate(r));
  return {host:host,timers:timers,fetched:fetched,body:body};}

test("the panel does nothing without ?game=on",async function(){const e=await boot("?world=on");assert.equal(e.host.children.length,0);assert.equal(e.fetched.length,0);});
test("with ?game=on it adds one labeled panel with the banner and the simulation-score note",async function(){
  const e=await boot("?game=on&gseed=3");assert.equal(e.host.children.length,1);const sec=e.host.children[0];assert.equal(sec.id,"game-panel");
  const text=sec.textContent;assert.ok(text.includes(G.BANNER));assert.ok(text.includes("simulation score, not money"));assert.ok(text.includes("illustration"));
  assert.deepEqual(e.fetched,["crx-agents.json"]);assert.equal(global.__game.state().seed,3);
  assert.equal(all(sec).filter(n=>n.tag==="tr").length,8);});
test("a failed registry load leaves the page alone",async function(){
  const e=await boot("?game=on",()=>Promise.resolve({ok:false,status:404}));assert.equal(e.host.children.length,0);});
test("play steps the game, pause stops it, and a season step advances the season",async function(){
  const e=await boot("?game=on");const sec=e.host.children[0];click(button(sec,"Play"));assert.equal(e.timers.length,1);
  e.timers[0]();assert.ok(global.__game.state().tick>=2);const t0=global.__game.state().tick;
  click(button(sec,"Pause"));e.timers[0]();assert.equal(global.__game.state().tick,t0);
  const s0=global.__game.state().season;click(button(sec,"Step 1 season"));assert.equal(global.__game.state().season,s0+1);});
test("the steward can certify a tested item, answer a card, grant and revoke war permission, freeze and clear a fault",async function(){
  const e=await boot("?game=on");const sec=e.host.children[0],s=global.__game.state();
  s.items.unshift({born:0,children:0,cls:"drone",depth:1,designer:"SIM-H0-1",dur:10,ev:"simulation",house:"H0",id:"IT-9001",name:"Test Wisp Mk1",origin:"H0",parent:null,readyAt:0,sim:true,st:{strike:3,shield:4,speed:5,upkeep:3},status:"tested",test:{wins:11,eps:18,fit:0.5},tier:1});
  s.cards.unshift({id:"CARD-9001",tick:0,kind:"escalation",c:0.6,stage:4,tag:"space",status:"pending",choice:null,note:"watch more",ev:"simulation",sim:true});
  s.houses[2].fault=true;global.__game.render();
  const before=s.stats.certified;click(button(sec,"Certify"));assert.equal(s.stats.certified,before+1);
  click(button(sec,"Hold"));
  click(button(sec,"Grant 2 wars, 1 season, restrictive"));assert.ok(s.delegation);assert.ok(sec.textContent.includes("War permission"));
  click(button(sec,"Revoke"));assert.equal(s.delegation,null);
  click(button(sec,"trade: running, click to freeze"));assert.equal(s.freeze.trade,true);
  click(button(sec,"Clear fault"));assert.equal(s.houses[2].fault,false);});
test("each house row has a Fly button that asks the 3D layer to fly to that house",async function(){
  const e=await boot("?game=on");const sec=e.host.children[0];let got=null;global.__game3d={flyTo:function(id){got=id;return true;}};
  const fly=all(sec).filter(n=>n.tag==="button"&&n.textContent==="Fly");assert.equal(fly.length,7);
  click(fly[2]);assert.equal(got,global.__game.state().houses[2].id);
  const again=all(sec).filter(n=>n.tag==="button"&&n.textContent==="Fly");click(again[5]);assert.equal(got,global.__game.state().houses[5].id);
  delete global.__game3d;});
test("the Fly button does nothing harmful when the 3D layer is missing",async function(){
  const e=await boot("?game=on");const sec=e.host.children[0];const fly=all(sec).filter(n=>n.tag==="button"&&n.textContent==="Fly");assert.equal(fly.length,7);
  click(fly[0]);assert.equal(all(sec).filter(n=>n.tag==="tr").length,8);});
test("it loads the 3D drawing script whenever the panel starts",async function(){
  const on=await boot("?game=on");assert.equal(on.body.children.length,1);assert.equal(on.body.children[0].tag,"script");assert.equal(on.body.children[0].src,"world/game/city3d.js");});
test("restart builds a fresh game from the same seed",async function(){
  const e=await boot("?game=on&gseed=5");const sec=e.host.children[0];click(button(sec,"Step 10 ticks"));click(button(sec,"Restart"));assert.equal(global.__game.state().tick,0);assert.equal(global.__game.state().seed,5);});
test("the panel source uses no innerHTML, eval, storage or other network calls",function(){
  const src=fs.readFileSync(PANEL,"utf8").replace(/\/\*[\s\S]*?\*\//,"");
  ["innerHTML","outerHTML","eval(","new Function","localStorage","sessionStorage","XMLHttpRequest","document.cookie","document.write"].forEach(w=>assert.ok(!src.includes(w),w));
  assert.equal((src.match(/fetch\(/g)||[]).length,1);});
