/* Tests for the floating chip labels: docs/city-labels.js (ranking and declutter) and the chip markup in docs/city-api.js. Pure logic and fakes; no browser. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path"),vm=require("vm");
const Labels=require("../../docs/city-labels.js");
const R=(l,t,w,h)=>({left:l,top:t,right:l+w,bottom:t+h,width:w,height:h});
const STAGE={left:0,top:0,right:1000,bottom:600};
function item(i,cls,text,cid,rect,sel){const rk=Labels.rank({cls:cls,text:text,cid:cid,sel:sel});return {i:i,k:rk.k,pin:rk.pin,r:rect};}
test("ranking: districts, then pinned chips, landmarks, towers, buildings, zone chips, other chips, other sims, figures",()=>{
 const k=(cls,text,cid,sel)=>Labels.rank({cls:cls,text:text,cid:cid,sel:sel}).k;
 const order=[k("lb dist","WAR LAB"),k("","Offer Architect","lots-S0","S0"),k("lb nd","Investor hub docs"),k("lb tw tower","Shard Vault"),k("lb nd","NFT Vault"),k("","Research","lots-zone-1","S0"),k("lb ch","chip"),k("","Someone","lots-S4","S0"),k("lb","figure")];
 for(let i=1;i<order.length;i++)assert.ok(order[i-1]<order[i],"position "+i+": "+order.join(","));
 assert.equal(Labels.rank({cls:"",cid:"lots-crown",sel:null}).pin,true);
 assert.equal(Labels.rank({cls:"",cid:"lots-S3",sel:"S0"}).pin,false);
 assert.equal(Labels.rank({cls:"",cid:"lots-S3",sel:"S3"}).pin,true);
 assert.equal(Labels.landmark("codeximmortalagent ?"),true);assert.equal(Labels.landmark("codeximmortalagentx"),false);});
test("the screenshot case: classic labels and sim chips are ranked together, the selected chip stays, the other chip and the surplus building name go",()=>{
 const it=[];let n=0,x=20;
 const add=(cls,text,cid)=>{it.push(item(n++,cls,text,cid,R(x,50+(n%3)*60,110,20),"S0"));x+=120;};
 ["PROTOTYPES","WAR LAB","WEB","COMMERCIAL","RESEARCH"].forEach(t=>add("lb dist",t));
 ["Investor hub docs","codeximmortalmaster","codeximmortalagent ?","codeximmortal-homelab-starter ?"].forEach(t=>add("lb nd",t));
 add("lb tw","Shard Vault");add("lb nd","NFT Vault");add("lb nd","Governed agent demo \u2713");
 add("","Offer Architect \u00b7 Work \u00b7 simulation","lots-S0");add("","Experiment Governance \u00b7 Socialize \u00b7 simulation","lots-S3");
 const res=Labels.plan(it,{left:0,top:0,right:3000,bottom:600});
 const shown=i=>!!res.keep[i];
 assert.equal(it.length,14);
 for(let i=0;i<5;i++)assert.ok(shown(i),"district "+i);
 assert.ok(shown(12),"selected chip");assert.ok(!shown(13),"other sim chip hidden");
 assert.ok(shown(9)&&shown(10),"tower and NFT vault inside the cap");assert.ok(!shown(11),"building name over the cap");
 assert.equal(res.solid,Labels.MAXV);});
test("the cap counts everything except districts and pinned chips",()=>{
 const it=[];for(let i=0;i<10;i++)it.push(item(i,"lb nd","building "+i,null,R(i*100,100,90,20)));
 for(let i=0;i<3;i++)it.push(item(10+i,"lb dist","D"+i,null,R(i*100,300,90,20)));
 it.push(item(13,"","Sel","lots-S0",R(500,400,90,20),"S0"));it.push(item(14,"","Crown","lots-crown",R(600,400,90,20),"S0"));
 const res=Labels.plan(it,STAGE);
 const shown=Object.keys(res.keep).length;
 assert.equal(res.solid,6);assert.equal(shown,6+3+2);
 for(let i=0;i<6;i++)assert.ok(res.keep[i]);for(let i=6;i<10;i++)assert.ok(!res.keep[i]);});
test("overlap and the 4px gap hide the lower priority label; a pinned chip beats a landmark it covers",()=>{
 const a=item(0,"lb nd","Investor hub docs",null,R(100,100,100,20));
 const near=item(1,"lb nd","Other",null,R(203,100,100,20));
 const far=item(2,"lb nd","Far",null,R(205,100,100,20));
 const pin=item(3,"","Offer Architect","lots-S0",R(150,105,100,20),"S0");
 const r1=Labels.plan([a,near,far],STAGE);assert.ok(r1.keep[0]&&!r1.keep[1]&&r1.keep[2]);
 const r2=Labels.plan([a,pin],STAGE);assert.ok(!r2.keep[0]&&r2.keep[3]);});
test("a label that is not fully inside the stage is hidden",()=>{
 const it=[item(0,"lb nd","left",null,R(-10,50,100,20)),item(1,"lb nd","ok",null,R(10,50,100,20)),item(2,"lb nd","right",null,R(950,50,100,20)),item(3,"lb nd","bottom",null,R(10,590,100,20))];
 const res=Labels.plan(it,STAGE);assert.deepEqual(Object.keys(res.keep),["1"]);assert.equal(res.outside,3);});
function fakeEl(cls,text,cid,rect){const at={};if(cid)at["data-cid"]=cid;
 return {className:cls,textContent:text,style:{display:"block",props:{},setProperty(k,v){this.props[k]=v;},removeProperty(k){delete this.props[k];}},attrs:at,
  getAttribute(k){return k in this.attrs?this.attrs[k]:null;},setAttribute(k,v){this.attrs[k]=v;},hasAttribute(k){return k in this.attrs;},removeAttribute(k){delete this.attrs[k];},
  getBoundingClientRect(){return rect;}};}
function fakeRoot(search,els,chips,sel){
 const box={querySelectorAll:()=>els},stage={querySelectorAll:()=>chips,getBoundingClientRect:()=>STAGE};
 const doc={readyState:"complete",hidden:false,getElementById:id=>id==="labels"?box:id==="stage"?stage:null,querySelector:()=>null,addEventListener(){}};
 const root={document:doc,location:{search:search},requestAnimationFrame(){},LotsCity:sel?{selected:()=>sel}:undefined};
 Labels.install(root);return root;}
test("on the page: classic labels and chips are measured together, hidden ones get visibility hidden, and ?labels=all turns it off",()=>{
 const els=[fakeEl("lb nd","Investor hub docs",null,R(100,100,100,20)),fakeEl("lb nd","Shard Vault",null,R(300,100,100,20))];
 const chips=[fakeEl("cx-chip","Offer Architect",  "lots-S0",R(120,105,100,20)),fakeEl("cx-chip","Experiment Governance","lots-S3",R(500,100,100,20))];
 const root=fakeRoot("?game=on",els,chips,"S0");root.__labels.run();
 assert.equal(els[0].style.props.visibility,"hidden");assert.equal(els[0].attrs["data-cx-hide"],"1");
 assert.ok(!("visibility" in chips[0].style.props),"selected chip kept");assert.ok(!("visibility" in els[1].style.props));assert.ok(!("visibility" in chips[1].style.props));
 const st=root.__labels.stats();assert.deepEqual([st.shown,st.hidden,st.total],[3,1,4]);
 chips[0].attrs["data-cid"]="lots-S9";root.__labels.run();
 assert.ok(!("visibility" in els[0].style.props)&&els[0].attrs["data-cx-hide"]===undefined,"landmark returns when the chip is no longer selected");
 assert.equal(fakeRoot("?game=on&labels=all",els,chips,"S0").__labels,undefined);});
function cityApiEnv(){
 const styles=[];let layer=null,chipW=0;
 const mk=tag=>({tag:tag,style:{},attrs:{},children:[],textContent:"",className:"",id:"",parentNode:null,clientWidth:1000,offsetWidth:chipW,setAttribute(k,v){this.attrs[k]=v;},appendChild(c){c.parentNode=this;this.children.push(c);return c;},removeChild(c){this.children=this.children.filter(x=>x!==c);c.parentNode=null;}});
 const stage=mk("div");stage.appendChild=function(c){layer=c;c.parentNode=this;return c;};
 const doc={getElementById:id=>id==="stage"?stage:(styles.find(s=>s.id===id)||null),createElement:mk,head:{appendChild:c=>styles.push(c)}};
 const win={fetch:function(){}},ctx={window:win,document:doc,location:{search:"?game=on"},console:{warn(){}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../../docs/city-api.js"),"utf8"),ctx);
 return {win:win,styles:styles,layer:()=>layer,setChipW:w=>{chipW=w;}};}
test("chips from CityAPI carry the chip class, their label id, a stem style (added once) and sit above their anchor",()=>{
 const e=cityApiEnv(),A=e.win.CityAPI;
 assert.ok(A.addLabel("lots-S0","Offer Architect \u00b7 Work \u00b7 simulation",1,2,3));assert.ok(A.addLabel("lots-zone-1","Research \u00b7 simulation",4,5,6));
 const c={proj:(x,y,z)=>[x*100,300],tm:0};A._frame(c);A._frame(c);
 const kids=e.layer().children;assert.equal(kids.length,2);
 assert.equal(kids[0].className,"cx-chip");assert.equal(kids[0].attrs["data-cid"],"lots-S0");assert.equal(kids[1].attrs["data-cid"],"lots-zone-1");
 assert.equal(e.styles.length,1);assert.match(e.styles[0].textContent,/\.cx-chip::after/);assert.match(e.styles[0].textContent,/\.cx-chip::before/);
 assert.equal(kids[0].style.transform,"translate(100.0px,300.0px) translate(-50%,calc(-100% - 9px))");
 assert.equal(kids[1].style.transform,"translate(400.0px,300.0px) translate(-50%,calc(-100% - 9px))");
 assert.match(kids[0].style.cssText,/pointer-events:none/);
 A.removeLabel("lots-S0");assert.equal(e.layer().children.length,1);});
test("chips stay fully inside the stage using their measured width, and a label with no screen position is hidden",()=>{
 const e=cityApiEnv(),A=e.win.CityAPI;e.setChipW(300);A.addLabel("a","left edge",0,0,0);A.addLabel("b","behind camera",1,1,1);A.addLabel("c","right edge",2,2,2);
 A._frame({proj:(x)=>x===0?[5,50]:x===2?[990,60]:null,tm:0});
 const k=e.layer().children;assert.match(k[0].style.transform,/^translate\(154\.0px,50\.0px\)/,"left: centre at half the width plus 4");
 assert.equal(k[1].style.display,"none");assert.match(k[2].style.transform,/^translate\(846\.0px,60\.0px\)/,"right: centre at stage width minus half the width minus 4");});
test("a chip wider than the stage is centred, and a chip that is not measured yet falls back to 120px",()=>{
 const e=cityApiEnv(),A=e.win.CityAPI;e.setChipW(1100);A.addLabel("a","huge",0,0,0);A._frame({proj:()=>[5,50],tm:0});
 assert.match(e.layer().children[0].style.transform,/^translate\(500\.0px,50\.0px\)/);
 const f=cityApiEnv(),B=f.win.CityAPI;B.addLabel("a","unmeasured",0,0,0);B._frame({proj:()=>[5,50],tm:0});
 assert.match(f.layer().children[0].style.transform,/^translate\(64\.0px,50\.0px\)/);});
