const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),os=require("os"),path=require("path"),vm=require("node:vm");
const S=require("./patch_v2_select.js"),ROOT=path.join(__dirname,"..",".."),W=path.join(ROOT,"docs","world");
const P=require(path.join(W,"pick.js")),Mx=require(path.join(W,"math.js")),Cam=require(path.join(W,"camera.js")),Lay=require(path.join(W,"layout.js")),Model=require(path.join(W,"model.js")),Geo=require(path.join(W,"primitives.js")),CityApi=require(path.join(W,"cityapi.js"));
const BOOT=path.join(W,"boot.js"),CRX=path.join(ROOT,"docs","city-agents.js"),SEL=path.join(W,"game","select.js");
function patched(i){const f=S.FILES[i],r=S.apply(fs.readFileSync(path.join(ROOT,f.rel),"utf8"),f);assert.ok(r.ok,r.reason);return r.text;}
const KEYS=["warlab","commercial","research","infra","web","proto","civic"],TYPES=["repo","module","product","site","doc"];
function nodes(){const out=[];let i=0;KEYS.forEach(d=>{for(let k=0;k<5;k++){out.push({id:d+"-"+k,name:d+" "+k,type:TYPES[(i++)%TYPES.length],d:d});});return out;}
function el(tag){return {tag:tag,style:{},children:[],listeners:{},attrs:{},textContent:"",tabIndex:0,width:800,height:600,clientWidth:800,clientHeight:600,parentNode:null,
 addEventListener(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f);},setAttribute(k,v){this.attrs[k]=v;},appendChild(c){c.parentNode=this;this.children.push(c);return c;},insertBefore(c){c.parentNode=this;this.children.push(c);return c;},
 setPointerCapture(){},removeChild(){},getBoundingClientRect(){return {left:0,top:0,width:800,height:600};}};}
function harness(opts){opts=opts||{};
 const clock={now:0},dyn={L:null},scripts=[],crx=[],gs=[],stage=el("div"),old=el("canvas"),oldLabels=el("div"),live=el("div"),loop={f:null};
 const doc={readyState:"complete",head:el("head"),documentElement:el("html"),getElementById:id=>({stage:stage,city:old,labels:oldLabels,live:live})[id]||null,
  createElement:t=>{const e=el(t);if(t==="script")scripts.push(e);return e;},addEventListener(){},querySelector(){return null;}};
 const api=CityApi.create();
 const ctx={location:{search:"?world=on"},document:doc,console:{warn(){}},performance:{now:()=>clock.now},WorldGeo:Geo,WorldMath:Mx,WorldShaders:{},WorldLayout:Lay,WorldModel:Model,WorldCamera:Cam,
  WorldRecipes:{buildStatic(){return null;}},WorldRenderer:{create(){return {ok:true,resize(){},setStatic(){},setDynamic(T,L){dyn.L=L;},draw(){},stats(){return {};}};}},WorldCityAPI:{instance:api},
  requestAnimationFrame(f){loop.f=f;},addEventListener(){},setTimeout(){return 0;},devicePixelRatio:1,NODES:nodes(),DISTRICTS:KEYS.map(k=>({id:k,name:k,color:"#336699"}))};
 if(opts.pick!==false)ctx.WorldPick=P;
 if(opts.crx!==false)ctx.__crx={selectNode(id){crx.push(id);return true;}};
 if(opts.game!==false)ctx.__gameSelect={click(x,y){gs.push(["click",x,y]);},select(v){gs.push(["select",v]);}};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(patched(0),ctx,{filename:"boot.patched.js"});
 const cv=stage.children.find(c=>c.id==="world");
 function fire(type,ev){(cv.listeners[type]||[]).slice().forEach(f=>f(Object.assign({pointerId:1,button:0,shiftKey:false,isPrimary:true,preventDefault(){}},ev)));}
 function click(x,y,ms){fire("pointerdown",{clientX:x,clientY:y});clock.now+=(ms||80);fire("pointerup",{clientX:x,clientY:y});}
 function frame(ms){clock.now+=ms;loop.f(clock.now);}
 return {ctx:ctx,cv:cv,fire:fire,click:click,frame:frame,clock:clock,dyn:dyn,crx:crx,gs:gs,scripts:scripts,api:api,world:ctx.__world};}
