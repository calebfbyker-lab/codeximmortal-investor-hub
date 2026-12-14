"use strict";
const test=require("node:test"),assert=require("node:assert"),path=require("path");
const PANEL=path.join(__dirname,"../../docs/world/game/panel.js");
const G=require("../../docs/world/game/kernel.js"),T=require("../../docs/world/game/tuning.js"),REG=require("../../docs/crx-agents.json");
function node(tag){const n={tag:tag,children:[],attrs:{},style:{},handlers:{},_text:"",parent:null,id:"",title:"",type:"",src:"",
 get firstChild(){return n.children[0]||null;},appendChild(c){n.children.push(c);c.parent=n;return c;},removeChild(c){n.children.splice(n.children.indexOf(c),1);return c;},
 setAttribute(k,v){n.attrs[k]=v;},addEventListener(t,f){(n.handlers[t]=n.handlers[t]||[]).push(f);},
 set textContent(v){n._text=String(v);},get textContent(){return n._text+n.children.map(c=>c.textContent).join("");}};return n;}
function all(n,out){out=out||[];out.push(n);n.children.forEach(c=>all(c,out));return out;}
function button(root,text){return all(root).find(n=>n.tag==="button"&&n.textContent===text);}
function click(b){assert.ok(b,"button exists");b.handlers.click.forEach(f=>f({}));}
async function boot(search){
  const host=node("section"),timers=[],fetched=[],body=node("body");
  global.window=global;global.location={search:search};
  global.document={readyState:"complete",hidden:false,body:body,createElement:node,getElementById:id=>id==="city-section"?host:null,addEventListener(){}};
  global.fetch=function(u){fetched.push(u);return Promise.resolve({ok:true,json:()=>Promise.resolve(REG)});};
  global.setInterval=function(f){timers.push(f);return timers.length;};global.clearInterval=function(){};
  global.WorldGame=G;global.WorldGameTuning=T;delete global.__game;delete global.__game3d;delete global.LotsKernelBridge;delete global.CityAPI;delete global.LotsCity;
  delete require.cache[PANEL];require(PANEL);await new Promise(r=>setImmediate(r));
  return {host:host,timers:timers,fetched:fetched,body:body};}

test("with the bridge on the panel steps nothing itself and loads the bridge script",async function(){
  const e=await boot("?game=on&bridge=on");const sec=e.host.children[0];
  assert.equal(button(sec,"Play"),undefined);
  assert.equal(button(sec,"Step 10 ticks"),undefined);
  assert.equal(button(sec,"Step 1 season"),undefined);
  assert.ok(sec.textContent.includes("Bridge on"));
  assert.equal(e.body.children.length,2);
  assert.equal(e.body.children[0].src,"world/game/city3d.js");
  assert.equal(e.body.children[1].src,"world/game/bridge.js");
  assert.equal(e.timers.length,1);
  e.timers[0]();
  assert.equal(global.__game.state().tick,0);});
test("saved games are not touched while the bridge is on",async function(){
  let asked=0;
  global.WorldGamePersist={session:function(){asked++;return null;}};
  const e=await boot("?game=on&bridge=on");const sec=e.host.children[0];
  assert.equal(asked,0);
  assert.equal(button(sec,"Save now"),undefined);
  assert.equal(button(sec,"Forget saved game"),undefined);
  delete global.WorldGamePersist;});
test("restart hands a fresh kernel to the bridge and restarts the Lots game",async function(){
  const e=await boot("?game=on&bridge=on");const sec=e.host.children[0];
  const installs=[],offs=[];let lots=0;
  global.LotsKernelBridge={install:function(root,opts){installs.push(opts.getKernel());return {ok:true};}};
  global.CityAPI={off:function(name){offs.push(name);}};
  global.LotsCity={newGame:function(seed){lots++;assert.equal(seed,7);}};
  click(button(sec,"Restart"));
  assert.equal(installs.length,1);
  assert.equal(installs[0].Kernel,G);
  assert.equal(installs[0].ks.tick,0);
  assert.equal(installs[0].ks,global.__game.state());
  assert.deepEqual(offs,["lots-kernel-bridge"]);
  assert.equal(lots,1);
  delete global.LotsKernelBridge;delete global.CityAPI;delete global.LotsCity;});
