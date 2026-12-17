const test=require("node:test"),assert=require("node:assert/strict"),path=require("path");
const W=path.join(__dirname,"..","..","docs","world");
const P=require(path.join(W,"pick.js")),M=require(path.join(W,"math.js")),Cam=require(path.join(W,"camera.js")),Model=require(path.join(W,"model.js"));
const KEYS=["warlab","commercial","research","infra","web","proto","civic"],TYPES=["repo","module","product","site","doc"];
function nodes(){const out=[];let i=0;KEYS.forEach(d=>{for(let k=0;k<5;k++){out.push({id:d+"-"+k,name:d+" "+k,type:TYPES[(i++)%TYPES.length],d:d});}});return out;}
function project(vp,x,y,z,w,h){const p=M.xf(vp,x,y,z,1);return [(p[0]/p[3]*.5+.5)*w,(1-(p[1]/p[3]*.5+.5))*h];}
test("ray: through the middle of the screen it points at the camera target, from the eye",()=>{
 const cam=Cam.create(),mt=Cam.matrices(cam,800/600),r=P.ray(M,mt.ivp,mt.eye,0,0);
 const want=[cam.tx-mt.eye[0],cam.ty-mt.eye[1],cam.tz-mt.eye[2]],l=Math.hypot(...want),dot=(want[0]*r.d[0]+want[1]*r.d[1]+want[2]*r.d[2])/l;
 assert.ok(dot>0.99999,"direction toward the target, dot="+dot);assert.deepEqual(r.o,mt.eye);assert.ok(Math.abs(Math.hypot(...r.d)-1)<1e-9);});
test("ray: degenerate input gives null instead of NaN",()=>{
 const mt=Cam.matrices(Cam.create(),1.3);
 assert.equal(P.ray(M,new Float32Array(16),mt.eye,0,0),null);assert.equal(P.ray(M,mt.ivp,null,0,0),null);assert.equal(P.ray(M,mt.ivp,mt.eye,NaN,0),null);assert.equal(P.ray(null,mt.ivp,mt.eye,0,0),null);});
test("hitBox: entry distance, inside, miss, parallel ray in and out of the slab",()=>{
 const b={id:"b",x0:-1,x1:1,y0:0,y1:10,z0:-1,z1:1};
 assert.equal(P.hitBox({o:[0,5,-10],d:[0,0,1]},b),9);
 assert.equal(P.hitBox({o:[0,5,0],d:[0,0,1]},b),0,"inside counts as distance 0");
 assert.equal(P.hitBox({o:[5,5,-10],d:[0,0,1]},b),null,"parallel and outside the x slab");
 assert.equal(P.hitBox({o:[0,5,10],d:[0,0,1]},b),null,"box is behind the ray");
 assert.equal(P.hitBox({o:[0,20,-10],d:[0,1,0]},b),null);
 const t=P.hitBox({o:[-5,15,-5],d:[0.5773502691896258,-0.5773502691896258,0.5773502691896258]},b);assert.ok(t>0&&isFinite(t),"diagonal hit");});
test("pick: nearest box wins, maxT limits, bad input is null",()=>{
 const far={id:"far",x0:-1,x1:1,y0:0,y1:5,z0:20,z1:22},near={id:"near",x0:-1,x1:1,y0:0,y1:5,z0:5,z1:7},r={o:[0,2,0],d:[0,0,1]};
 assert.equal(P.pick([far,near],r).id,"near");assert.equal(P.pick([far,near],r,3),null);assert.equal(P.pick([],r),null);assert.equal(P.pick(null,r),null);assert.equal(P.pick([near],null),null);});
test("round trip: tapping the projected middle of a building picks it, or a building truly in front of it",()=>{
 const m=Model.create({nodes:nodes()}),boxes=m.pickBoxes(),cam=Cam.create(),mt=Cam.matrices(cam,800/600);let own=0,total=0;
 m.objects().forEach(o=>{const x=o.x,y=o.topY*.5,z=o.z,s=project(mt.vp,x,y,z,800,600);if(s[0]<0||s[0]>800||s[1]<0||s[1]>600)return;total++;
  const r=P.ray(M,mt.ivp,mt.eye,s[0]/800*2-1,1-s[1]/600*2),hit=P.pick(boxes,r),mine=P.hitBox(r,boxes.find(b=>b.id===o.id));
  assert.ok(hit,"something is hit for "+o.id);assert.ok(mine!==null,"the ray enters its own box: "+o.id);assert.ok(hit.t<=mine+1e-9,"never behind the building tapped: "+o.id);
  if(hit.id===o.id)own++;else assert.ok(hit.t<mine,"a different building was hit only because it is in front: "+o.id+" vs "+hit.id);});
 assert.ok(total>=20,"most of the city is on screen: "+total);assert.ok(own>=total*.5,"at least half pick themselves: "+own+"/"+total);});
test("round trip holds for an orbited, zoomed camera too",()=>{
 const m=Model.create({nodes:nodes()}),boxes=m.pickBoxes(),cam=Cam.clamp(Object.assign(Cam.create(),{yaw:2.4,pitch:.9,dist:60,tx:30,tz:10}));let own=0,total=0;const mt=Cam.matrices(cam,1.7);
 m.objects().forEach(o=>{const s=project(mt.vp,o.x,o.topY*.5,o.z,1000,600);if(s[0]<0||s[0]>1000||s[1]<0||s[1]>600)return;total++;
  const r=P.ray(M,mt.ivp,mt.eye,s[0]/1000*2-1,1-s[1]/600*2),hit=P.pick(boxes,r),mine=P.hitBox(r,boxes.find(b=>b.id===o.id));
  assert.ok(hit&&mine!==null&&hit.t<=mine+1e-9);if(hit.id===o.id)own++;});
 assert.ok(total>=5&&own>=total*.5,own+"/"+total);});