function screenOf(h,o){const mt=Cam.matrices(h.world.camera(),800/600),p=Mx.xf(mt.vp,o.x,o.topY*.5,o.z,1);return [(p[0]/p[3]*.5+.5)*800,(1-(p[1]/p[3]*.5+.5))*600];}
function selfHit(h){const mt=Cam.matrices(h.world.camera(),800/600),boxes=h.world.model.pickBoxes();
 return h.world.model.objects().find(o=>{const s=screenOf(h,o),r=P.ray(Mx,mt.ivp,mt.eye,s[0]/800*2-1,1-s[1]/600*2),hit=P.pick(boxes,r);return hit&&hit.id===o.id;});}
test("all three real files take the patch, a second run changes nothing, and --check writes nothing",()=>{
 const a=[BOOT,CRX,SEL].map(f=>fs.readFileSync(f,"utf8"));
 if(a.every(t=>t.indexOf(S.MARK)>=0)){const again=S.applyAll(ROOT);assert.equal(again.ok,true);assert.equal(again.would,false);return;}
 const chk=S.applyAll(ROOT,true);assert.ok(chk.ok,chk.reason);assert.equal(chk.wrote,false);[BOOT,CRX,SEL].forEach((f,i)=>assert.equal(fs.readFileSync(f,"utf8"),a[i]));
 S.FILES.forEach((f,i)=>{const r=S.apply(a[i],f);assert.ok(r.ok&&r.changed,r.reason);assert.doesNotThrow(()=>new Function(r.text));assert.equal(S.apply(r.text,f).changed,false);});
 const b=S.apply(a[0],S.FILES[0]).text;assert.ok(b.indexOf("click-select.")<0&&b.indexOf("Click a building to select it.")>0);assert.ok(b.indexOf("WorldPick")>0);});
test("a missing pick.js or a missing or duplicated anchor refuses the whole patch and writes nothing",()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"v2s-"));fs.mkdirSync(path.join(tmp,"docs","world","game"),{recursive:true});
 const good=fs.readFileSync(BOOT,"utf8");fs.writeFileSync(path.join(tmp,"docs","world","boot.js"),good);fs.writeFileSync(path.join(tmp,"docs","city-agents.js"),fs.readFileSync(CRX,"utf8"));fs.writeFileSync(path.join(tmp,"docs","world","game","select.js"),"var x=1;");
 let res=S.applyAll(tmp);assert.equal(res.ok,false);assert.match(res.reason,/pick\.js is missing/);
 fs.copyFileSync(path.join(W,"pick.js"),path.join(tmp,"docs","world","pick.js"));res=S.applyAll(tmp);assert.equal(res.ok,false);assert.match(res.reason,/select\.js: anchor not found/);assert.equal(fs.readFileSync(path.join(tmp,"docs","world","boot.js"),"utf8"),good,"nothing written");
 const dup=S.FILES[1].edits[0].find;const r2=S.apply("a"+dup+"b"+dup,S.FILES[1]);assert.equal(r2.ok,false);assert.match(r2.reason,/found 2 times/);});
test("selectNode calls the classic select() on the node with that id and says whether it found one",()=>{
 const r=new Function("var NODES=[{id:'a'},{id:'b'}],log=[];function select(o){log.push(o.id);}var o={"+S.SELECT_NODE+"};return {o:o,log:log};")();
 assert.equal(r.o.selectNode("b"),true);assert.equal(r.o.selectNode("nope"),false);assert.deepEqual(r.log,["b"]);});
test("select.js: __gameSelect gains click(), wired to the controller's click",()=>{
 const t=patched(2);const calls=[];const root={document:{},CityAPI:{onFrame(){}},location:{search:"?game=on"}};
 const ctrl={frame(){},selection(){},select(){},click(x,y){calls.push([x,y]);}};
 vm.runInNewContext(t.replace("ctrl=create(root);","ctrl=CTRL;").replace(/\}\)\(\);\s*$/,"})();"),{CTRL:ctrl,window:root,self:root,create:()=>ctrl,boot:undefined});
 const body=t.slice(t.indexOf("root.__gameSelect="));assert.match(body,/click:ctrl\.click\}/);});
