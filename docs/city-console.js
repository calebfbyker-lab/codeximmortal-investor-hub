/* city-console.js: the city console, a rules-based chat panel for the sandbox simulation. It loads after city-dock.js and adds one small panel under the dock.
   It is NOT an AI. It matches typed text against a fixed list of commands (see HELP), runs them through window.__dock.api, and answers from the page's own data
   (the engine state and NODES). No network call is made, nothing is stored, and the public page never calls a model. Private buildings (vis "private") are never named.
   Commands: play, pause, faster, slower, speed N, go to tick N, new seed [N], reset, growth X, caution X, status, what happened, why was sim-N rejected, explain sim-N, fly to <building>, fly to sim-N (needs ?sim3d=on).
   If the dock is missing the panel is not added and the page is unchanged. parse() and run() are pure enough to test in Node (node --test tools/city_engine/).
   The panel's look has not been checked in a real browser. */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else{root.CityConsole=api;api.boot(root);}})(typeof self!=="undefined"?self:this,function(){
"use strict";
var SPEEDS=[1,4,16],MAXMSG=40,
 HELP="I understand a fixed set of commands, not free text. Try: play, pause, faster, slower, speed 4, go to tick 300, new seed 42, reset, growth 0.8, caution 20%, status, what happened, why was sim-5 rejected, explain sim-5, fly to codeximmortalmaster. To fly to a simulated building, say fly to sim-5 (it needs ?sim3d=on in the address).",
 EXAMPLES=["help","play","pause","faster","status","what happened"];
function norm(t){return String(t||"").toLowerCase().replace(/[^a-z0-9.%\-\s?']/g," ").replace(/\s+/g," ").trim();}
function toInt(s){return parseInt(s,10);}
function parse(text){var t=norm(text),m;
 if(!t)return {intent:"empty"};
 if(/^(help|\?|commands|what can i (say|do))/.test(t))return {intent:"help"};
 m=/^(?:(?:go to|jump to|skip to|rewind to|set)\s+)?tick\s*(?:to\s*)?(\d{1,7})$/.exec(t)||/^(?:go to|jump to|skip to|rewind to)\s+(\d{1,7})$/.exec(t);
 if(m)return {intent:"go",tick:toInt(m[1])};
 m=/^(?:set\s+)?(growth|caution)\s*(?:to|=|:|at)?\s*(\d*\.?\d+)\s*(%)?$/.exec(t);
 if(m){var v=parseFloat(m[2]);if(m[3]||v>1)v=v/100;return {intent:"policy",key:m[1],value:Math.round(Math.max(0,Math.min(1,v))*100)/100};}
 m=/^(?:new seed|seed)(?:\s+(?:to\s+)?(\d{1,10}))?$/.exec(t);
 if(m)return {intent:"seed",seed:m[1]?toInt(m[1]):null};
 if(/^(reset|restart|start over)\b/.test(t))return {intent:"reset"};
 m=/^(?:(?:set )?speed(?: to)?\s+(\d+)\s*x?|(\d+)\s*x)$/.exec(t);
 if(m)return {intent:"speed",speed:toInt(m[1]||m[2])};
 if(/^(faster|speed up)$/.test(t))return {intent:"faster"};
 if(/^(slower|slow down)$/.test(t))return {intent:"slower"};
 if(/^(play|start|run|resume|continue|go|play the simulation|start the simulation)$/.test(t))return {intent:"play"};
 if(/^(pause|stop|halt|freeze)\b/.test(t))return {intent:"pause"};
 if(/^(status|summary|state|how is the city|how'?s the city)\b/.test(t))return {intent:"status"};
 if(/^(what happened|what is happening|what'?s happening|latest|recent|events?|log|news)\b/.test(t))return {intent:"recent"};
 m=/^(?:why\s+(?:was|is|did)\s+|explain\s+|tell me about\s+)(sim-\d{1,6})\b/.exec(t);
 if(m)return {intent:"explain",id:m[1],why:/^why/.test(t)};
 m=/^(?:fly to|go to|show me|show|open|find|select|take me to|zoom to)\s+(.{2,60})$/.exec(t);
 if(m)return {intent:"fly",q:m[1]};
 return {intent:"unknown"};}
function findNodes(nodes,q){var out=[],exact=[],i,n,nn,k=norm(q);if(!Array.isArray(nodes)||!k)return out;
 for(i=0;i<nodes.length;i++){n=nodes[i];if(!n||n.vis==="private"||typeof n.name!=="string")continue;nn=norm(n.name);
  if(nn===k)exact.push(n);else if(nn.indexOf(k)>=0)out.push(n);}
 return exact.length?exact:out;}
function status(s,E){var m=E.summary(s);return "Seed "+s.seed+", tick "+s.tick+". "+m.total+" of "+E.LIMITS.maxActive+" simulated buildings ("+m.phases.building+" building, "+m.phases.active+" active, "+m.phases.renovating+" renovating), "+m.agents+" simulated agents, "+m.archived+" retired. Growth "+s.policy.growth+", caution "+s.policy.caution+".";}
function nameOf(s,id){var k;for(k=0;k<s.b.length;k++)if(s.b[k].id===id)return s.b[k].name;for(k=s.archive.length-1;k>=0;k--)if(s.archive[k].id===id)return s.archive[k].name;return id;}
function recent(s){if(!s.log.length)return "Nothing has happened yet. Say play.";var out=[],i=s.log.length-1,e;
 for(;i>=0&&out.length<3;i--){e=s.log[i];out.push("tick "+e.tick+": "+e.type+" "+nameOf(s,e.id)+" ("+e.cause+")");}
 return out.join(". ")+".";}
function explain(s,id,why){var evs=s.log.filter(function(e){return e.id===id;}),b=s.b.filter(function(x){return x.id===id;})[0],a=s.archive.filter(function(x){return x.id===id;})[0],last=evs[evs.length-1];
 if(!evs.length&&!b&&!a)return "I have no record of "+id+" at tick "+s.tick+". It may not exist yet, or it may have aged out of the event log.";
 if(why&&last)return id+" ("+nameOf(s,id)+"): "+last.type+" at tick "+last.tick+" because "+last.cause+".";
 var out=id+" is "+nameOf(s,id)+". ";
 if(b)out+="It is "+b.phase+", born at tick "+b.born+", with "+b.agents+" simulated agents. ";
 else if(a)out+="It was retired at tick "+a.retired+". ";
 else out+="It was proposed but not built. ";
 if(evs.length)out+="History: "+evs.map(function(e){return "tick "+e.tick+" "+e.type+" ("+e.cause+")";}).join("; ")+".";
 return out;}
function run(text,env){var p=parse(text),E=env.E,a=env.api,s;
 function cur(){return env.state();}
 switch(p.intent){
  case "empty":return "Type a command, or say help.";
  case "help":return HELP;
  case "play":a.play();return "Playing at "+a.getSpeed()+"x. Say pause to stop.";
  case "pause":a.pause();return "Paused at tick "+cur().tick+".";
  case "speed":if(SPEEDS.indexOf(p.speed)<0)return "Speeds are 1, 4 and 16.";a.setSpeed(p.speed);return "Speed set to "+p.speed+"x.";
  case "faster":case "slower":{var i=SPEEDS.indexOf(a.getSpeed()),j=p.intent==="faster"?Math.min(SPEEDS.length-1,i+1):Math.max(0,i-1);if(j!==i)a.setSpeed(SPEEDS[j]);
   return j===i?"Already at "+SPEEDS[j]+"x, the "+(p.intent==="faster"?"fastest":"slowest")+" speed.":"Speed set to "+SPEEDS[j]+"x.";}
  case "go":{var t=Math.min(p.tick,E.LIMITS.maxTick);a.go(t);return "Went to tick "+t+(p.tick>t?" (the limit)":"")+". "+status(cur(),E);}
  case "seed":a.newSeed(p.seed===null?undefined:p.seed);s=cur();return "New seed "+s.seed+", back at tick 0. Say play to watch it grow.";
  case "reset":a.reset();return "Reset to tick 0 with seed "+cur().seed+".";
  case "policy":a.setPolicy(p.key,p.value);return "Set "+p.key+" to "+p.value+" and replayed to tick "+cur().tick+". "+status(cur(),E);
  case "status":return status(cur(),E);
  case "recent":return recent(cur());
  case "explain":return explain(cur(),p.id,p.why);
  case "fly":{var qn=norm(p.q);
   if(/^sim-\d{1,6}$/.test(qn)){var sm=env.sim3d;
    if(!sm||!sm.active())return "Simulated buildings are drawn in 3D only when the address has ?sim3d=on. Say explain "+qn+" to read about it here.";
    return sm.flyTo(qn)?"Flying to "+qn+" in the simulated plot.":"I have no building "+qn+" in the city right now. Say status to see what exists.";}
   var c=findNodes(env.nodes,p.q);
   if(!c.length)return "No building matches \""+p.q+"\". Try part of a name, such as the repository name.";
   if(c.length>1)return c.length+" buildings match: "+c.slice(0,5).map(function(n){return n.name;}).join(", ")+(c.length>5?", and more":"")+". Be more specific.";
   return env.select(c[0])?"Opened "+c[0].name+" in the details panel.":"I found "+c[0].name+" but could not open it from here. Use the list view below the city.";}
  default:return "I did not understand that. Say help to see the commands.";}}
function boot(root){var doc=root.document;if(!doc)return;
 function ready(){try{build(root,doc);}catch(e){try{console.warn("city console: "+e.message);}catch(x){}}}
 if(doc.readyState==="loading")doc.addEventListener("DOMContentLoaded",ready);else ready();}
function build(root,doc){
 var E=root.CityEngine,D=root.__dock,nodes=null;
 try{nodes=typeof NODES!=="undefined"?NODES:null;}catch(e){nodes=null;}
 if(!E||!D||!D.api||!nodes||doc.getElementById("cx-console"))return;
 var dock=doc.getElementById("cx-dock"),anchor=doc.querySelector(".key")||(dock&&dock.nextSibling)||null,host=(anchor&&anchor.parentNode)||(dock&&dock.parentNode);if(!host)return;
 function el(t,a,x){var e=doc.createElement(t),k;if(a)for(k in a)if(Object.prototype.hasOwnProperty.call(a,k))e.setAttribute(k,a[k]);if(x!==undefined)e.textContent=x;return e;}
 var box=el("section",{id:"cx-console","aria-label":"City console"}),count=0;
 var note=el("p",{"class":"cx-console-note"});note.appendChild(el("span",{"class":"cx-tag"},"SIMULATION"));
 note.appendChild(doc.createTextNode("City console: type a command to play with the sandbox city. It is not an AI. It understands a fixed list of commands and answers from this page's own data. Nothing you type is sent anywhere or stored."));
 box.appendChild(note);
 var logEl=el("ul",{"class":"cx-console-log",role:"log","aria-label":"Console conversation","aria-live":"polite"});box.appendChild(logEl);
 function add(who,text){var li=el("li",{"class":who==="You"?"cx-you":"cx-city"});li.appendChild(el("strong",null,who+": "));li.appendChild(doc.createTextNode(text));logEl.appendChild(li);count++;
  while(count>MAXMSG&&logEl.firstChild){logEl.removeChild(logEl.firstChild);count--;}if(logEl.scrollHeight!==undefined)logEl.scrollTop=logEl.scrollHeight;}
 function select(n){var l=doc.getElementById("list");if(!l||!l.querySelectorAll)return false;var bs=[].slice.call(l.querySelectorAll("button")),i;
  for(i=0;i<bs.length;i++)if((bs[i].textContent||"").indexOf(n.name)>=0){bs[i].click();return true;}return false;}
 var env={E:E,api:D.api,state:function(){return D.state();},nodes:nodes,select:select,get sim3d(){return root.__sim3d||null;}};
 function submit(text){text=String(text||"").slice(0,200);if(!text.trim())return;add("You",text);var r;try{r=run(text,env);}catch(e){r="Something went wrong running that command.";}add("City",r);}
 var form=el("form",{"class":"cx-console-form"}),lab=el("label",{"for":"cx-console-input","class":"cx-sr"},"Console command"),inp=el("input",{type:"text",id:"cx-console-input",autocomplete:"off",maxlength:"200",placeholder:"Try: play, status, go to tick 300"}),go=el("button",{type:"submit"},"Send");
 form.appendChild(lab);form.appendChild(inp);form.appendChild(go);
 form.addEventListener("submit",function(e){if(e&&e.preventDefault)e.preventDefault();var v=inp.value;inp.value="";submit(v);});
 box.appendChild(form);
 var chips=el("div",{"class":"cx-row"});EXAMPLES.forEach(function(x){var b=el("button",{type:"button"},x);b.addEventListener("click",function(){submit(x);});chips.appendChild(b);});box.appendChild(chips);
 add("City","Ready. Say help to see what I understand.");
 host.insertBefore(box,anchor&&anchor.parentNode===host?anchor:null);
 root.__console={run:function(t){submit(t);},messages:function(){return count;}};}
return {parse:parse,run:run,findNodes:findNodes,status:status,HELP:HELP,boot:boot};
});
