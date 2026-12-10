"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path");
const U=require("../../docs/world/lots/ui/ui-core.js");
const css=fs.readFileSync(path.join(__dirname,"../../docs/world/lots/ui/tokens.css"),"utf8");
const tok=(function(){const m={};css.replace(/--([a-z0-9-]+):\s*([^;]+);/g,(_,k,v)=>{m[k]=v.trim();});return m;})();
const VIEWS=[[1024,640],[1280,720],[1920,1080]],FULL={selected:"S0",toasts:2,panel:"build",diag:true};
function clock(){let t=1000;return {now:()=>t,advance:ms=>{t+=ms;}};}
test("the HUD registry is valid and the persistent core stays within five elements",()=>{
 assert.deepEqual(U.validate(),[]);const p=U.ELEMENTS.filter(e=>e.tier==="P");assert.ok(p.length<=U.MAX_PERSISTENT&&p.length>=4,"persistent "+p.length);
 assert.ok(U.validate([{id:"a",tier:"P",anchor:"nowhere"}]).some(s=>/unknown anchor/.test(s)));
 const six=[1,2,3,4,5,6].map(i=>({id:"p"+i,tier:"P",anchor:"top-left"}));assert.ok(U.validate(six).some(s=>/persistent core has 6/.test(s)));
 assert.ok(U.validate([{id:"c",tier:"C",anchor:"top-left"}]).some(s=>/no show rule/.test(s)));});
test("visibility rules: persistent always, contextual only with a selection, ambient with toasts, drawers by name",()=>{
 const v=(id,s)=>U.visible(U.ELEMENTS.find(e=>e.id===id),s);
 assert.ok(v("clock",{})&&v("badge",{})&&v("rail",{}));assert.ok(!v("simcard",{})&&v("simcard",{selected:"S3"})&&v("ctxbar",{selected:"S3"}));
 assert.ok(!v("toasts",{toasts:0})&&v("toasts",{toasts:1}));assert.ok(!v("build",{})&&v("build",{panel:"build"})&&!v("build",{panel:"details"})&&v("details",{panel:"details"}));
 assert.ok(!v("diag",{})&&v("diag",{diag:true}));});
test("the persistent core with nothing selected is exactly five elements and leaves the centre clear at every size",()=>{
 [[800,600],...VIEWS].forEach(([w,h])=>{const L=U.layout(w,h,{}),ids=Object.keys(L.rects);assert.equal(ids.length,5,w+"x"+h);
  const c=U.centerZone(w,h);ids.forEach(id=>assert.ok(!U.intersects(L.rects[id],c),id+" blocks the centre at "+w+"x"+h));});});
test("selecting a sim adds the card and context bar without overlap or blocking the centre, full and compact",()=>{
 [[800,600],...VIEWS].forEach(([w,h])=>{const L=U.layout(w,h,{selected:"S0"}),ids=Object.keys(L.rects),c=U.centerZone(w,h);assert.equal(ids.length,7);
  assert.equal(L.mode,w<1024?"compact":"full");
  ids.forEach(a=>{assert.ok(!U.intersects(L.rects[a],c),a+" blocks the centre at "+w+"x"+h);
   assert.ok(L.rects[a].x>=0&&L.rects[a].y>=0&&L.rects[a].x+L.rects[a].w<=w&&L.rects[a].y+L.rects[a].h<=h,a+" is off screen at "+w+"x"+h);
   ids.forEach(b=>{if(a<b)assert.ok(!U.intersects(L.rects[a],L.rects[b]),a+" overlaps "+b+" at "+w+"x"+h);});});});});
test("with a drawer, toasts and diagnostics open nothing overlaps at desktop sizes, and the drawer yields the top bar and the context bar",()=>{
 VIEWS.forEach(([w,h])=>{const L=U.layout(w,h,FULL),ids=Object.keys(L.rects);assert.equal(ids.length,10);
  ids.forEach(a=>ids.forEach(b=>{if(a<b)assert.ok(!U.intersects(L.rects[a],L.rects[b]),a+" overlaps "+b+" at "+w+"x"+h);}));
  const d=L.rects.build;assert.ok(d.y>=L.rects.score.y+L.rects.score.h&&d.y+d.h<=L.rects.ctxbar.y,"drawer fits between the bars");});});
