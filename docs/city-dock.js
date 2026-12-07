/* city-dock.js: the time dock for the sandbox simulation. It loads after city-engine.js and graph-data.js and adds one compact bar under the city.
   Controls: play and pause, speed (1x, 4x, 16x), a scrubber, Reset, New seed, and growth and caution sliders. Readouts: seed, tick, counts and a short event log with causes.
   The page starts paused at tick 0 (or at the seed and tick in the address). While you play or scrub, the address is updated so a state can be shared. Nothing is saved in the browser.
   Everything here is a simulation: it is marked violet and says so. It shows numbers and text only; it does not draw buildings in the 3D scene yet and does not edit city.js.
   Canon names come from NODES; the engine skips any entry whose vis is "private". If the engine or NODES is missing, nothing is added and the page is unchanged.
   With ?game=on in the address the dock is not built at all: the game preview (world/game/panel.js) replaces it, so the page never shows two simulations at once.
   window.__dock.api (play, pause, setSpeed, getSpeed, reset, newSeed, setPolicy, go) is the control surface used by the city console (city-console.js).
   Pure helpers are exported for tests (node --test tools/city_engine/). The DOM wiring has not been checked in a real browser. */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else{root.CityDock=api;api.boot(root);}})(typeof self!=="undefined"?self:this,function(){
"use strict";
var SPEEDS=[1,4,16],KEYS=["seed","tick","growth","caution"];
function mergeQuery(search,o){var p=new URLSearchParams(search||"");KEYS.forEach(function(k){p.set(k,String(o[k]));});return "?"+p.toString();}
function stepCount(acc,speed){acc+=speed/4;var n=Math.floor(acc);return {n:n,acc:acc-n};}
function scrubMax(tick){return Math.max(1000,(Math.floor(tick/500)+2)*500);}
function nameOf(s,id){var k;for(k=0;k<s.b.length;k++)if(s.b[k].id===id)return s.b[k].name;for(k=s.archive.length-1;k>=0;k--)if(s.archive[k].id===id)return s.archive[k].name;return id;}
function logRows(s,max){var rows=[],i,e;for(i=s.log.length-1;i>=0&&rows.length<max;i--){e=s.log[i];rows.push({tick:e.tick,type:e.type,name:nameOf(s,e.id),cause:e.cause});}return rows;}
function rowText(r){return "tick "+r.tick+" \u00b7 "+r.type+" \u00b7 "+r.name+": "+r.cause;}
function canonFrom(nodes){var out=[],i,n;if(!Array.isArray(nodes))return out;
 for(i=0;i<nodes.length;i++){n=nodes[i];if(!n||n.type==="civic"||n.d==="civic"||typeof n.id!=="string"||typeof n.name!=="string")continue;out.push({id:n.id,name:n.name,d:n.d,vis:n.vis});}
 return out;}
function readout(s,E){var m=E.summary(s);return "Seed "+s.seed+" \u00b7 tick "+s.tick+" \u00b7 "+m.total+" of "+E.LIMITS.maxActive+" simulated buildings \u00b7 "+m.agents+" simulated agents \u00b7 "+m.archived+" retired";}
function gameOn(root){return !!(root&&root.location&&/[?&]game=on\b/.test(String(root.location.search||"")));}
function boot(root){
 if(gameOn(root))return;
 var doc=root.document,E=root.CityEngine,nodes=null;
 try{nodes=typeof NODES!=="undefined"?NODES:null;}catch(e){nodes=null;}
 if(!doc||!E||!nodes)return;
 function ready(){try{build(root,doc,E,nodes);}catch(e){try{console.warn("city dock: "+e.message);}catch(x){}}}
 if(doc.readyState==="loading")doc.addEventListener("DOMContentLoaded",ready);else ready();}
function build(root,doc,E,nodes){
 if(doc.getElementById("cx-dock"))return;
 var anchor=doc.querySelector(".key")||doc.getElementById("stage");if(!anchor||!anchor.parentNode)return;
 var q=E.parseQuery(root.location.search),canon=canonFrom(nodes),opts={seed:q.seed,policy:{growth:q.growth,caution:q.caution},canon:canon},
  s=E.runTo(opts,q.tick),playing=false,speed=1,acc=0,timer=null,touched=false,lastUrl=0,els={};
 function el(t,a,x){var e=doc.createElement(t),k;if(a)for(k in a)if(Object.prototype.hasOwnProperty.call(a,k))e.setAttribute(k,a[k]);if(x!==undefined)e.textContent=x;return e;}
 function say(m){var l=doc.getElementById("live");if(l)l.textContent=m;}
 function syncUrl(){if(!touched)return;lastUrl=Date.now();
  try{if(root.history&&root.history.replaceState)root.history.replaceState(null,"",mergeQuery(root.location.search,{seed:s.seed,tick:s.tick,growth:s.policy.growth,caution:s.policy.caution})+(root.location.hash||""));}catch(e){}}
 function render(){els.read.textContent=readout(s,E);els.tick.textContent="tick "+s.tick;
  var mx=scrubMax(s.tick);els.scrub.max=String(mx);els.scrub.value=String(s.tick);
  els.play.textContent=playing?"Pause":"Play";els.play.setAttribute("aria-pressed",String(playing));
  els.sp.forEach(function(b){b.setAttribute("aria-pressed",String(Number(b.getAttribute("data-speed"))===speed));});
  els.gro.value=String(s.policy.growth);els.cau.value=String(s.policy.caution);
  els.gv.textContent=String(s.policy.growth);els.cv.textContent=String(s.policy.caution);
  while(els.log.firstChild)els.log.removeChild(els.log.firstChild);
  var rows=logRows(s,8),i;if(!rows.length)els.log.appendChild(el("li",null,"No events yet. Press Play."));
  for(i=0;i<rows.length;i++)els.log.appendChild(el("li",null,rowText(rows[i])));}
 function rebuild(tick){s=E.runTo(opts,tick);render();}
 function setPlaying(on){if(on===playing)return;playing=on;touched=true;
  if(on){acc=0;timer=root.setInterval(function(){var r=stepCount(acc,speed),i;acc=r.acc;
    for(i=0;i<r.n&&s.tick<E.LIMITS.maxTick;i++)E.step(s);
    if(s.tick>=E.LIMITS.maxTick){setPlaying(false);say("Simulation stopped at the tick limit.");return;}
    render();if(Date.now()-lastUrl>1000)syncUrl();},250);}
  else{root.clearInterval(timer);timer=null;syncUrl();say("Simulation paused at tick "+s.tick+".");}
  render();}
 var box=el("section",{id:"cx-dock","aria-label":"Simulation time dock"});
 var note=el("p",{"class":"cx-dock-note"});note.appendChild(el("span",{"class":"cx-tag"},"SIMULATION"));
 note.appendChild(doc.createTextNode("A sandbox city of invented buildings and agents, named from real repository ideas. Nothing here is built, running, sold or recorded, and none of it is canon. Nothing is saved: the address carries the seed and tick, so you can share a state. Simulated buildings are not drawn in the 3D view yet."));
 box.appendChild(note);
 var r1=el("div",{"class":"cx-row"});
 els.play=el("button",{type:"button","aria-pressed":"false"},"Play");els.play.addEventListener("click",function(){setPlaying(!playing);});r1.appendChild(els.play);
 els.sp=SPEEDS.map(function(v){var b=el("button",{type:"button","data-speed":String(v),"aria-pressed":String(v===1),"aria-label":"Speed "+v+" times"},v+"x");
  b.addEventListener("click",function(){speed=v;acc=0;touched=true;render();});r1.appendChild(b);return b;});
 var rs=el("button",{type:"button"},"Reset");rs.addEventListener("click",function(){setPlaying(false);touched=true;rebuild(0);syncUrl();say("Simulation reset to tick 0.");});r1.appendChild(rs);
 var ns=el("button",{type:"button"},"New seed");ns.addEventListener("click",function(){setPlaying(false);touched=true;opts.seed=Math.floor(Math.random()*1000000);rebuild(0);syncUrl();say("New seed "+opts.seed+".");});r1.appendChild(ns);
 box.appendChild(r1);
 var r2=el("div",{"class":"cx-row"});r2.appendChild(el("label",{"for":"cx-scrub"},"Time"));
 els.scrub=el("input",{type:"range",id:"cx-scrub",min:"0",max:"1000",step:"1",value:"0","aria-label":"Simulation tick"});
 els.scrub.addEventListener("input",function(){touched=true;var t=int(els.scrub.value);if(playing)setPlaying(false);rebuild(t);syncUrl();});
 r2.appendChild(els.scrub);els.tick=el("span",{"class":"cx-mono"},"tick 0");r2.appendChild(els.tick);box.appendChild(r2);
 function int(v){v=parseInt(v,10);return isFinite(v)?v:0;}
 var r3=el("div",{"class":"cx-row"});
 function slider(id,label,key,set){r3.appendChild(el("label",{"for":id},label));
  var i=el("input",{type:"range",id:id,min:"0",max:"1",step:"0.05",value:"0.5"}),v=el("span",{"class":"cx-mono"},"");
  i.addEventListener("input",function(){touched=true;var x=Math.round(Number(i.value)*100)/100;opts.policy[key]=x;rebuild(s.tick);syncUrl();});
  r3.appendChild(i);r3.appendChild(v);set(i,v);}
 slider("cx-gro","Growth","growth",function(i,v){els.gro=i;els.gv=v;});
 slider("cx-cau","Caution","caution",function(i,v){els.cau=i;els.cv=v;});
 box.appendChild(r3);
 els.read=el("p",{"class":"cx-read",role:"status"},"");box.appendChild(els.read);
 box.appendChild(el("h3",null,"Recent events and their causes"));
 els.log=el("ul",{"class":"cx-log","aria-label":"Recent simulation events"});box.appendChild(els.log);
 anchor.parentNode.insertBefore(box,anchor);
 doc.addEventListener("visibilitychange",function(){if(doc.hidden&&playing)setPlaying(false);});
 render();
 var api={
  play:function(){setPlaying(true);},
  pause:function(){setPlaying(false);},
  getSpeed:function(){return speed;},
  setSpeed:function(v){if(SPEEDS.indexOf(v)<0)return false;speed=v;acc=0;touched=true;render();return true;},
  reset:function(){setPlaying(false);touched=true;rebuild(0);syncUrl();say("Simulation reset to tick 0.");},
  newSeed:function(n){setPlaying(false);touched=true;opts.seed=(typeof n==="number"&&isFinite(n))?Math.max(0,Math.min(2147483647,Math.floor(n))):Math.floor(Math.random()*1000000);rebuild(0);syncUrl();say("New seed "+opts.seed+".");},
  setPolicy:function(k,v){if(k!=="growth"&&k!=="caution")return false;touched=true;opts.policy[k]=Math.round(Math.max(0,Math.min(1,Number(v)||0))*100)/100;rebuild(s.tick);syncUrl();return true;},
  go:function(t){setPlaying(false);touched=true;rebuild(Math.max(0,Math.min(E.LIMITS.maxTick,Math.floor(Number(t)||0))));syncUrl();}};
 root.__dock={state:function(){return s;},playing:function(){return playing;},go:function(t){rebuild(t);},api:api};}
return {SPEEDS:SPEEDS,mergeQuery:mergeQuery,stepCount:stepCount,scrubMax:scrubMax,logRows:logRows,rowText:rowText,canonFrom:canonFrom,readout:readout,boot:boot};
});
