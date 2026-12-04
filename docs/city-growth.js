/* city-growth.js: adds a small simulated "Civic Quarter" to the city from city-growth.json (cafe, restaurant, grocery, market, school, clinic).
   Everything here is a concept illustration with evidence label "simulation". It is not a running agent swarm and not a real business.
   How it works: it wraps fetch("city.js") like city-sites.js does. If city-growth.json has entries that pass the checks below, it adds one district row to the
   layout table and one drawing branch to buildNode, then adds the entries to NODES and DISTRICTS before city.js starts. If any anchor is missing, the patched
   code does not parse, or the file is invalid, it warns in the console and the city loads exactly as before.
   Rules checked here (and again offline by tools/city_growth/growth_tool.py): kind from a fixed list, evidence label simulation only, at most 12 buildings,
   generation depth at most 5, at most 4 children per parent, no forbidden capability, text fields present. The disclaimer sentence is added by this file and cannot be removed by data.
   Visibility: status approved is drawn. status proposed is drawn only with ?growth=preview. rejected and retired are never drawn.
   ?epoch=N draws only entries from epoch N or earlier (a replay by reloading). ?growth=off turns the whole layer off.
   Not yet verified in a real browser: layout of the new district and the six building shapes still need a screenshot check. */
(function(){
"use strict";
var qs=location.search;
if(/[?&]growth=off\b/.test(qs))return;
if(typeof NODES==="undefined"||typeof DISTRICTS==="undefined"||!window.fetch||typeof Response==="undefined")return;
var MAXN=12,MAXD=5,MAXC=4,
 KINDS=["cafe","restaurant","grocery","market","school","clinic"],
 STAT=["proposed","approved","rejected","retired"],
 TYPES=["module","prototype","registry_agent","doc","repo"],
 FORB=["brokerage","contract_execution","custody","customer_messaging","e_signature","email_send","exchange_order","live_connector","money_movement","payment","production_deploy","refund","trade_execution","wallet"],
 PUBR=["codeximmortalagent","codeximmortalmaster","codeximmortal-homelab-starter","codeximmortal-investor-hub","codeximmortal-model-lab","codex-local-llm","CodexImmortal-ImmortalOS","codeximmortal-mcp","codeximmortal-commerceos"],
 REPO="https://github.com/calebfbyker-lab/codeximmortal-investor-hub/",
 DISC="This is a simulated proposal, not a built or operating business. No customers, revenue, permits or running agents are claimed, and the tools listed are inputs the proposal names, not proof that anything ran.";
var preview=/[?&]growth=preview\b/.test(qs),em=/[?&]epoch=(\d{1,2})\b/.exec(qs),EP=em?parseInt(em[1],10):99;
var of=window.fetch,data=null,acc=[],bad=[],held=0,fut=0,maxEpoch=0;
function warn(m){try{console.warn("city growth: "+m);}catch(e){}}
function isStr(s,max){return typeof s==="string"&&s.length>0&&s.length<=max;}
function safePath(p){return typeof p==="string"&&/^[A-Za-z0-9_.\/-]{1,80}$/.test(p)&&p.indexOf("..")<0&&p.charAt(0)!=="/";}
function chk(b,seen,exist){
 var i,t,c;
 if(!b||typeof b!=="object")return "not an object";
 if(!(typeof b.id==="string"&&/^gr-[a-z0-9-]{3,40}$/.test(b.id)))return "bad id";
 if(exist[b.id]||seen[b.id])return "duplicate id "+b.id;
 if(KINDS.indexOf(b.kind)<0)return "unknown kind "+b.kind;
 if(!isStr(b.name,60))return "bad name";
 if(b.ev!=="simulation")return "evidence label must be simulation";
 if(STAT.indexOf(b.status)<0)return "bad status";
 if(!(Number.isInteger(b.epoch)&&b.epoch>=1&&b.epoch<=99))return "bad epoch";
 if(!(Number.isInteger(b.seed)&&b.seed>=0&&b.seed<=99999))return "bad seed";
 if(!isStr(b.what,400)||!isStr(b.why,400)||!isStr(b.not,400))return "what, why and not are required";
 if(!isStr(b.proposed_by,100))return "proposed_by is required";
 if(b.parent!==null&&!isStr(b.parent,44))return "bad parent";
 if(!Array.isArray(b.tools)||b.tools.length>8)return "tools must be a list of at most 8";
 for(i=0;i<b.tools.length;i++){t=b.tools[i];
  if(!t||typeof t!=="object"||TYPES.indexOf(t.type)<0||!isStr(t.ref,60)||!isStr(t.label,160))return "bad tool entry";
  if(t.path!==undefined&&!safePath(t.path))return "bad tool path";
  if(t.repo!==undefined&&PUBR.indexOf(t.repo)<0)return "tool repo is not a public repository";}
 c=b.capabilities||[];
 if(!Array.isArray(c))return "capabilities must be a list";
 for(i=0;i<c.length;i++)if(FORB.indexOf(c[i])>=0)return "forbidden capability "+c[i];
 return "";}
function validate(d){
 var cand=[],seen={},exist={},i,b,e;
 if(!d||d.version!==1||!Array.isArray(d.buildings)){bad.push("file shape");return;}
 NODES.forEach(function(n){exist[n.id]=1;});
 for(i=0;i<d.buildings.length;i++){b=d.buildings[i];e=chk(b,seen,exist);
  if(e){bad.push((b&&b.id?b.id:"#"+i)+": "+e);continue;}
  seen[b.id]=1;cand.push(b);if(b.epoch>maxEpoch)maxEpoch=b.epoch;}
 cand.sort(function(a,c){return (a.epoch-c.epoch)||(a.id<c.id?-1:1);});
 var by={},kids={};
 cand.forEach(function(b2){
  if(b2.status==="rejected"||b2.status==="retired")return;
  if(b2.status==="proposed"&&!preview){held++;return;}
  if(b2.epoch>EP){fut++;return;}
  var depth=0;
  if(b2.parent!==null){var p=by[b2.parent];
   if(!p||p.b.epoch>=b2.epoch){bad.push(b2.id+": parent "+b2.parent+" is not shown or is not from an earlier epoch");return;}
   depth=p.depth+1;
   if(depth>MAXD){bad.push(b2.id+": generation "+depth+" is over the limit of "+MAXD);return;}
   if((kids[b2.parent]||0)>=MAXC){bad.push(b2.id+": parent already has "+MAXC+" children");return;}}
  if(acc.length>=MAXN){bad.push(b2.id+": city growth is capped at "+MAXN+" buildings");return;}
  if(b2.parent!==null)kids[b2.parent]=(kids[b2.parent]||0)+1;
  by[b2.id]={b:b2,depth:depth};
  acc.push({id:b2.id,d:"civic",name:b2.name,type:"civic",kind:b2.kind,vis:"design",ev:"simulation",gseed:b2.seed,
   what:b2.what,why:b2.why,not:b2.not+" "+DISC,
   growth:{status:b2.status,epoch:b2.epoch,depth:depth,parent:b2.parent,tools:b2.tools,by:b2.proposed_by,env:b2.source_env_template||null,review:b2.review||null}});});}
var A1="proto:{c:[-50,-36],cols:3,sp:10}};",A2='else if(t==="site"){o.total=n.top;';
var CIVIC=String.raw`else if(t==="civic"){var gk=n.kind,gs=(n.gseed|0),gj=(gs%3)*.3,gp=gs%2,gq;o.total=n.top;
 if(gk==="cafe"){y=zig(n,[{w:4.8+gj,d:4,h:2.4,k:"s",trees:1},{w:3.8+gj,d:3.2,h:2.2,k:"G"}],o);palm(T,x+3.6,0,z+2.6,3.6+gp,fade,gs);palm(T,x-3.6,0,z+2.6,3.2,fade,gs+1);}
 else if(gk==="restaurant"){y=zig(n,[{w:6.8+gj,d:5,h:2.6,k:"s",trees:1},{w:5.4+gj,d:4,h:2.8,k:"G"},{w:3.4,d:3,h:2,k:"s"}],o);for(gq=0;gq<4;gq++)column(T,x-3+gq*2,0,z+3.2,3.2,.22,fade,gs+gq);}
 else if(gk==="grocery"){y=zig(n,[{w:8.4,d:6.2,h:3.2,k:"G",trees:1},{w:6.4+gj,d:4.6,h:2.4,k:"G"}],o);for(gq=0;gq<5;gq++)column(T,x-3.6+gq*1.8,0,z+4,3,.2,fade,gs+gq);box(T,x,y,z,2.4,.6,2.4,GOLD,[10,0,0,fade]);}
 else if(gk==="market"){box(T,x,0,z,8,.4,6,SAND2,[1,gs,0,fade]);for(gq=0;gq<6;gq++)column(T,x-3.5+(gq%3)*3.5,.4,z+(gq<3?-2.2:2.2),3.4,.22,fade,gs+gq);box(T,x,3.8,z,8.4,.35,6.6,SAND,[1,gs,0,fade]);box(T,x,4.15,z,8,.2,6.2,FOL,[9,gs,0,fade]);shadowBox(x,z,4,3,4.4);palm(T,x+5,0,z+3.2,3.8,fade,gs);}
 else if(gk==="school"){y=zig(n,[{w:7,d:5,h:3,k:"s"},{w:5.2+gj,d:3.8,h:3,k:"G"},{w:2.6,d:2.6,h:3.4,k:"G"}],o);pyramid(T,x,z,2.6,2.6,y,2.4,GOLD,[10,0,0,fade]);}
 else if(gk==="clinic"){y=zig(n,[{w:6,d:5,h:3,k:"G"},{w:4.6+gj,d:3.8,h:3,k:"G"},{w:3,d:3,h:2.6,k:"G"}],o);box(T,x,y,z,.5,2.2,.5,[.95,.95,1],[2,0,0,0]);box(T,x,y+.85,z,1.7,.5,.5,[.95,.95,1],[2,0,0,0]);}
 else{y=zig(n,[{w:5,d:5,h:3,k:"G"}],o);}}
 `;
function once(s,a){var i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0)throw new Error("anchor mismatch: "+a.slice(0,40));return i;}
function ap(src){var i=once(src,A1);
 src=src.slice(0,i)+"proto:{c:[-50,-36],cols:3,sp:10},civic:{c:[66,40],cols:3,sp:10}};"+src.slice(i+A1.length);
 i=once(src,A2);return src.slice(0,i)+CIVIC+src.slice(i);}
var done=false;
function commit(){if(done)return;done=true;var k,has=false;
 for(k=0;k<DISTRICTS.length;k++)if(DISTRICTS[k].id==="civic")has=true;
 if(!has)DISTRICTS.push({id:"civic",name:"Civic Quarter (simulated)",color:"#8a6fd1"});
 acc.forEach(function(n){NODES.push(n);});}
var loading=null;
function loadData(){if(loading)return loading;
 loading=of.call(window,"city-growth.json",{cache:"no-cache"}).then(function(r){return r.ok?r.json():null;}).then(function(d){
  data=d||false;if(d)validate(d);if(bad.length)warn(bad.join("; "));}).catch(function(e){data=false;warn(e.message);});
 return loading;}
window.fetch=function(u,o){
 if(u==="city.js"){var a=arguments,self=this;
  return loadData().then(function(){return of.apply(self,a);}).then(function(r){
   if(!r.ok||!acc.length)return r;
   return r.text().then(function(t){var out=null;
    try{out=ap(t);new Function(out);}catch(e){warn("skipped: "+e.message);out=null;acc=[];}
    if(out===null)return new Response(t,{status:200,headers:{"Content-Type":"text/javascript"}});
    commit();return new Response(out,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
 return of.apply(this,arguments);};
function el(t,a,x){var e=document.createElement(t),k;if(a)for(k in a)if(Object.prototype.hasOwnProperty.call(a,k))e.setAttribute(k,a[k]);if(x!==undefined)e.textContent=x;return e;}
function toolLink(t){if(t.path)return REPO+"blob/main/docs/"+t.path;if(t.repo)return "https://github.com/calebfbyker-lab/"+t.repo;return null;}
function nameOf(id){var k;for(k=0;k<acc.length;k++)if(acc[k].id===id)return acc[k].name;return id;}
var applying=false;
function decorate(){var p=document.getElementById("panel");if(!p||applying)return;
 var h=p.querySelector("h2"),n=null,k;if(h)for(k=0;k<acc.length;k++)if(acc[k].name===h.textContent)n=acc[k];
 var old=p.querySelector("#gr-prov");if(old&&n&&old.getAttribute("data-id")===n.id)return;if(old)old.remove();if(!n)return;
 applying=true;
 var g=n.growth,box=el("div",{id:"gr-prov","data-id":n.id}),ul=el("ul",{style:"margin:0;padding-left:18px"});
 box.appendChild(el("h3",null,"Simulated proposal: provenance"));
 box.appendChild(el("p",{"class":"meta"},"Status: "+g.status+(g.status==="proposed"?" (not approved by a human yet)":"")+" \u00b7 epoch "+g.epoch+" \u00b7 generation "+g.depth+" of "+MAXD+(g.parent?" \u00b7 grown from "+nameOf(g.parent):" \u00b7 root proposal")));
 box.appendChild(el("p",{"class":"meta"},"Proposed by: "+g.by+(g.env?" \u00b7 arena template named: "+g.env:"")));
 box.appendChild(el("h3",null,"Inputs this proposal names"));
 g.tools.forEach(function(t){var li=el("li"),u=toolLink(t);
  if(u)li.appendChild(el("a",{href:u,style:"color:var(--link)"},t.label));else li.appendChild(document.createTextNode(t.label+" (no public link)"));
  ul.appendChild(li);});
 if(!g.tools.length)ul.appendChild(el("li",null,"None named. [unknown]"));
 box.appendChild(ul);
 box.appendChild(el("p",{"class":"meta"},"Naming a module, prototype or registry entry here does not mean it ran. Registry entries are roles, not running agents."));
 p.appendChild(box);applying=false;}
function withParam(k,v){try{var u=new URL(location.href);u.searchParams.set(k,v);u.hash="";return u.toString();}catch(e){return "#";}}
function bar(){var cap=document.querySelector(".stage-caption");if(!cap||!data||document.getElementById("gr-bar"))return;
 if(!acc.length&&!held)return;
 var b=el("div",{id:"gr-bar","class":"meta",style:"margin:6px 0"}),msg,e;
 if(acc.length)msg="Simulated growth: "+acc.length+" concept building"+(acc.length===1?"":"s")+" in the violet Civic Quarter"+(EP<99?" (epoch "+EP+" or earlier)":"")+(preview?", including proposals not yet approved":"")+". ";
 else msg=held+" simulated proposal"+(held===1?"":"s")+" await human review and are not drawn. ";
 b.appendChild(document.createTextNode(msg));
 if(acc.length&&maxEpoch>1){b.appendChild(document.createTextNode("Replay: "));
  for(e=1;e<=maxEpoch;e++){b.appendChild(el("a",{href:withParam("epoch",e),style:"color:var(--link);margin-right:8px"},"epoch "+e));}
  b.appendChild(el("a",{href:withParam("epoch",99),style:"color:var(--link);margin-right:8px"},"all"));}
 if(!preview&&held)b.appendChild(el("a",{href:withParam("growth","preview"),style:"color:var(--link);margin-right:8px"},"preview proposals"));
 b.appendChild(el("a",{href:withParam("growth","off"),style:"color:var(--link)"},"hide growth"));
 cap.parentNode.insertBefore(b,cap.nextSibling);}
function note(){var l=document.querySelector(".legend");if(!l||document.getElementById("cx-growth-note"))return;var s=document.createElement("span");s.id="cx-growth-note";
 s.textContent=" Violet buildings in the Civic Quarter (cafes, restaurants, grocery, market, school, clinic) are simulated proposals from city-growth.json. Each is a concept illustration: none exists, none sells anything, and the registry entries named in its panel are roles, not running agents.";l.appendChild(s);}
function ready(){var p=document.getElementById("panel");if(p&&window.MutationObserver)new MutationObserver(decorate).observe(p,{childList:true});
 loadData().then(function(){bar();if(acc.length)note();});}
window.__growth={accepted:function(){return acc.map(function(n){return n.id;});},problems:function(){return bad.slice();},held:function(){return held;},later:function(){return fut;},loaded:function(){return !!data;}};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",ready);else ready();
})();