test("boot.js: a tap on a building flies there, opens the classic panel for it, clears the game card and outlines it on the next frame",()=>{
 const h=harness(),o=selfHit(h);assert.ok(o,"a building that picks itself exists");h.frame(100);assert.equal(h.dyn.L.length,0,"no outline before a selection");
 const s=screenOf(h,o);h.click(s[0],s[1]);
 assert.deepEqual(h.crx,[o.id]);assert.deepEqual(h.gs,[["select",null]]);
 h.frame(100);assert.equal(h.dyn.L.length,144,"12 edges of the outline are drawn");
 h.frame(900);assert.ok(Math.abs(h.world.camera().tx-o.x)<1e-6&&Math.abs(h.world.camera().tz-o.z)<1e-6,"the camera ended on the building");});
test("boot.js: a tap on empty sky selects nothing, clears the outline and goes to the game's click-select",()=>{
 const h=harness(),o=selfHit(h),s=screenOf(h,o);h.click(s[0],s[1]);h.frame(100);assert.equal(h.dyn.L.length,144);
 h.click(400,1);assert.deepEqual(h.crx,[o.id],"no new classic selection");assert.deepEqual(h.gs,[["select",null],["click",400,1]]);h.frame(100);assert.equal(h.dyn.L.length,0,"outline gone");});
test("boot.js: drags, long presses, shift-clicks and right-clicks do not select",()=>{
 const h=harness(),o=selfHit(h),s=screenOf(h,o);
 h.fire("pointerdown",{clientX:s[0],clientY:s[1]});h.fire("pointermove",{clientX:s[0]+30,clientY:s[1]});h.fire("pointerup",{clientX:s[0]+30,clientY:s[1]});
 h.click(s[0],s[1],700);
 h.fire("pointerdown",{clientX:s[0],clientY:s[1],shiftKey:true});h.fire("pointerup",{clientX:s[0],clientY:s[1],shiftKey:true});
 h.fire("pointerdown",{clientX:s[0],clientY:s[1],button:2});h.fire("pointerup",{clientX:s[0],clientY:s[1],button:2});
 assert.deepEqual(h.crx,[]);assert.deepEqual(h.gs,[]);
 const o2=selfHit(h),s2=screenOf(h,o2);h.click(s2[0],s2[1]);assert.deepEqual(h.crx,[o2.id],"a clean tap still works afterwards (the drag moved the camera, so the target is re-found)");});
test("boot.js: a second finger cancels the tap",()=>{
 const h=harness(),o=selfHit(h),s=screenOf(h,o);
 h.fire("pointerdown",{pointerId:1,clientX:s[0],clientY:s[1]});h.fire("pointerdown",{pointerId:2,clientX:s[0]+40,clientY:s[1]});
 h.fire("pointerup",{pointerId:2,clientX:s[0]+40,clientY:s[1]});h.fire("pointerup",{pointerId:1,clientX:s[0],clientY:s[1]});
 assert.deepEqual(h.crx,[]);});
test("boot.js: with no __crx and no game select the tap still flies and outlines, and nothing throws",()=>{
 const h=harness({crx:false,game:false}),o=selfHit(h),s=screenOf(h,o);assert.doesNotThrow(()=>{h.click(s[0],s[1]);h.frame(100);h.click(400,1);});});
test("boot.js: loads world/pick.js itself when the page has not, and an early tap before it loads does nothing",()=>{
 const h=harness({pick:false});assert.equal(h.scripts.length,1);assert.equal(h.scripts[0].src,"world/pick.js");
 h.click(400,300);assert.deepEqual(h.crx,[]);assert.deepEqual(h.gs,[]);
 h.ctx.WorldPick=P;const o=selfHit(h),s=screenOf(h,o);h.click(s[0],s[1]);assert.deepEqual(h.crx,[o.id]);
 assert.equal(harness().scripts.length,0,"no extra script when the page already has it");});
test("the v2 select patch tool uses no network, eval or storage",()=>{const t=fs.readFileSync(path.join(__dirname,"patch_v2_select.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"").replace(/var BLOCK=[\s\S]*?var DBL/,"var DBL");assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|localStorage|sessionStorage/.test(t));});