test("a modal settings panel is centred and only one drawer shows at a time",()=>{
 const L=U.layout(1280,720,{panel:"settings"}),s=L.rects.settings;assert.equal(s.x+s.w/2,640);assert.equal(s.y+s.h/2,360);assert.ok(!L.rects.build&&!L.rects.details);});
test("radial menu places items on a ring, starts at twelve o'clock, and clamps the ring inside the screen",()=>{
 const r=U.radial(4,{cx:640,cy:360,vw:1280,vh:720});assert.equal(r.mode,"radial");assert.equal(r.items.length,4);
 assert.ok(Math.abs(r.items[0].x-640)<1e-9&&Math.abs(r.items[0].y-(360-84))<1e-9,"first item at the top");
 r.items.forEach(it=>assert.ok(Math.abs(Math.hypot(it.x-640,it.y-360)-84)<1e-9));assert.equal(r.clamped,false);
 const e=U.radial(6,{cx:5,cy:5,vw:1280,vh:720});assert.equal(e.clamped,true);e.items.forEach(it=>assert.ok(it.x-22>=12-1e-9&&it.y-22>=12-1e-9&&it.x+22<=1268+1e-9&&it.y+22<=708+1e-9,"inside"));
 const f=U.radial(5,{cx:1275,cy:715,vw:1280,vh:720});f.items.forEach(it=>assert.ok(it.x+22<=1268+1e-9&&it.y+22<=708+1e-9));});
test("radial menu with more than eight options keeps seven plus a More slice, and falls back to a grid on tiny screens",()=>{
 const r=U.radial(12,{cx:640,cy:360,vw:1280,vh:720});assert.equal(r.count,8);assert.equal(r.total,12);assert.equal(r.overflowFrom,7);assert.equal(r.items.filter(i=>i.more).length,1);assert.ok(r.items[7].more);
 assert.equal(U.radial(5,{cx:100,cy:100,vw:200,vh:200}).mode,"grid");assert.equal(U.radial(0,{vw:800,vh:600}).mode,"none");
 const ok=U.radial(8,{cx:1,cy:1,vw:236,vh:640});assert.equal(ok.mode,"radial");});
test("pointer picking selects the slice by angle, the centre cancels, and far away cancels",()=>{
 const r=U.radial(4,{cx:640,cy:360,vw:1280,vh:720});
 assert.equal(U.pick(r,640,300),0);assert.equal(U.pick(r,700,360),1);assert.equal(U.pick(r,640,420),2);assert.equal(U.pick(r,580,360),3);
 assert.equal(U.pick(r,645,362),-1,"centre cancels");assert.equal(U.pick(r,640,360-84-22*3-5),-1,"far away cancels");assert.equal(U.pick(r,640,360-84-22*3+5),0,"just inside still picks");
 const six=U.radial(6,{cx:640,cy:360,vw:1280,vh:720});assert.equal(U.pick(six,640+70*Math.cos(-Math.PI/6),360+70*Math.sin(-Math.PI/6)),1);
 assert.equal(U.pick({mode:"grid"},1,1),-1);});
test("keys 1 to 8 pick a slice and ignore out-of-range numbers and other keys",()=>{
 assert.equal(U.keyIndex("1",4),0);assert.equal(U.keyIndex("4",4),3);assert.equal(U.keyIndex("5",4),-1);assert.equal(U.keyIndex("9",12),-1);assert.equal(U.keyIndex("x",4),-1);});
