"use strict";
const test=require("node:test"),assert=require("node:assert"),path=require("path");
const PANEL=path.join(__dirname,"../../docs/world/game/panel.js");
const G=require("../../docs/world/game/kernel.js"),T=require("../../docs/world/game/tuning.js"),REG=require("../../docs/crx-agents.json");
function node(tag){const n={tag:tag,children:[],attrs:{},style:{},handlers:{},_text:"",parent:null,id:"",title":"",type":"",
 get firstChild(){return n.children[0]||null;},appendChild(c){n.children.push(c);c.parent=n;return c;},removeChild(c){n.children.splice(n.children.indexOf(c),1);return c;},
 setAttribute(k,v){n.attrs[k]=v;},addEventListener(t,f){(n.handlers[t]=n.handlers[t]||[]).push(f);},
 set textContent(v){n._text=String(v);},get textContent(){return n._text+n.children.map(c=>c.textContent).join("");}};return n;}
function all(n,out){out=out||[];out.push(n);n.children.forEach(c=>all(c,out));return out;}
async function boot(search){
  const host=node("section"),timers=[],body=node("body");
  global.window=global;global.location={search:search};
  global.document={readyState:"complete",hidden:false,body:body,createElement:node,getElementById:id=>id==="city-section"?host:null,addEventListener(){}};
  global.fetch=function(u){return Promise.resolve({ok:true,json:()=>Promise.resolve(REG)});};
  global.setInterval=function(f){timers.push(f);return timers.length;};global.clearInterval=function(){};
  global.WorldGame=G;global.WorldGameTuning=T;delete global.__game;delete global.__game3d;
  delete require.cache[PANEL];require(PANEL);await new Promise(r=>setImmediate(r));
  return {host:host,timers:timers,body:body};}
test("clicking a house row selects it and asks the 3D layer to fly there",async function(){
  const e=await boot("?game=on");const sec=e.host.children[0];
  let got=null;global.__game3d={select:function(id){got=id;},flyTo:function(){return true;}};
  const rows=all(sec).filter(n=>n.tag==="tr");assert.equal(rows.length,8);
  rows[1].handlers.click.forEach(f=>f({}));
  assert.equal(got,global.__game.state().houses[0].id);
  assert.equal(typeof global.__game.select,"function");
  global.__game.select("H3");
  const again=all(sec).filter(n=>n.tag==="tr");
  assert.equal(again[4].style.background,"#f0eaff");
  delete global.__game3d;});
test("selection without the 3D layer still highlights the row",async function(){
  const e=await boot("?game=on");const sec=e.host.children[0];
  const rows=all(sec).filter(n=>n.tag==="tr");assert.equal(rows.length,8);
  rows[2].handlers.click.forEach(f=>f({}));
  assert.equal(all(sec).filter(n=>n.tag==="tr")[2].style.background,"#f0eaff");});
