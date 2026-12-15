"use strict";
/* tools/world_game/lots-errands.test.js: the Lots errand controller (docs/world/lots/errands.js). Uses the real sim.js, nav.js and layer.js, and a small hand-made road graph with the gate at the quarter's south edge. */
var test=require("node:test"),assert=require("node:assert");
var Sim=require("../../docs/world/lots/sim.js"),Nav=require("../../docs/world/lots/nav.js"),Layer=require("../../docs/world/lots/layer.js"),Errands=require("../../docs/world/lots/errands.js");
function setup(o){o=o||{};
 var layer=Layer.create({center:[0,-92],seed:o.seed||7}),g=layer.toWorld(24,43),V=[{x:g[0],z:g[1],a:[]}],last=0,i,id,iso,city,ctl;
 for(i=1;i<=16;i++){id=Nav.addVertex(V,g[0],g[1]+i*4);Nav.link(V,last,id);last=id;}
 iso=Nav.addVertex(V,g[0]+500,g[1]);
 city={ok:true,gate:{tile:[24,40],vertex:0,x:g[0],z:g[1]},venues:[
  {id:"market",name:"Marketplace",vertex:last,x:V[last].x,z:V[last].z,fx:{social:.9,fun:.5},cost:8,open:[8,20],dur:60},
  {id:"plaza",name:"Ziggurat plaza",vertex:last,x:V[last].x,z:V[last].z,fx:{fun:.8},open:[0,24],dur:45,mood:["City stroll",3,180]},
  {id:"shut",name:"Shut hall",vertex:last,x:V[last].x,z:V[last].z,fx:{fun:.1},open:[3,4],dur:30},
  {id:"far",name:"Far hall",vertex:iso,x:V[iso].x,z:V[iso].z,fx:{fun:.1},open:[0,24],dur:30},
  {id:"pricey",name:"Pricey hall",vertex:last,x:V[last].x,z:V[last].z,fx:{fun:.1},cost:5000,open:[0,24],dur:30},
  {id:"job",name:"Depot",vertex:last,x:V[last].x,z:V[last].z,work:"market",open:[8,17],dur:600}]};
 layer.city=city;ctl=Errands.create({Sim:Sim,Nav:Nav,layer:layer,getV:function(){return V;},auto:!!o.auto});
 return {layer:layer,V:V,city:city,ctl:ctl,last:last,iso:iso};}
function inside(s){return s.px>=0&&s.py>=0&&s.px<Sim.W&&s.py<Sim.H;}
function finish(t,s,max){var i;for(i=0;i<(max||600)&&s.errand;i++){Sim.advance(2);t.ctl.tick();}return !s.errand;}
test("a sim walks out of the quarter, uses the place and walks home",function(){
 var t=setup(),s,before,arrived=null,left=false,stayed=false,maxSoc=0,i,w;
 Sim.advance(210);s=Sim.simBy("S0");before=Sim.state().houses[s.h].funds;
 t.ctl.on("test",function(sim,then){arrived={x:sim.px,y:sim.py,social:sim.needs.social,then:then};return {stay:30};});
 var r=t.ctl.go("S0","market",{kind:"test",id:1});assert.ok(r.ok,r.reason);assert.ok(r.minutes>0);
 assert.ok(s.chat&&s.chat.errand,"marked busy");assert.strictEqual(t.ctl.away(),1);
 for(i=0;i<600&&s.errand;i++){Sim.advance(2);t.ctl.tick();if(!inside(s))left=true;if(s.errand&&s.errand.phase==="stay"){stayed=true;maxSoc=Math.max(maxSoc,s.needs.social);}}
 assert.ok(!s.errand,"errand finished");assert.ok(left,"it left the quarter grid");assert.ok(stayed&&arrived,"it reached the place");
 w=t.layer.toWorld(arrived.x,arrived.y);assert.ok(Math.hypot(w[0]-t.V[t.last].x,w[1]-t.V[t.last].z)<1,"it stood at the door");
 assert.strictEqual(arrived.then.id,1);assert.ok(maxSoc>arrived.social+10,"the visit raised social");
 assert.strictEqual(s.chat,null);assert.ok(inside(s)&&Sim.free(Math.floor(s.px),Math.floor(s.py)),"back inside on a free tile");
 assert.ok(Sim.state().houses[s.h].funds<before,"the entry cost was paid");
 assert.ok(Sim.state().log.some(function(e){return /reached the Marketplace/.test(e.t);}));assert.strictEqual(t.ctl.away(),0);});
test("go refuses what cannot work",function(){
 var t=setup(),s;Sim.advance(210);s=Sim.simBy("S1");
 function why(id,v){var r=t.ctl.go(id,v);assert.strictEqual(r.ok,false);return r.reason;}
 assert.match(why("S1","shut"),/Closed/);assert.strictEqual(why("S1","far"),"No route");assert.strictEqual(why("S1","pricey"),"Not enough cash");
 assert.match(why("S1","job"),/Workplaces/);assert.strictEqual(why("S1","nowhere"),"No such place");assert.strictEqual(why("Z9","market"),"No such sim");
 s.chat={with:"S0"};assert.strictEqual(why("S1","market"),"Busy");s.chat=null;
 assert.ok(t.ctl.go("S1","plaza").ok);assert.strictEqual(why("S1","market"),"Already on an errand");
 t.layer.city=null;assert.strictEqual(why("S2","market"),"The city is not linked yet");});