test("the sky and the empty ground pick nothing",()=>{
 const m=Model.create({nodes:nodes()}),boxes=m.pickBoxes(),mt=Cam.matrices(Cam.create(),800/600);
 assert.equal(P.pick(boxes,P.ray(M,mt.ivp,mt.eye,0,1)),null,"top edge of the screen");
 assert.equal(P.pick(boxes,{o:[0,100,0],d:[0,1,0]}),null);});
test("isTap: quick and still is a tap; slow or moved is not",()=>{
 const d={x:10,y:10,t:1000};
 assert.equal(P.isTap(d,{x:12,y:11,t:1200}),true);assert.equal(P.isTap(d,{x:12,y:11,t:1600}),false);assert.equal(P.isTap(d,{x:30,y:10,t:1100}),false);assert.equal(P.isTap(null,d),false);assert.equal(P.isTap(d,{x:10,y:10,t:1500},500,6),true);});
test("tap(): a canon building is marked, the game card is cleared, the camera flies there and the classic panel opens",()=>{
 const m=Model.create({nodes:nodes()}),mt=Cam.matrices(Cam.create(),800/600),log=[];
 const o=m.objects().find(q=>{const s=project(mt.vp,q.x,q.topY*.5,q.z,800,600);const r=P.ray(M,mt.ivp,mt.eye,s[0]/800*2-1,1-s[1]/600*2);const h=P.pick(m.pickBoxes(),r);return h&&h.id===q.id;});
 const s=project(mt.vp,o.x,o.topY*.5,o.z,800,600);
 const out=P.tap({M:M,ivp:mt.ivp,eye:mt.eye,px:s[0],py:s[1],w:800,h:600,boxes:m.pickBoxes(),byId:m.byId,setSel:id=>log.push(["sel",id]),gameClear:()=>log.push(["clear"]),flyTo:t=>log.push(["fly",t]),selectNode:id=>log.push(["node",id]),gameClick:()=>log.push(["gameClick"])});
 assert.deepEqual(out,{kind:"canon",id:o.id});assert.deepEqual(log.map(x=>x[0]),["sel","clear","fly","node"]);
 assert.deepEqual(log[2][1],{x:o.x,z:o.z,w:o.w,d3:o.d,top:o.topY},"flyTarget gets the shape it reads");assert.equal(log[3][1],o.id);});
test("tap(): a sandbox sim gets the outline and fly-to but no classic panel; a miss goes to the game; a private building is ignored",()=>{
 const sand={id:"sim-1",layer:"sandbox",x:0,z:10,w:4,d:4,topY:8,vis:"public"},priv={id:"p",layer:"canon",x:0,z:30,w:4,d:4,topY:8,vis:"private"},objs={"sim-1":sand,p:priv};
 const boxes=[{id:"sim-1",x0:-2,x1:2,z0:8,z1:12,y0:0,y1:8},{id:"p",x0:-2,x1:2,z0:28,z1:32,y0:0,y1:8}],ivp=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
 function go(zTarget){const log=[];
  const M2={xf:()=>[0,4,zTarget,1]};const out=P.tap({M:M2,ivp:ivp,eye:[0,4,zTarget-5],px:400,py:300,w:800,h:600,boxes:boxes,byId:id=>objs[id]||null,setSel:id=>log.push(["sel",id]),gameClear:()=>log.push(["clear"]),flyTo:()=>log.push(["fly"]),selectNode:id=>log.push(["node",id]),gameClick:(x,y)=>log.push(["gameClick",x,y])});return {out,log};}
 let r=go(10);assert.equal(r.out.kind,"sandbox");assert.deepEqual(r.log.map(x=>x[0]),["sel","clear","fly"]);
 r=go(30);assert.equal(r.out.kind,"none");assert.deepEqual(r.log,[["sel",null],["gameClick",400,300]]);
 r=go(100);assert.equal(r.out.kind,"none");assert.deepEqual(r.log,[["sel",null],["gameClick",400,300]]);});
test("tap(): missing or throwing callbacks never break it",()=>{
 const m=Model.create({nodes:nodes()}),mt=Cam.matrices(Cam.create(),800/600),o=m.objects()[0],s=project(mt.vp,o.x,o.topY*.5,o.z,800,600);
 const args={M:M,ivp:mt.ivp,eye:mt.eye,px:s[0],py:s[1],w:800,h:600,boxes:m.pickBoxes(),byId:m.byId};
 assert.doesNotThrow(()=>P.tap(args));assert.doesNotThrow(()=>P.tap(Object.assign({},args,{setSel(){throw new Error("x");},flyTo(){throw new Error("y");},selectNode(){throw new Error("z");},gameClear(){throw new Error("w");}})));assert.doesNotThrow(()=>P.tap());});
test("pick.js uses no network, eval, storage or DOM",()=>{const fs=require("fs");const t=fs.readFileSync(path.join(W,"pick.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|new Function|localStorage|sessionStorage|document\.|innerHTML/.test(t));});
