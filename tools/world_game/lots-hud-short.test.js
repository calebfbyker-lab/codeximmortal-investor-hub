"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const Sim=require("../../docs/world/lots/sim.js"),Layer=require("../../docs/world/lots/layer.js"),Hud=require("../../docs/world/lots/ui/hud.js");
function El(tag){this.tag=tag;this.style={};this.children=[];this.listeners={};this.attrs={};this.textContent="";this.parentNode=null;this.className="";}
El.prototype.appendChild=function(c){c.parentNode=this;this.children.push(c);return c;};
El.prototype.removeChild=function(c){const i=this.children.indexOf(c);if(i>=0)this.children.splice(i,1);c.parentNode=null;return c;};
El.prototype.addEventListener=function(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f);};
El.prototype.setAttribute=function(k,v){this.attrs[k]=String(v);};El.prototype.getAttribute=function(k){return k in this.attrs?this.attrs[k]:null;};El.prototype.removeAttribute=function(k){delete this.attrs[k];};
El.prototype.getBoundingClientRect=function(){return {left:0,top:0};};
function mount(w,h){const stage=new El("div"),canvas=new El("canvas"),doc={createElement:t=>new El(t),createElementNS:(ns,t)=>new El(t),getElementById:id=>id==="stage"?stage:id==="city"?canvas:null,addEventListener:()=>{}};
 stage.clientWidth=w;stage.clientHeight=h;const layer=Layer.create({api:null});layer.hud=Layer.createHud(layer,doc,stage);
 const ctl=Hud.mount({LotsCity:layer,document:doc,CityAPI:null,setInterval:null},{now:()=>1000,reducedMotion:false,width:w,height:h});return ctl;}
const px=s=>Number(String(s).replace("px",""));
test("on short windows the portrait rail never runs under the sim card and keeps at least 48 px",()=>{
 [480,520,560,600,640,720].forEach(h=>{const c=mount(1100,h),r=c.nodes.rail.style,k=c.nodes.simcard.style,bottom=px(r.top)+px(r.height);
  assert.ok(bottom<=px(k.top)-8+1,"height "+h+": rail bottom "+bottom+" card top "+px(k.top));assert.ok(px(r.height)>=48,"height "+h+": rail too short");c.stop();});});
test("on a tall window the rail is not clamped and does not scroll",()=>{
 const c=mount(1280,720);assert.equal(c.nodes.rail.style.overflowY,"hidden");assert.ok(px(c.nodes.rail.style.height)>=250);c.stop();});
test("on a short window the rail scrolls, so every sim stays reachable",()=>{
 const c=mount(1100,520);assert.equal(c.nodes.rail.style.overflowY,"auto");assert.equal(c.nodes.rail.children.length,14);c.stop();});
test("tokens.css hides the page's own chips that clash with the HUD, moves Quality, and keeps the exit link visible",()=>{
 const css=fs.readFileSync(path.join(__dirname,"../../docs/world/lots/ui/tokens.css"),"utf8");
 assert.ok(/body:has\(#lots-hud\) #lens[\s\S]*display:none!important/.test(css));assert.ok(/body:has\(#lots-hud\) #home/.test(css)&&/body:has\(#lots-hud\) #stage \.hint/.test(css));
 assert.ok(/body:has\(#lots-hud\) #quality\{[^}]*top:48px/.test(css));assert.ok(/body:has\(#lots-hud\) #game-launch\{[^}]*top:48px/.test(css));assert.ok(!/#game-launch\{[^}]*display:none/.test(css));});
test("the kernel's floating house chips are hidden while the HUD is up, and its chip layer carries the class the rule targets",()=>{
 const css=fs.readFileSync(path.join(__dirname,"../../docs/world/lots/ui/tokens.css"),"utf8"),c3=fs.readFileSync(path.join(__dirname,"../../docs/world/game/city3d.js"),"utf8");
 assert.ok(/body:has\(#lots-hud\) \.game3d-chips\{[^}]*display:none!important/.test(css));assert.ok(c3.includes('l.className="game3d-chips"'),"city3d does not mark its chip layer");});
