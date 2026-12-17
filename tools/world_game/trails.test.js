const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const T=require("../../docs/world/lots/trails.js");
function canvas(){const segs=[];return {DL:"DL",segs,lineSeg(dl,a,b,col){segs.push({dl,a,b,col});}};}
function sim(pts,i,x,z,hold){return {id:"S",tr:{hold:hold||0,w:{pts:pts,i:i,x:x,z:z}}};}
test("only the part of the road still ahead of the sim is drawn, from its current position",()=>{
 const c=canvas(),s=sim([[0,0],[10,0],[10,10],[20,10]],1,10,4);const n=T.drawTrips(c,[s]);
 const line=c.segs.filter(x=>x.col===T.GO);assert.equal(line.length,2);assert.deepEqual(line[0].a,[10,.7,4]);assert.deepEqual(line[0].b,[10,.7,10]);assert.deepEqual(line[1].b,[20,.7,10]);assert.equal(n,c.segs.length);});
test("a beacon of three lines stands at the destination, and the line is amber while the sim waits at home",()=>{
 const c=canvas();T.drawTrips(c,[sim([[0,0],[5,0]],0,0,0,30)]);
 const w=sim([[0,0],[5,0]],0,0,0,30);const c2=canvas();T.drawTrips(c2,[w]);assert.equal(c2.segs.filter(x=>x.col===T.WAIT).length,1);assert.equal(c2.segs.filter(x=>x.col===T.BEACON).length,3);
 const top=c2.segs.filter(x=>x.col===T.BEACON)[0];assert.deepEqual(top.a,[5,.7,0]);assert.ok(top.b[1]>top.a[1]);assert.equal(c2.segs.every(x=>x.dl==="DL"),true);});
test("sims that are not travelling, or have a broken trip, draw nothing and never throw",()=>{
 const c=canvas();assert.equal(T.drawTrips(c,[{id:"a"},{id:"b",tr:{}},{id:"c",tr:{w:{pts:[[0,0]],i:0,x:0,z:0}}},{id:"d",tr:{w:{pts:[[0,0],[1,1]],i:0,x:NaN,z:0}}}]),0);assert.equal(c.segs.length,0);
 assert.equal(T.drawTrips(null,[]),0);assert.equal(T.drawTrips({},[sim([[0,0],[1,0]],0,0,0)]),0);assert.equal(T.drawTrips(c,null),0);});
test("a finished walker (index at the last point) has only the beacon-less single point and draws nothing",()=>{const c=canvas();assert.equal(T.drawTrips(c,[sim([[0,0],[5,0]],1,5,0)]),0);});
test("the number of segments per frame is capped",()=>{const pts=[];for(let i=0;i<400;i++)pts.push([i,0]);const sims=[sim(pts,0,0,0),sim(pts,0,0,0),sim(pts,0,0,0)];const c=canvas();T.drawTrips(c,sims);assert.ok(c.segs.length<=T.MAX_SEG+3*2+3,c.segs.length);assert.ok(c.segs.length>=T.MAX_SEG);});
test("install needs game=on and regions=on, honours trails=off, and registers one frame hook that waits for the transit instance",()=>{
 assert.equal(T.enabled("?game=on&regions=on"),true);assert.equal(T.enabled("?game=on"),false);assert.equal(T.enabled("?regions=on"),false);assert.equal(T.enabled("?game=on&regions=on&trails=off"),false);
 const hooks={},api={onFrame:(id,f)=>{hooks[id]=f;}},root={location:{search:"?game=on&regions=on"},CityAPI:api};assert.equal(T.install(root),true);assert.equal(typeof hooks["lots-trails"],"function");
 const c=canvas();hooks["lots-trails"](c);assert.equal(c.segs.length,0,"no transit instance yet");
 root.LotsTransitInstance={};root.LotsSim={state:()=>({sims:[sim([[0,0],[5,0]],0,0,0)]})};hooks["lots-trails"](c);assert.ok(c.segs.length>0);
 assert.equal(T.install({location:{search:"?game=on"},CityAPI:api}),null);assert.equal(T.install({location:{search:"?game=on&regions=on"}}),null);});
test("the module uses no network, eval, storage or randomness",()=>{const t=fs.readFileSync(path.join(__dirname,"../../docs/world/lots/trails.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|new Function|localStorage|sessionStorage|innerHTML|Math\.random/.test(t));});