test("an errand survives a save and restore and ends the same way",function(){
 var t=setup(),s,a,b,snap,i;Sim.advance(210);s=Sim.simBy("S2");assert.ok(t.ctl.go("S2","plaza").ok);
 for(i=0;i<30;i++){Sim.advance(2);t.ctl.tick();}assert.ok(s.errand);snap=Sim.serialize();
 assert.ok(finish(t,s));a=[s.px,s.py,Sim.state().min];
 Sim.restore(snap);s=Sim.simBy("S2");assert.ok(s.errand&&s.chat.errand,"still mid-errand after restore");
 assert.ok(finish(t,s));b=[s.px,s.py,Sim.state().min];assert.deepStrictEqual(b,a);});
test("a busy marker with no errand is cleared and the sim is put back in the quarter",function(){
 var t=setup(),s=Sim.simBy("S3");s.chat={with:null,errand:true};s.px=30;s.py=70;t.ctl.tick();
 assert.strictEqual(s.chat,null);assert.ok(inside(s)&&Sim.free(Math.floor(s.px),Math.floor(s.py)));});
test("a worn-out sim turns round, and recall sends a sim home",function(){
 var t=setup(),s,r,i,phase;Sim.advance(210);s=Sim.simBy("S4");assert.ok(t.ctl.go("S4","plaza").ok);
 for(i=0;i<20;i++){Sim.advance(2);t.ctl.tick();}assert.strictEqual(s.errand.phase,"out");
 s.needs.hunger=3;Sim.advance(.25);t.ctl.tick();assert.strictEqual(s.errand.phase,"back");assert.ok(finish(t,s));assert.ok(inside(s));
 s.needs.hunger=80;t.ctl.on("long",function(){return {stay:500};});assert.ok(t.ctl.go("S5","plaza",{kind:"long"}).ok);var q=Sim.simBy("S5");
 for(i=0;i<400&&q.errand&&q.errand.phase!=="stay";i++){Sim.advance(2);t.ctl.tick();}assert.strictEqual(q.errand.phase,"stay");
 r=t.ctl.recall("S5");assert.ok(r.ok);assert.strictEqual(q.errand.phase,"back");assert.ok(finish(t,q));assert.strictEqual(t.ctl.recall("S5").ok,false);});
test("free will: errands start only at allowed hours, never more than three at once, and the run repeats exactly",function(){
 function week(){var t=setup({auto:true}),starts=[],maxAway=0,i,j,S,seen={};
  for(i=0;i<7*24*12;i++){Sim.advance(5);t.ctl.tick();S=Sim.state();maxAway=Math.max(maxAway,t.ctl.away());
   for(j=0;j<S.sims.length;j++)if(S.sims[j].errand&&!seen[S.sims[j].id+":"+S.sims[j].errand.t0]){seen[S.sims[j].id+":"+S.sims[j].errand.t0]=1;starts.push(S.sims[j].errand.t0);}}
  return {starts:starts,maxAway:maxAway,end:Sim.serialize()};}
 var a=week(),b=week();assert.ok(a.starts.length>=1,"some sim took an errand in a week");assert.ok(a.maxAway<=3);
 a.starts.forEach(function(m){var h=(m%1440)/60,d=Math.floor(m/1440)%7;assert.ok(h>=9&&h<21,"hour "+h);assert.ok(!(d<5&&h>=8&&h<17),"not in weekday work hours");});
 assert.deepStrictEqual(b.starts,a.starts);assert.strictEqual(b.end,a.end);});
test("a place that closes on the way is not entered and costs nothing",function(){
 var t=setup(),s,log;Sim.advance(210);s=Sim.simBy("S6");assert.ok(t.ctl.go("S6","market").ok);
 var i;for(i=0;i<20;i++){Sim.advance(2);t.ctl.tick();}t.city.venues[0].open=[3,4];
 assert.ok(finish(t,s));log=Sim.state().log.map(function(e){return e.t;}).join("|");
 assert.ok(/found the Marketplace unavailable/.test(log));assert.ok(!/reached the Marketplace/.test(log));assert.ok(inside(s));});
test("every city action has a place",function(){
 ["campaign","rival","truce","fight","buildLab","buildMesh","sell","buy","barter","propose"].forEach(function(a){assert.ok(Errands.VENUE_FOR[a],a);});
 assert.strictEqual(Errands.VENUE_FOR.sell,"market");assert.strictEqual(Errands.VENUE_FOR.campaign,"council");});
test("install does nothing without ?game=on&errands=on and registers hooks with them",function(){
 var t=setup(),hooks={},root={location:{search:"?game=on"},CityAPI:{onTick:function(n,f){hooks["t:"+n]=f;},onFrame:function(n,f){hooks["f:"+n]=f;}},LotsCity:t.layer,LotsNav:Nav,LotsSim:Sim,console:{info:function(){},warn:function(){}}};
 assert.strictEqual(Errands.install(root),null);root.location.search="?game=on&errands=on";var c=Errands.install(root);assert.ok(c&&root.LotsErrandsInstance===c);
 assert.strictEqual(c.go("S0","plaza").ok,false,"no road graph until a frame supplies it");hooks["f:lots-errands"]({V:t.V});Sim.advance(210);assert.ok(c.go("S0","plaza").ok);hooks["t:lots-errands"]();});
