"use strict";
const test=require("node:test"),assert=require("node:assert");
const geo=require("../../docs/world/primitives.js"),C3=require("../../docs/world/game/city3d.js"),R=require("../../docs/world/game/roads.js");
function ctx(){return {tm:0,reduced:true,D:[],DL:[],box:geo.box,quad:geo.quad,lineSeg:geo.lineSeg};}
function state(){const houses=[];for(let i=0;i<7;i++)houses.push({id:"H"+i,name:"House "+i,K:0.5,treasury:200,lab:1,mesh:false,fault:false,trust:50});
 return {tick:100,houses:houses,king:{house:"H3"},season:4,items:[],market:[],stats:{wars:0},freeze:{trade:false,war:false,lab:false},pending:null,wars:[]};}
function node(tag){const n={tag:tag,children:[],attrs:{},style:{},handlers:{},_text:"",parent:null,id:"",title:"",type":"",
 get firstChild(){return n.children[0]||null;},get parentNode(){return n.parent;},
 appendChild(c){n.children.push(c);c.parent=n;return c;},removeChild(c){n.children.splice(n.children.indexOf(c),1);c.parent=null;return c;},
 setAttribute(k,v){n.attrs[k]=v;},addEventListener(t,f){(n.handlers[t]=n.handlers[t]||[]).push(f);},
 set textContent(v){n._text=String(v);},get textContent(){return n._text+n.children.map(c=>c.textContent).join("");}};return n;}
function fakeAPI(){const hooks={};return {hooks:hooks,onFrame(n,f){hooks[n]=f;return true;},flyTo(o){}};}
function bootRoot(search,rw){const stage=node("div"),root={location:{search:search},CityAPI:fakeAPI(),document:{createElement:node,getElementById:id=>id==="stage"?stage:null},__game:{state:()=>state()}};if(rw)root.WorldRoads=rw;C3.boot(root);return {root:root,stage:stage};}
function net(){return R.build({dist:C3.DIST,half:C3.half,houses:C3.layout(7,C3.plotFrom(""))});}
function siteRect(s){return {x0:s.x-s.hw,x1:s.x+s.hw,z0:s.z-s.hd,z1:s.z+s.hd};}
function rectGap(r1,r2){return Math.hypot(Math.max(r2.x0-r1.x1,0,r1.x0-r2.x1),Math.max(r2.z0-r1.z1,0,r1.z0-r2.z1));}
function segDist(p,s){const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],l=dx*dx+dz*dz,t=l<1e-12?0:Math.max(0,Math.min(1,((p[0]-s.a[0])*dx+(p[1]-s.a[1])*dz)/l));return Math.hypot(s.a[0]+dx*t-p[0],s.a[1]+dz*t-p[1]);}
function siteRoadDist(site,segs){var m=1e9,i,j,c=[[site.x-site.hw,site.z-site.hd],[site.x+site.hw,site.z-site.hd],[site.x-site.hw,site.z+site.hd],[site.x+site.hw,site.z+site.hd]];
 for(i=0;i<segs.length;i++)for(j=0;j<4;j++)m=Math.min(m,segDist(c[j],segs[i]));return m;}

test("every site is exported and drawn at, and the chips follow the sites",function(){
  assert.deepEqual(Object.keys(C3.SITES).sort(),["council","market","war","yard"]);
  Object.keys(C3.SITES).forEach(k=>{const s=C3.SITES[k];assert.ok(isFinite(s.x)&&isFinite(s.z)&&s.hw>0&&s.hd>0,k);});
  const chips=C3.quarterChips(state());assert.equal(chips.length,4);});