test("grid layout wraps by width, keeps tiles on a pixel grid, and arrow keys move without wrapping rows",()=>{
 const g=U.grid(11,{tile:64,gap:8,maxW:320});assert.equal(g.cols,4);assert.equal(g.rows,3);assert.equal(g.w,4*64+3*8);assert.equal(g.cells[5].x,72);assert.equal(g.cells[5].y,72);assert.ok(g.w<=320);
 assert.equal(U.grid(2,{}).cols,2);assert.equal(U.grid(0,{}).rows,0);
 assert.equal(U.navigate(0,"ArrowRight",4,11),1);assert.equal(U.navigate(3,"ArrowRight",4,11),3,"no wrap right");assert.equal(U.navigate(4,"ArrowLeft",4,11),4,"no wrap left");
 assert.equal(U.navigate(1,"ArrowDown",4,11),5);assert.equal(U.navigate(9,"ArrowDown",4,11),9,"no cell below");assert.equal(U.navigate(2,"ArrowUp",4,11),2);assert.equal(U.navigate(2,"x",4,11),2);});
test("feedback: a click walks idle, hover, pressed, pending, success and returns to hover while the pointer is inside",()=>{
 const c=clock(),f=U.createFeedback({now:c.now});assert.equal(f.state(),"idle");
 f.send("pointerenter");assert.equal(f.state(),"hover");assert.equal(f.view().anim,"lift");f.send("pointerdown");assert.equal(f.state(),"pressed");assert.equal(f.view().dur,80);
 f.send("release");assert.equal(f.state(),"pending");assert.equal(f.view().ariaBusy,true);f.send("resolve");assert.equal(f.state(),"success");assert.equal(f.view().sound,"ok");assert.equal(f.view().anim,"pulse");
 c.advance(599);assert.equal(f.tick(c.now()),"success");c.advance(1);assert.equal(f.tick(c.now()),"hover");f.send("pointerleave");assert.equal(f.state(),"idle");});
test("feedback: a rejected action shakes, shows the reason, and settles after its hold",()=>{
 const c=clock(),f=U.createFeedback({now:c.now});f.send("pointerenter");f.send("pointerdown");f.send("reject",{reason:"Not enough cash"});
 const v=f.view();assert.equal(v.state,"rejected");assert.equal(v.reason,"Not enough cash");assert.equal(v.anim,"shake");assert.equal(v.dur,240);assert.equal(v.sound,"no");
 c.advance(899);assert.equal(f.tick(c.now()),"rejected");c.advance(1);assert.equal(f.tick(c.now()),"hover");assert.equal(f.view().reason,null);});
test("feedback: pending shows a spinner only after 400 ms, can be cancelled, and leaving cancels a press",()=>{
 const c=clock(),f=U.createFeedback({now:c.now});f.send("activate");f.send("release");assert.equal(f.view().spinner,false);c.advance(399);assert.equal(f.view(c.now()).spinner,false);c.advance(1);assert.equal(f.view(c.now()).spinner,true);
 f.send("cancel");assert.equal(f.state(),"idle");f.send("pointerenter");f.send("pointerdown");f.send("pointerleave");assert.equal(f.state(),"idle","moving away cancels the press");});
test("feedback: a disabled control explains why when clicked, then goes back to disabled; enabling restores it",()=>{
 const c=clock(),f=U.createFeedback({now:c.now,disabled:true});assert.equal(f.view().ariaDisabled,true);f.send("pointerdown",{reason:"In use"});
 assert.equal(f.state(),"rejected");assert.equal(f.view().reason,"In use");c.advance(900);assert.equal(f.tick(c.now()),"disabled");
 f.send("release");assert.equal(f.state(),"disabled","other events are ignored");f.send("enable");assert.equal(f.state(),"idle");f.send("disable");assert.equal(f.state(),"disabled");});
test("feedback: events that do not apply are ignored, never throw, and never skip a state",()=>{
 const f=U.createFeedback({now:clock().now});["resolve","reject","release","cancel","tick","nonsense"].forEach(e=>{f.send(e);assert.equal(f.state(),"idle");});
 f.send("pointerenter");f.send("resolve");assert.equal(f.state(),"hover","resolve needs a press first");});
