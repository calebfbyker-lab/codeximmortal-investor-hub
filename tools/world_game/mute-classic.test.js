const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path"),vm=require("node:vm");
const ROOT=path.join(__dirname,"..",".."),W=path.join(ROOT,"docs","world");
const Mx=require(path.join(W,"math.js")),Cam=require(path.join(W,"camera.js")),Lay=require(path.join(W,"layout.js")),Model=require(path.join(W,"model.js")),Geo=require(path.join(W,"primitives.js")),CityApi=require(path.join(W,"cityapi.js"));
const BOOT=fs.readFileSync(path.join(W,"boot.js"),"utf8");
const KEYS=["warlab","commercial","research","infra","web","proto","civic"],TYPES=["repo","module","product","site","doc"];
function nodes(){const out=[];let i=0;KEYS.forEach(d=>{for(let k=0;k<5;k++)out.push({id:d+"-"+k,name:d+" "+k,type:TYPES[(i++)%TYPES.length],d:d});});return out;}
function el(tag){return {tag:tag,style:{},children:[],listeners:{},attrs:{},textContent:"",tabIndex:0,width:800,height:600,clientWidth:800,clientHeight:600,parentNode:null,
 addEventListener(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f);},setAttribute(k,v){this.attrs[k]=v;},appendChild(c){c.parentNode=this;this.children.push(c);return c;},insertBefore(c){c.parentNode=this;this.children.push(c);return c;},
 setPointerCapture(){},removeChild(c){const i=this.children.indexOf(c);if(i>=0)this.children.splice(i,1);c.parentNode=null;},getBoundingClientRect(){return {left:0,top:0,width:800,height:600};}};}
function harness(o){o=o||{};const events=[],calls={classic:0,world:0},stage=el("div"),old=el("canvas"),oldLabels=el("div"),loop={f:null},api=CityApi.create();
 function GL(kind){const m={drawArrays(){calls[kind]++;},drawElements(){calls[kind]++;}};return o.protoGL?Object.create(m):Object.assign({kind:kind},m);}
 const classicGL=GL("classic"),worldGL=GL("world");
 function HC(){}HC.prototype.getContext=function(t){return this.id==="city"?classicGL:worldGL;};
 const origGetContext=HC.prototype.getContext;
 function canvas(){const c=el("canvas");Object.setPrototypeOf(c,HC.prototype);return c;}
 Object.setPrototypeOf(old,HC.prototype);old.id="city";
 const doc={readyState:"complete",head:el("head"),documentElement:el("html"),getElementById:id=>({stage:stage,city:old,labels:oldLabels})[id]||null,createElement:t=>t==="canvas"?canvas():el(t),addEventListener(){},querySelector(){return null;}};
 const ctx={location:{search:o.search!==undefined?o.search:"?world=on"},document:doc,console:{warn(){}},performance:{now:()=>0},WorldGeo:Geo,WorldMath:Mx,WorldShaders:{},WorldLayout:Lay,WorldModel:Model,WorldCamera:Cam,
  WorldRecipes:{buildStatic(){return null;}},WorldRenderer:{create(){return {ok:true,resize(){},setStatic(){},setDynamic(){},draw(){},stats(){return {};}};}},WorldCityAPI:{instance:api},
  requestAnimationFrame(f){loop.f=f;},addEventListener(){},dispatchEvent(e){events.push(e.type);return true;},Event:function(type){this.type=type;},setTimeout(){return 0;},devicePixelRatio:1,NODES:nodes(),DISTRICTS:KEYS.map(k=>({id:k,name:k,color:"#336699"}))};
 if(o.noCanvasClass!==true)ctx.HTMLCanvasElement=HC;
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(BOOT,ctx,{filename:"boot.js"});
 const toggle=stage.children.find(c=>c.id==="world-toggle");
 return {ctx:ctx,old:old,classicGL:classicGL,worldGL:worldGL,calls:calls,events:events,HC:HC,origGetContext:origGetContext,world:ctx.__world,toggle:toggle,click(){toggle.listeners.click.forEach(f=>f({}));}};}
test("when city.js asks for its context after v2 started, the classic draw calls become no-ops",()=>{
 const h=harness();assert.equal(h.world.muted(),false,"nothing to mute yet");
 const gl=h.old.getContext("webgl",{antialias:true,alpha:false});assert.equal(gl,h.classicGL,"city.js still gets its own context");
 assert.equal(h.world.muted(),true);gl.drawArrays();gl.drawElements();assert.equal(h.calls.classic,0);});
test("the world canvas context is never touched, and the wrapper removes itself after the classic context is seen",()=>{
 const h=harness();h.old.getContext("webgl");assert.equal(h.HC.prototype.getContext,h.origGetContext,"prototype restored");
 const w=el("canvas");Object.setPrototypeOf(w,h.HC.prototype);const g=w.getContext("webgl");g.drawArrays();assert.equal(h.calls.world,1);});
test("a context for another canvas does not count as the classic one",()=>{
 const h=harness();const other=el("canvas");Object.setPrototypeOf(other,h.HC.prototype);other.id="x";other.getContext("webgl");
 assert.equal(h.world.muted(),false);assert.notEqual(h.HC.prototype.getContext,h.origGetContext,"still waiting for the classic canvas");});
test("switching to the classic view restores its draw calls and sends a resize, and switching back mutes again",()=>{
 const h=harness();const gl=h.old.getContext("webgl");h.click();
 assert.equal(h.world.on(),false);assert.equal(h.world.muted(),false);gl.drawArrays();assert.equal(h.calls.classic,1);assert.ok(h.events.indexOf("resize")>=0,"classic told to size and repaint");
 h.click();assert.equal(h.world.muted(),true);gl.drawArrays();assert.equal(h.calls.classic,1,"muted again");});
test("without ?world=on boot does nothing: the prototype is untouched",()=>{
 const h=harness({search:""});assert.equal(h.HC.prototype.getContext,h.origGetContext);assert.equal(h.world,undefined);});
test("a page with no HTMLCanvasElement still boots, and nothing is muted",()=>{
 const h=harness({noCanvasClass:true});assert.equal(typeof h.world.muted,"function");assert.equal(h.world.muted(),false);});
test("it also works when the draw methods live on the prototype, as in a real browser context",()=>{
 const h=harness({protoGL:true});const gl=h.old.getContext("webgl");gl.drawArrays();assert.equal(h.calls.classic,0);
 h.click();gl.drawArrays();gl.drawElements();assert.equal(h.calls.classic,2,"restored by removing the override");assert.ok(!Object.prototype.hasOwnProperty.call(gl,"drawArrays"));
 h.click();gl.drawArrays();assert.equal(h.calls.classic,2);});