test("the sites stand on clear ground: no district, house pad, Game quarter or Lots quarter within one unit",function(){
  const pos=C3.layout(7,C3.plotFrom(""));
  const rects=Object.keys(C3.DIST).map(function(k){const d=C3.DIST[k],h=C3.half(k);return {x0:d.c[0]-h[0],x1:d.c[0]+h[0],z0:d.c[1]-h[1],z1:d.c[1]+h[1]};})
   .concat(pos.map(function(p){return {x0:p.x-R.PAD_HALF,x1:p.x+R.PAD_HALF,z0:p.z-R.PAD_HALF,z1:p.z+R.PAD_HALF};}))
   .concat([{x0:R.QUARTER.x-R.QUARTER.hw,x1:R.QUARTER.x+R.QUARTER.hw,z0:R.QUARTER.z-R.QUARTER.hd,z1:R.QUARTER.z+R.QUARTER.hd},
            {x0:R.LOTS.x-R.LOTS.hw,x1:R.LOTS.x+R.LOTS.hw,z0:R.LOTS.z-R.LOTS.hd,z1:R.LOTS.z+R.LOTS.hd}]);
  const names=Object.keys(C3.SITES);
  names.forEach(function(k){const s=C3.SITES[k];assert.ok(Math.abs(s.x)<=120&&Math.abs(s.z)<=120,k+" bounds");
    rects.forEach(function(r){assert.ok(rectGap(siteRect(s),r)>=1,k+" is "+rectGap(siteRect(s),r).toFixed(2)+" from a building");});});
  for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++)assert.ok(rectGap(siteRect(C3.SITES[names[i]]),siteRect(C3.SITES[names[j]]))>=1,names[i]+" and "+names[j]);});
test("no road runs under a site, and every site is served by a road within eight units",function(){
  const n=net();assert.equal(n.error,null);
  Object.keys(C3.SITES).forEach(function(k){const d=siteRoadDist(C3.SITES[k],n.segments);
    assert.ok(d>=2,k+" is "+d.toFixed(2)+" from the nearest road centre, need 2");
    assert.ok(d<=8,k+" has no road within 8 units");});});
test("the frame hook draws the road network and the gates when WorldRoads is present, and caches it",function(){
  const on=bootRoot("?game=on",R),api=on.root.CityAPI,c=ctx();
  api.hooks.game3d(c);
  assert.ok(c.D.length>3000,"drew "+c.D.length+" floats");
  assert.equal(c.D.length%geo.STRIDE,0);
  for(let i=0;i<c.D.length;i+=geo.STRIDE){assert.ok(isFinite(c.D[i])&&isFinite(c.D[i+1])&&isFinite(c.D[i+2]));assert.ok(c.D[i+1]>=0,"y");}
  assert.ok(c.DL.length>0,"violet edge lines");
  const again=ctx();api.hooks.game3d(again);assert.equal(again.D.length,c.D.length,"the network is cached, not rebuilt");
  const n=net();assert.ok(n.segments.length>=30);
  let gates=0,i;for(i=0;i<c.D.length;i+=geo.STRIDE)if(c.D[i+1]>1.2&&c.D[i+1]<1.55)gates++;
  assert.ok(gates>=12,"gate posts drawn: "+gates);});
test("row mode draws no roads, and a missing WorldRoads draws no roads and breaks nothing",function(){
  const row=bootRoot("?game=on&gameplot=0,-72",R),c1=ctx();row.root.CityAPI.hooks.game3d(c1);
  assert.ok(c1.D.length>0);assert.equal(c1.DL.length,0,"no road lines in row mode");
  const plain=bootRoot("?game=on",null),c2=ctx();plain.root.CityAPI.hooks.game3d(c2);
  assert.ok(c2.D.length>0);assert.equal(c2.DL.length,0,"no WorldRoads, no road lines");
  assert.equal(plain.root.__game3d.active(),true);});
test("drawRoads works without a quad function and roadSlab skips zero-length roads",function(){
  const n=net(),c={tm:0,reduced:true,D:[],DL:[],box:geo.box,lineSeg:geo.lineSeg};
  C3.drawRoads(c,n,1.5);assert.ok(c.D.length>0);assert.ok(c.DL.length>0);
  C3.roadSlab({D:[],DL:[],box:geo.box,lineSeg:geo.lineSeg},{a:[1,1],b:[1,1],game:true},1.5);});
test("the quarter road still ends at the Game gate pad",function(){
  const n=net(),q=n.segments.filter(function(s){return s.kind==="quarter";})[0];
  assert.ok(q);assert.ok(Math.abs(q.b[0])<=R.QUARTER.hw+1&&Math.abs(q.b[1]-(R.QUARTER.z+R.QUARTER.hd))<1.5);});