test("reduced motion swaps every movement for a colour or opacity change and caps durations at 80 ms",()=>{
 const c=clock(),f=U.createFeedback({now:c.now,reducedMotion:true});const seen=[];
 f.send("pointerenter");seen.push(f.view());f.send("pointerdown");seen.push(f.view());f.send("reject",{reason:"x"});seen.push(f.view());c.advance(900);f.tick(c.now());f.send("pointerdown");f.send("resolve");seen.push(f.view());
 seen.forEach(v=>{assert.ok(["tint","flash","dots","dim","none"].includes(v.anim),v.anim);assert.ok(v.dur<=80,v.dur+" ms");});
 assert.equal(seen[2].anim,"flash");assert.equal(seen[3].anim,"tint");
 Object.keys(U.SPEC).forEach(k=>assert.ok(k in U.REDUCED||U.REDUCED[U.SPEC[k].anim]!==undefined,k));});
test("feedback timings follow the spec: instant press, quick hover, 100 ms budget",()=>{
 assert.ok(U.SPEC.pressed.dur<=100&&U.SPEC.hover.dur<=150&&U.SPEC.success.dur<=250&&U.SPEC.rejected.dur<=300);
 assert.equal(tok["dur-instant"],"80ms");assert.equal(tok["dur-fast"],"120ms");assert.equal(tok["dur-base"],"200ms");assert.equal(tok["dur-shake"],"240ms");});
test("design tokens: colours meet contrast (text 4.5:1, interface parts 3:1) on the dark surfaces",()=>{
 ["c-surface-1","c-surface-2"].forEach(s=>{assert.ok(U.contrast(tok["c-text"],tok[s])>=4.5,"text on "+s);assert.ok(U.contrast(tok["c-text-2"],tok[s])>=4.5,"secondary text on "+s);
  ["c-accent-hi","c-sim","c-good","c-warn","c-bad","c-info"].forEach(k=>assert.ok(U.contrast(tok[k],tok[s])>=3,k+" on "+s));});
 assert.ok(U.contrast(tok["c-text-on-accent"],tok["c-accent"])>=4.5,"label on accent button");assert.ok(U.contrast(tok["c-line"],tok["c-surface-1"])>=1.3);});
test("design tokens: type scale, spacing, tap target and layers are consistent with the spec",()=>{
 const px=k=>parseInt(tok[k],10);assert.ok(px("t-caption-size")>=11);assert.ok(px("t-caption-size")<px("t-body-size")&&px("t-body-size")<px("t-title-size")&&px("t-title-size")<px("t-display-size"));
 ["caption","body","label","title","display"].forEach(n=>assert.ok(px("t-"+n+"-line")>=px("t-"+n+"-size")*1.2,n+" line height"));
 assert.ok(px("tap-min")>=40);assert.equal(px("sp-1"),4);for(let i=1;i<=6;i++)assert.equal(px("sp-"+i)%4,0);
 assert.equal(px("hud-margin"),U.MARGIN);assert.equal(px("radial-radius"),84);assert.equal(px("radial-item"),44);assert.equal(px("icon-1"),24);assert.ok(px("icon-1")>px("icon-2")&&px("icon-2")>px("icon-3"));
 const z=["z-world-ui","z-hud","z-menu","z-toast","z-modal"].map(px);assert.deepEqual(z,z.slice().sort((a,b)=>a-b));assert.equal(new Set(z).size,5);
 assert.ok(/system-ui/.test(tok["font-ui"]),"system font stack, no downloads");assert.ok(!/@import|url\(|https?:/i.test(css),"tokens load nothing from the network");
 assert.ok(/prefers-reduced-motion:\s*reduce/.test(css),"reduced-motion rules present");});
test("the UI logic uses no network, eval, storage, timers or DOM",()=>{
 const src=fs.readFileSync(path.join(__dirname,"../../docs/world/lots/ui/ui-core.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");
 ["fetch(","XMLHttpRequest","eval(","new Function","localStorage","sessionStorage","child_process","innerHTML","document.","window.","setTimeout","setInterval"].forEach(w=>assert.ok(!src.includes(w),w));});
