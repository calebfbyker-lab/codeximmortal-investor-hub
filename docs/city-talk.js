/* city-talk.js: scripted agent conversations inside the city. Load it after city-style.js (or city-motion-fix.js) and before city-upgrade.js.
   It replaces the old text-box investor demo. The words come from docs/city-talk.json, which is written from this data room's own
   documents. They are performed by registry figures and by the five role figures. They are NOT generated live and are NOT observed agent work.
   What you see: figures walk to a spot on a road, face each other, and speak in turn through speech bubbles. When a line names a
   building, a floating marker appears above it and a line runs from the speaker to it. Gold markers are proposals for upgrades.
   Add ?talk=off to the address to switch it off. Two small anchors in city.js are patched; if either is missing, the scenes still run as
   text with no figures and no markers, and the console logs "city talk: skipped <name>". */
(function(){
"use strict";
if(typeof NODES==="undefined"||!window.fetch||/[?&]talk=off\b/.test(location.search))return;
var of=window.fetch;
function one(s,a,b,nm){var i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0){console.warn("city talk: skipped "+nm);return s;}return s.slice(0,i)+b+s.slice(i+a.length);}
var HOOK="var dynTk=dynScene;dynScene=function(tm){dynTk(tm);try{var T=window.__talk;if(T&&T.frame)T.frame({tm:tm,D:D,DL:DL,box:box,boxT:boxT,lineSeg:lineSeg,reduced:reduced,"+
"proj:function(x,y,z){var p=xf(VP,x,y,z,1);return p[3]>0?[(p[0]/p[3]*.5+.5)*cw,(1-(p[1]/p[3]*.5+.5))*ch]:null;},"+
"agent:function(id){return CMAP[id]||null;},role:function(id){for(var i=0;i<CH.length;i++)if(CH[i].role&&CH[i].role.id===id)return CH[i];return null;},"+
"fly:function(o){try{flyTo(o);}catch(e){}},walk:crxWalk,path:crxPath,near:crxNear,V:V});}catch(e){}};";
var TICK="try{if(window.__talk&&window.__talk.tick)window.__talk.tick(dt);}catch(e){}";
function ap(src){
 var a="var GATE80=0,GATE81=0;",b=" RUN.slice().forEach(function(r){var g=r.A[r.i];";
 src=one(src,a,a+HOOK,"scene hook");
 src=one(src,b,TICK+b,"movement hook");
 return src;}
window.fetch=function(u,o){
 if(u==="city.js"){return of.call(this,u,o).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var out;
  try{out=ap(t);new Function(out);}catch(e){console.warn("city talk: skipped all, "+e.message);out=t;}
  return new Response(out,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
 return of.apply(this,arguments);};

var S={sc:[],i:-1,ph:"idle",pt:0,li:0,lt:-1,play:false,follow:true,ctx:null,hook:false,M:[],board:[],tr:[],shown:[],marks:[],cur:[],last:0,t0:0,started:false,note:""};
var NAMES={},nodeById={},bub={},chip={},ui={};
NODES.forEach(function(n){nodeById[n.id]=n;});
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e;}
function nm(k){if(k.indexOf("role:")===0){var id=k.slice(5),r=ROLES.filter(function(x){return x.id===id;})[0];return r?r.name:id;}return NAMES[k]?NAMES[k]:k;}
function isRole(k){return k.indexOf("role:")===0;}
function who(k){if(!S.ctx)return null;return isRole(k)?S.ctx.role(k.slice(5)):S.ctx.agent(k);}
function dur(L){return Math.max(3.4,1.2+L.say.length*.048);}
function announce(t){var l=document.getElementById("live");if(l)l.textContent=t;}

function along(V,v,prev,minD){var acc=0,cur=v,pr=prev,g=0;while(acc<minD&&g++<14){var nb=V[cur].a,nx=-1,d=0,i;for(i=0;i<nb.length;i++){if(nb[i][0]!==pr){nx=nb[i][0];d=nb[i][1];break;}}if(nx<0)break;acc+=d;pr=cur;cur=nx;}return [cur,pr];}
function setupMeet(sc,instant){
 var C=S.ctx,V=C.V,ids=sc.cast.filter(function(k){return !isRole(k);}),ag=ids.map(function(k){return C.agent(k);}).filter(function(a){return a;});
 S.M=[];if(!ag.length||!V||!V.length)return;
 var post=ag.filter(function(a){return a.post;})[0],n=nodeById[sc.near],ref=post||n||ag[0],base=C.near(ref.x,ref.z),cur=base,prev=-1,placed=0;
 ag.forEach(function(a){var tv;
  if(a.post){tv=C.near(a.x,a.z);S.M.push({a:a,tv:tv,done:true,g:false});return;}
  if(placed>0||post){var r=along(V,cur,prev,2.8);cur=r[0];prev=r[1];}
  placed++;tv=cur;var m={a:a,tv:tv,done:false,g:false};S.M.push(m);
  if(instant){a.x=V[tv].x;a.z=V[tv].z;m.done=true;}});}
function grab(m){var C=S.ctx,a=m.a;a.busy=1;a.cxg=1;a.path=C.path(C.near(a.x,a.z),m.tv);a.pi=0;a.cxw=1;a.st="goto";a.act="walking to a scripted scene";m.g=true;}
function release(){S.M.forEach(function(m){var a=m.a;if(m.g||a.cxg){a.busy=0;a.cxw=0;a.cxg=0;a.mv=0;a.st="idle";a.t=1+Math.random()*2;a.act="standing on a road";}});S.M=[];}
function face(){var n=S.M.length;S.M.forEach(function(m,i){if(!m.done)return;var p=S.M[(i+1)%n].a;if(p===m.a&&n>1)return;if(p!==m.a)m.a.yaw=Math.atan2(p.x-m.a.x,p.z-m.a.z);});}
function tick(dt){if(!S.ctx||S.ph!=="gather")return;S.M.forEach(function(m){if(m.g&&m.a.cxw){if(S.ctx.walk(m.a,dt)){m.a.cxw=0;m.a.mv=0;m.done=true;}}});}

function mark(id,kind){var n=nodeById[id];if(!n)return;var m=S.marks.filter(function(x){return x.id===id;})[0];
 if(m){m.sc=S.i;if(kind==="proposal")m.kind=kind;}else S.marks.push({id:id,n:n,kind:kind,sc:S.i});}
function showLine(L){var name=nm(L.who);S.tr.push({n:name,t:L.say});renderTr();
 S.shown=S.shown.filter(function(s){return s.k!==L.who;});S.shown.push({k:L.who,t:L.say,n:name});if(S.shown.length>2)S.shown.shift();
 S.cur=(L.show||[]).slice();(L.show||[]).forEach(function(id){mark(id,"idea");});
 if(L.proposal){mark(L.proposal.at,"proposal");S.cur.push(L.proposal.at);S.board.push({t:L.proposal.title,w:L.proposal.why,s:L.proposal.source,sc:S.sc[S.i].title});renderBoard();}
 announce(name+" (scripted): "+L.say);}
function start(i){release();S.i=i;S.ph="gather";S.pt=0;S.li=0;S.lt=-1;S.tr=[];S.shown=[];S.cur=[];renderTr();renderChips();
 var sc=S.sc[i];if(S.ctx){setupMeet(sc,!!S.ctx.reduced);if(S.follow){var f=null,k;for(k=0;k<sc.cast.length&&!f;k++)f=who(sc.cast[k]);if(f)S.ctx.fly(f);}}
 setStatus();}
function step(){var nw=performance.now()/1000,dt=Math.min(.5,nw-S.last);S.last=nw;if(!S.sc.length)return;
 if(!S.started){var ready=window.__crx&&window.__crx.count&&window.__crx.count()>0;if((S.hook&&ready)||nw-S.t0>14){S.started=true;S.play=true;setStatus();}else return;}
 if(!S.play)return;
 if(S.i<0){start(0);return;}
 var sc=S.sc[S.i];S.pt+=dt;face();
 if(S.ph==="gather"){var ok=true;S.M.forEach(function(m){if(!m.done){ok=false;if(!m.g&&!m.a.busy)grab(m);}});
  if((ok&&S.pt>.6)||S.pt>25){S.ph="talk";S.pt=0;S.li=0;S.lt=-1;}}
 else if(S.ph==="talk"){if(S.lt!==S.li){S.lt=S.li;showLine(sc.lines[S.li]);S.pt=0;}
  if(S.pt>dur(sc.lines[S.li])){S.li++;if(S.li>=sc.lines.length){S.ph="end";S.pt=0;}}}
 else if(S.ph==="end"){if(S.pt>3){release();S.shown=[];S.cur=[];if(S.i+1<S.sc.length)start(S.i+1);else{S.play=false;S.ph="done";setStatus();}}}}

function renderTr(){if(!ui.tr)return;ui.tr.textContent="";S.tr.forEach(function(r){var li=el("li");li.appendChild(el("strong",null,r.n+": "));li.appendChild(document.createTextNode(r.t));ui.tr.appendChild(li);});ui.tr.scrollTop=ui.tr.scrollHeight;}
function renderBoard(){if(!ui.bd)return;ui.bd.textContent="";if(!S.board.length){ui.bd.appendChild(el("li","meta","Proposals appear here as the scenes reach them."));return;}
 S.board.forEach(function(p){var li=el("li");li.appendChild(el("strong",null,p.t));li.appendChild(el("div","meta","Why: "+p.w+" Source: "+p.s+". From the scene \""+p.sc+"\"."));ui.bd.appendChild(li);});}
function renderChips(){if(!ui.chips)return;ui.chips.forEach(function(b,i){b.setAttribute("aria-pressed",String(i===S.i));});}
function setStatus(){if(!ui.st)return;var t;if(!S.sc.length)t="Loading scenes.";else if(S.ph==="done")t="All scenes played.";else if(!S.started)t="Waiting for the city to load.";else if(!S.play)t="Paused.";else if(S.i>=0)t="Scene "+(S.i+1)+" of "+S.sc.length+": "+S.sc[S.i].title+(S.ph==="gather"?" (figures are walking to the spot)":"");else t="Starting.";
 if(!S.hook&&S.started)t+=" The in-city view is not available in this build, so the scenes show as text only.";ui.st.textContent=t;if(ui.tg)ui.tg.textContent=S.play?"Pause":(S.ph==="done"?"Replay all":"Play all");}
function build(){var stage=document.getElementById("stage");if(!stage||!stage.parentNode)return;
 var st=el("style");st.textContent=".cx-bub{position:absolute;left:0;top:0;width:max-content;max-width:250px;background:rgba(16,23,42,.95);color:#e8ecf5;border:1px dashed #8fb0ff;border-radius:10px;padding:6px 9px;font:12.5px/1.35 system-ui,sans-serif;pointer-events:none;will-change:transform}.cx-bub b{display:block;color:#ffd88a;font-size:12px}.cx-bub i{color:#93a0bd;font-size:10px;font-style:normal;font-weight:400}.cx-mk{position:absolute;left:0;top:0;white-space:nowrap;background:rgba(36,64,122,.92);color:#fff;border:1px solid #7fa2ff;border-radius:9px;padding:1px 7px;font:11px system-ui,sans-serif;pointer-events:none;will-change:transform}.cx-mk.pr{border-color:#e0b84a;background:rgba(90,74,20,.94)}#cx-talk{margin:10px 0}#cx-talk h2{margin:0 0 4px;font-size:18px}#cx-talk .row{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}#cx-talk button{background:#141b2e;color:#e8ecf5;border:1px solid #33405f;border-radius:16px;padding:5px 12px;font-size:13px}#cx-talk button[aria-pressed=true]{background:#24407a;border-color:#7fa2ff}#cx-talk ol,#cx-talk ul{margin:6px 0;padding-left:20px}#cx-talk ol{max-height:170px;overflow:auto;border:1px solid #2a3552;border-radius:6px;padding:6px 6px 6px 24px}#cx-talk li{margin:3px 0;font-size:14px}#cx-talk .meta{font-size:13px}";
 document.head.appendChild(st);
 S.layer=el("div");S.layer.style.cssText="position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none;z-index:4";stage.appendChild(S.layer);
 var sec=el("section","box");sec.id="cx-talk";sec.setAttribute("aria-label","Scripted agent conversations");
 sec.appendChild(el("h2",null,"Agents talking in the city"));
 ui.note=el("p","meta","Scripted scenes. The words were written from this data room's own documents and are performed by registry figures. They are not generated live and are not observed agent activity.");sec.appendChild(ui.note);
 var row=el("div","row");ui.tg=el("button",null,"Play all");ui.tg.type="button";ui.tg.addEventListener("click",function(){if(S.ph==="done"){S.board=[];S.marks=[];renderBoard();S.started=true;S.play=true;start(0);return;}S.started=true;S.play=!S.play;if(S.play&&S.i<0)start(0);setStatus();});row.appendChild(ui.tg);
 ui.nx=el("button",null,"Next scene");ui.nx.type="button";ui.nx.addEventListener("click",function(){S.started=true;S.play=true;start(S.i+1<S.sc.length?S.i+1:0);});row.appendChild(ui.nx);
 ui.fl=el("button",null,"Camera follows: On");ui.fl.type="button";ui.fl.setAttribute("aria-pressed","true");ui.fl.addEventListener("click",function(){S.follow=!S.follow;ui.fl.setAttribute("aria-pressed",String(S.follow));ui.fl.textContent="Camera follows: "+(S.follow?"On":"Off");});row.appendChild(ui.fl);
 sec.appendChild(row);ui.chipsRow=el("div","row");ui.chips=[];sec.appendChild(ui.chipsRow);if(S.sc.length)addChips();
 ui.st=el("p","meta");sec.appendChild(ui.st);
 sec.appendChild(el("h3",null,"What they are saying"));ui.tr=el("ol");sec.appendChild(ui.tr);
 sec.appendChild(el("h3",null,"Upgrade proposals from the scenes"));ui.bd=el("ul");sec.appendChild(ui.bd);
 sec.appendChild(el("p","meta","Proposals are suggestions written for review, not decisions or work done. Each names the document it comes from."));
 stage.parentNode.insertBefore(sec,stage.nextSibling);renderBoard();setStatus();}
function addChips(){S.sc.forEach(function(sc,i){var b=el("button",null,sc.title);b.type="button";b.setAttribute("aria-pressed","false");b.addEventListener("click",function(){S.started=true;S.play=true;start(i);});ui.chips.push(b);ui.chipsRow.appendChild(b);});}

function bubble(k){var b=bub[k];if(b)return b;var e=el("div","cx-bub"),n=el("b"),t=el("span"),tag=el("i",null," scripted");e.appendChild(n);e.appendChild(t);S.layer.appendChild(e);b=bub[k]={e:e,n:n,t:t,tag:tag,tx:""};return b;}
function mchip(m){var c=chip[m.id];if(c)return c;var e=el("div","cx-mk"+(m.kind==="proposal"?" pr":""));S.layer.appendChild(e);c=chip[m.id]={e:e};return c;}
function frame(c){S.ctx=c;S.hook=true;if(!S.layer)return;var tm=c.tm,W=S.layer.clientWidth||600;
 var last=S.shown.length?S.shown[S.shown.length-1]:null,sp=last?who(last.k):null;
 if(sp&&S.ph==="talk")c.box(c.D,sp.x,.08,sp.z,1.8,.05,1.8,[1,.85,.4],[2,0,0,0]);
 S.marks.forEach(function(m){var n=m.n,act=(m.sc===S.i),on=S.cur.indexOf(m.id)>=0,col=m.kind==="proposal"?[1,.75,.2]:[.4,.9,1],s=act?1:.55,y=n.top+7+(c.reduced?0:Math.sin(tm*1.6+n.seed)*.4);
  c.box(c.D,n.x,n.top,n.z,.12,Math.max(.5,y-n.top-.3),.12,col,[2,0,0,0]);
  c.boxT(c.D,0,0,0,.9*s,.9*s,.9*s,col,[2,0,0,0],c.reduced?0:tm*1.2,.6,n.x,y,n.z);
  if(on&&sp&&S.ph==="talk")c.lineSeg(c.DL,[sp.x,3.4,sp.z],[n.x,y,n.z],col);
  var ch=mchip(m),p=act?c.proj(n.x,y+1.4,n.z):null;
  if(!p){ch.e.style.display="none";return;}
  ch.e.textContent=(m.kind==="proposal"?"Proposal: ":"Idea: ")+n.name+" \u00b7 "+n.ev;ch.e.className="cx-mk"+(m.kind==="proposal"?" pr":"");ch.e.style.display="block";
  ch.e.style.transform="translate("+Math.max(80,Math.min(W-80,p[0])).toFixed(1)+"px,"+p[1].toFixed(1)+"px) translate(-50%,-100%)";});
 Object.keys(bub).forEach(function(k){if(!S.shown.some(function(s){return s.k===k;}))bub[k].e.style.display="none";});
 S.shown.forEach(function(s,ix){var f=who(s.k),b=bubble(s.k),p=f?c.proj(f.x,isRole(s.k)?5.2:4.3,f.z):null;
  if(b.tx!==s.t){b.n.textContent=s.n+" ";b.n.appendChild(b.tag);b.t.textContent=s.t;b.tx=s.t;}
  if(!p){b.e.style.display="none";return;}
  b.e.style.display="block";b.e.style.opacity=(ix===S.shown.length-1)?"1":".72";
  b.e.style.transform="translate("+Math.max(130,Math.min(W-130,p[0])).toFixed(1)+"px,"+p[1].toFixed(1)+"px) translate(-50%,-100%)";});}

fetch("crx-agents.json").then(function(r){return r.ok?r.json():null;}).then(function(d){if(d&&d.agents)d.agents.forEach(function(a){NAMES[a[0]]=a[1];});}).catch(function(){});
fetch("city-talk.json").then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}).then(function(d){if(!d||!d.scenes||!d.scenes.length)return;S.sc=d.scenes;if(d.note&&ui.note)ui.note.textContent=d.note;if(ui.chipsRow&&!ui.chips.length)addChips();setStatus();}).catch(function(e){console.warn("city talk: scenes not loaded: "+e.message);});
S.t0=performance.now()/1000;S.last=S.t0;
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",build);else build();
setInterval(function(){try{step();}catch(e){console.warn("city talk: "+e.message);S.play=false;}},100);
window.__talk={frame:frame,tick:tick,state:function(){return {i:S.i,ph:S.ph,li:S.li,hook:S.hook,play:S.play,marks:S.marks.length,board:S.board.length,scenes:S.sc.length};}};
})();
