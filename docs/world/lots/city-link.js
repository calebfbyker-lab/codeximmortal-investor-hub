/* world/lots/city-link.js: joins the Lots quarter to the city's road graph and lists the places a sim can visit on a city errand. Pure logic apart from install(), which only reads window objects.
   WHY: the 14 sims live on a 48x42 tile grid north of the warlab district (layer.js) and cannot leave it, while the 73 registry figures roam the city's road graph (city-agents.js, `V`). This module appends one road from that graph
   to the quarter's south gate, and one short road to each venue that is not already on the graph, so a route exists from the quarter to every venue. It adds vertices to V in place (LotsNav.road); the registry figures may then wander onto them too.
   connect(V,opts): opts = {Nav, toWorld(tx,ty)->[x,z], W, H, nodes:[{x,z,w,d3}], venues:[...] (optional), ringR (default 17.5), step (default 4)}.
   Returns {ok, reason, gate:{tile:[tx,ty], vertex, x, z}, venues:[{id,name,vertex,x,z,fx,skill,work,cost,open,dur,weekdays,mood}], added, components}; on failure ok is false and V is not changed.
   A venue's door is the front of the building nearest to its district centre (nodes), or a fixed door point. Same V and options give the same result, and a second call on the same V returns the first result.
   install(root): with ?game=on, waits for the road graph (CityAPI frame ctx.V), runs connect once, stores the result on LotsCity.city and root.__citylink, logs one line, then removes its frame hook. Tests: node --test tools/world_game/lots-city-link.test.js */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.LotsCityLink=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var VENUES=[
 {id:"market",name:"Market square",near:[40,-2],fx:{social:.9,fun:.5},cost:8,open:[8,20],dur:60},
 {id:"research",name:"Research hall",near:[27,34],fx:{fun:.25},skill:"logic",open:[9,21],dur:90},
 {id:"gallery",name:"Web gallery",near:[-38,-3],fx:{fun:.5},skill:"creativity",open:[9,21],dur:80},
 {id:"depot",name:"Infra depot",near:[-17,33],work:"market",open:[8,17],weekdays:true,dur:600},
 {id:"briefing",name:"War Lab briefing",near:[0,-34],fx:{social:.6,fun:.2},skill:"charisma",open:[9,19],dur:60},
 {id:"plaza",name:"Ziggurat plaza",door:[0,10],fx:{fun:.8,energy:.05},open:[0,24],dur:45,mood:["City stroll",3,180]},
 {id:"yard",name:"Workshop Yard",door:[-2.5,77],work:"studio",open:[8,17],weekdays:true,dur:600}];
function copy(o){return JSON.parse(JSON.stringify(o));}
function nearestNode(nodes,cx,cz){var best=null,bd=Infinity,i;for(i=0;i<(nodes||[]).length;i++){var n=nodes[i];if(!n||!isFinite(n.x)||!isFinite(n.z))continue;var d=(n.x-cx)*(n.x-cx)+(n.z-cz)*(n.z-cz);
  if(d<bd||(d===bd&&best&&(n.x<best.x||(n.x===best.x&&n.z<best.z)))){bd=d;best=n;}}return best;}
function fail(reason){return {ok:false,reason:reason,gate:null,venues:[],added:0,components:0};}
function connect(V,opts){opts=opts||{};var Nav=opts.Nav;
 if(!Nav||typeof Nav.road!=="function")return fail("no nav module");
 if(!V||!V.length||V.length<8)return fail("road graph missing or too small");
 if(V.__lotsLink)return V.__lotsLink;
 if(typeof opts.toWorld!=="function"||!opts.W||!opts.H)return fail("no world transform");
 if(Nav.components(V)!==1)return fail("road graph is not connected");
 var before=V.length,ringR=opts.ringR||17.5,step=opts.step||4,g=opts.toWorld(opts.W/2,opts.H+1),gl=Math.sqrt(g[0]*g[0]+g[1]*g[1]);
 if(!(gl>ringR*1.5))return fail("quarter is too close to the city centre for a gate road");
 var anchor=Nav.nearest(V,g[0]/gl*ringR,g[1]/gl*ringR),gr=Nav.road(V,anchor,{x:g[0],z:g[1]},{step:step});
 if(!gr||!gr.ids.length)return fail("gate road could not be laid");
 var gateV=gr.ids[gr.ids.length-1],list=(opts.venues||VENUES).map(copy),out=[],nodes=opts.nodes||[];
 list.forEach(function(v){var door;
  if(v.door)door={x:v.door[0],z:v.door[1]};
  else{var n=nearestNode(nodes,v.near[0],v.near[1]);door=n?{x:n.x,z:n.z+(n.d3||n.w||4)/2+1.2}:{x:v.near[0],z:v.near[1]};}
  var near=Nav.nearest(V,door.x,door.z),nv=V[near],vertex=near;
  if(Math.sqrt((nv.x-door.x)*(nv.x-door.x)+(nv.z-door.z)*(nv.z-door.z))>1.5){var r=Nav.road(V,near,door,{step:3});if(r&&r.ids.length)vertex=r.ids[r.ids.length-1];}
  v.vertex=vertex;v.x=V[vertex].x;v.z=V[vertex].z;delete v.near;delete v.door;out.push(v);});
 var comps=Nav.components(V);
 if(comps!==1){V.length=before;V.forEach(function(q){q.a=q.a.filter(function(e){return e[0]<before;});});return fail("roads did not join the graph");}
 var res={ok:true,reason:"",gate:{tile:[Math.floor(opts.W/2),opts.H-2],vertex:gateV,x:V[gateV].x,z:V[gateV].z},venues:out,added:V.length-before,components:comps};
 Object.defineProperty(V,"__lotsLink",{value:res,enumerable:false,configurable:true});return res;}
function install(root){root=root||(typeof self!=="undefined"?self:this);
 var search=(root.location&&root.location.search)||"";if(!/[?&]game=on\b/.test(search))return null;
 var api=root.CityAPI,layer=root.LotsCity,Nav=root.LotsNav;if(!api||typeof api.onFrame!=="function"||!layer||!Nav)return null;
 var frames=0,done=false;
 api.onFrame("lots-city-link",function(c){if(done)return;frames++;var V=c&&c.V;
  if(!V||!V.length){if(frames===900){done=true;try{root.console.warn("city link: no road graph after 900 frames; city errands stay off");}catch(e){}if(typeof api.off==="function")api.off("lots-city-link");}return;}
  done=true;var nodes=[];
  try{if(root.__crx&&typeof root.__crx.nodes==="function")nodes=root.__crx.nodes().map(function(a){return {x:a[0],z:a[1],w:a[2],d3:a[3]};});}catch(e){}
  var res;try{res=connect(V,{Nav:Nav,toWorld:layer.toWorld,W:layer.sim.W,H:layer.sim.H,nodes:nodes});}catch(e){res=fail("error: "+(e&&e.message));}
  layer.city=res;root.__citylink=res;
  try{root.console.info(res.ok?"city link: gate road and "+res.venues.length+" venues joined to the road graph (+"+res.added+" vertices, "+res.components+" component)":"city link: not joined ("+res.reason+"); city errands stay off");}catch(e){}
  if(typeof api.off==="function")api.off("lots-city-link");});
 return true;}
return {VENUES:VENUES,connect:connect,install:install};
});
