const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const D=require("../../docs/world/lots/daynight.js");
const close=(a,b,t)=>a.every((v,i)=>Math.abs(v-b[i])<=(t||1e-9));
test("noon keeps the renderer's own look: the fog is exactly the default and the sun is high",()=>{
 const e=D.env(.5);close(e.fog,D.DAY);assert.ok(e.sun[1]>.9);assert.ok(e.night<1e-9);});
test("midnight: the sun is below the horizon and the haze is dark",()=>{
 const e=D.env(0);assert.ok(e.sun[1]<0);assert.ok(e.fog.every(v=>v<.2));assert.ok(e.night>.99);});
test("sunrise and sunset: the sun sits on the horizon, east in the morning and west in the evening, and the haze goes warm",()=>{
 const a=D.env(.25),b=D.env(.75);
 assert.ok(Math.abs(a.sun[1])<.1&&Math.abs(b.sun[1])<.1);assert.ok(a.sun[0]>0&&b.sun[0]<0);
 assert.ok(a.fog[0]>a.fog[2]&&b.fog[0]>b.fog[2],"warm haze at the horizon crossings");});
test("the sun vector is always normalized and the cycle is periodic",()=>{
 for(let k=0;k<=20;k++){const f=k/20,e=D.env(f);assert.ok(Math.abs(Math.hypot(e.sun[0],e.sun[1],e.sun[2])-1)<1e-9);}
 for(const f of [0,.13,.5,.87]){const a=D.env(f),b=D.env(f+1);close(a.sun,b.sun);close(a.fog,b.fog);}});
test("the sun climbs from morning to noon and sinks from noon to evening",()=>{
 let up=true;for(let k=3;k<=10;k++){if(D.env(k/20).sun[1]<=D.env((k-1)/20).sun[1])up=false;}
 let down=true;for(let k=11;k<=17;k++){if(D.env(k/20).sun[1]>=D.env((k-1)/20).sun[1])down=false;}
 assert.ok(up&&down);});
test("ofHours maps clock hours to the day fraction, wrapped",()=>{
 assert.ok(Math.abs(D.ofHours(6)-.25)<1e-12);assert.ok(Math.abs(D.ofHours(18)-.75)<1e-12);
 assert.equal(D.ofHours(30),D.ofHours(6));assert.equal(D.ofHours(-3),D.ofHours(21));});
test("install needs world=on, honours daynight=off, and writes WorldLotsEnv from the frame time",()=>{
 assert.equal(D.enabled("?world=on"),true);assert.equal(D.enabled("?game=on"),false);assert.equal(D.enabled("?world=on&daynight=off"),false);
 const hooks={},api={onFrame:(n,f)=>{hooks[n]=f;}};
 const root={location:{search:"?world=on"},CityAPI:api};
 assert.equal(D.install(root),true);assert.equal(typeof hooks["lots-daynight"],"function");
 root.WorldLotsEnv=null;hooks["lots-daynight"]({tm:0});
 const first=JSON.parse(JSON.stringify(root.WorldLotsEnv));
 assert.ok(first&&first.sun&&first.fog);
 hooks["lots-daynight"]({tm:60});assert.ok(JSON.stringify(root.WorldLotsEnv)!==JSON.stringify(first),"the sky moves with time");
 const noon=D.env(.5);hooks["lots-daynight"]({tm:(.5-.35)*240});close(root.WorldLotsEnv.fog,noon.fog,1e-6);
 assert.equal(D.install({location:{search:"?game=on"},CityAPI:api}),null);
 assert.equal(D.install({location:{search:"?world=on"}}),null);});
test("a clock function binds the cycle to the simulation, and a broken clock never corrupts the env",()=>{
 const hooks={},api={onFrame:(n,f)=>{hooks[n]=f;}},root={location:{search:"?world=on"},CityAPI:api};
 let hours=12;D.install(root,{clock:()=>hours});
 hooks["lots-daynight"]({tm:0});close(root.WorldLotsEnv.fog,D.env(.5).fog,1e-9);
 hours=0;hooks["lots-daynight"]({tm:0});assert.ok(root.WorldLotsEnv.fog.every(v=>v<.2));
 root.WorldLotsEnv={sun:[9,9,9],fog:[9,9,9]};hours=NaN;hooks["lots-daynight"]({tm:0});
 assert.deepEqual(root.WorldLotsEnv,{sun:[9,9,9],fog:[9,9,9]});
 hours=12;const boom={clock:()=>{throw new Error("x");}};const r2={location:{search:"?world=on"},CityAPI:api,WorldLotsEnv:{sun:[1,1,1],fog:[1,1,1]}};
 D.install(r2,boom);hooks["lots-daynight"]({tm:0});assert.deepEqual(r2.WorldLotsEnv,{sun:[1,1,1],fog:[1,1,1]});});
test("the module uses no network, eval, storage or randomness",()=>{const t=fs.readFileSync(path.join(__dirname,"../../docs/world/lots/daynight.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|new Function|localStorage|sessionStorage|innerHTML|Math\.random/.test(t));});
