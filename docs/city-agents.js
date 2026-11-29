(function(){
"use strict";
var of=window.fetch;if(!of)return;
function ap(src){
 function rep(o,n){var i=src.indexOf(o);if(i<0||src.indexOf(o,i+1)>=0)throw new Error("anchor mismatch: "+o.slice(0,40));src=src.split(o).join(n);}
 rep("function resize(){",String.raw`var CRX=[],CMAP={},CHN=[],V=[],SPN=[],RUN=[],crxN=0,crxIdx=0,crxLast=-1,crxMT=0,crxHand=0,crxChk=0;
var crxLbl=document.createElement("div"),crxTk=document.createElement("div"),crxBox=labels.parentNode||document.body;
crxLbl.className="lb nd";crxLbl.style.display="none";labels.appendChild(crxLbl);
crxTk.style.cssText="position:absolute;left:8px;bottom:36px;max-width:62%;padding:5px 9px;background:rgba(10,14,24,.78);color:#fff;font:12px/1.35 system-ui,sans-serif;border-radius:4px;pointer-events:none;opacity:0;transition:opacity .4s;z-index:6";
crxBox.appendChild(crxTk);
var ZN=["Demand and deals","Service delivery","Digital products","Affiliate and sponsors","Marketplace and community","Finance and proof","Opportunity pipeline"],ZC=[[.85,.55,.3],[.3,.6,.85],[.5,.75,.4],[.8,.45,.65],[.85,.75,.3],[.45,.8,.8],[.7,.55,.85]];
function crxMark(a){if(!a)return [.7,.7,.72];if(/^L5/.test(a))return [1,.85,.3];if(/^L2/.test(a))return [.5,1,.6];if(/^L[01]/.test(a))return /^L0/.test(a)?[1,1,1]:[.4,.7,1];if(/block/.test(a))return [1,.5,.5];if(/human/.test(a))return [1,.7,.3];return [.4,.9,.9];}
function crxSay(t){crxTk.textContent=t;crxTk.style.opacity="1";crxMT=7;var lv=document.getElementById("live");if(lv)lv.textContent=t;}
function crxAV(x,z){V.push({x:x,z:z,a:[]});return V.length-1;}
function crxLink(i,j){var d=Math.hypot(V[i].x-V[j].x,V[i].z-V[j].z);V[i].a.push([j,d]);V[j].a.push([i,d]);}
function crxBuild(){V=[];SPN=[];var R=17.5,N=72,i;
 DISTRICTS.forEach(function(d){var L=LAY[d.id],c=L.c,len=Math.hypot(c[0],c[1]),ux=c[0]/len,uz=c[1]/len,nx=-uz,nz=ux,mh=Math.min(L.half[0],L.half[1]),s1=len-mh*.9,ids=[],s;
  for(s=18;s<s1;s+=4)ids.push(crxAV(ux*s+nx*2.5,uz*s+nz*2.5));
  if(!ids.length)ids.push(crxAV(ux*18+nx*2.5,uz*18+nz*2.5));
  for(i=1;i<ids.length;i++)crxLink(ids[i-1],ids[i]);
  SPN.push({id:d.id,ids:ids});});
 var angs=[];for(i=0;i<N;i++)angs.push({a:i/N*6.2832,j:-1});
 SPN.forEach(function(s,k){var p=V[s.ids[0]],a=Math.atan2(p.z,p.x);if(a<0)a+=6.2832;angs.push({a:a,j:k});});
 angs.sort(function(p,q){return p.a-q.a;});
 var rid=angs.map(function(o){var id=crxAV(Math.cos(o.a)*R,Math.sin(o.a)*R);if(o.j>=0)crxLink(id,SPN[o.j].ids[0]);return id;});
 rid.forEach(function(id,k){crxLink(id,rid[(k+1)%rid.length]);});}
function crxNear(x,z){var b=0,bd=1e9;V.forEach(function(v,i){var dd=Math.hypot(v.x-x,v.z-z);if(dd<bd){bd=dd;b=i;}});return b;}
function crxPath(a,b){var n=V.length,d=[],pr=[],dn=[],i,it;for(i=0;i<n;i++){d.push(1e9);pr.push(-1);dn.push(false);}d[a]=0;
 for(it=0;it<n;it++){var u=-1,bd=1e9;for(i=0;i<n;i++)if(!dn[i]&&d[i]<bd){bd=d[i];u=i;}if(u<0||u===b)break;dn[u]=true;
  V[u].a.forEach(function(e){if(d[u]+e[1]<d[e[0]]){d[e[0]]=d[u]+e[1];pr[e[0]]=u;}});}
 var p=[],c=b;while(c>=0){p.push([V[c].x,V[c].z]);c=pr[c];}return p.reverse();}
function crxNode(id){return NODES.filter(function(n){return n.id===id;})[0];}
function crxGoto(a,vi,then){a.path=crxPath(crxNear(a.x,a.z),vi);a.pi=0;a.st="walk";a.then=then;}
function crxRoam(a){crxGoto(a,Math.floor(Math.random()*V.length),"idle");a.act="walking between roads";}
function crxWalk(a,dt){var p=a.path;if(a.pi>=p.length)return true;var q=p[a.pi],dx=q[0]-a.x,dz=q[1]-a.z,d=Math.hypot(dx,dz),s=2.8*dt;a.mv=1;
 if(d<=s){a.x=q[0];a.z=q[1];a.pi++;return a.pi>=p.length;}a.x+=dx/d*s;a.z+=dz/d*s;a.yaw=Math.atan2(dx,dz);return false;}
function crxInitAgents(d){CRX=[];CMAP={};
 var cm=SPN.filter(function(s){return s.id==="commercial";})[0]||SPN[0],ids=cm.ids,L=ids.length-1;
 GATE80=ids[Math.max(0,L)];GATE81=ids[Math.max(0,L-1)];CHKV=ids[Math.max(0,L-2)];
 d.agents.forEach(function(r,k){var g=r[2],v=V[Math.floor(Math.random()*V.length)],a={kind:"crx",id:r[0],name:r[1],g:g,auth:r[3],x:v.x,z:v.z,yaw:Math.random()*6,col:ZC[g],mk:crxMark(r[3]),ph:k*1.3+g,top:3,w:1,d3:1,st:"idle",t:Math.random()*5,path:[],pi:0,busy:0,mv:0,act:"standing on a road",post:"",chains:[]};
  if(r[0]==="CRX-080"){a.post="human";a.x=V[GATE80].x;a.z=V[GATE80].z;a.st="post";a.act="stands at the human approval gate";}
  if(r[0]==="CRX-081"){a.post="closed";a.x=V[GATE81].x;a.z=V[GATE81].z;a.st="post";a.act="stands behind a closed barrier";}
  CRX.push(a);CMAP[a.id]=a;});
 CHN=d.chains||[];CHN.forEach(function(c){c.ids.forEach(function(id){if(CMAP[id])CMAP[id].chains.push(c);});});}
function crxLeg(r){var g=r.A[r.i],c=r.A[r.i+1];c.st="hold";c.path=[];c.mv=0;c.act="waiting to receive a handoff";
 g.st="goto";g.act="carrying a handoff";var vi=crxNear(c.x,c.z),p=crxPath(crxNear(g.x,g.z),vi),lv=V[vi],dx=c.x-lv.x,dz=c.z-lv.z,dd=Math.hypot(dx,dz);
 if(dd>1.3)p.push([c.x-dx/dd*1.3,c.z-dz/dd*1.3]);g.path=p;g.pi=0;r.ph=0;}
function crxStart(ch){var A=ch.ids.map(function(id){return CMAP[id];});if(A.some(function(a){return !a||a.busy||a.post==="closed";}))return false;
 A.forEach(function(a){a.busy=1;});var r={ch:ch,A:A,i:0,ph:0,t:0,tok:null};RUN.push(r);crxLeg(r);return true;}
function crxRunStep(r,dt){var g=r.A[r.i],c=r.A[r.i+1],last;
 if(r.ph===0){if(crxWalk(g,dt)){g.yaw=Math.atan2(c.x-g.x,c.z-g.z);c.yaw=Math.atan2(g.x-c.x,g.z-c.z);r.ph=1;r.t=0;g.mv=0;
   crxSay(g.id+" "+g.name+" hands over to "+c.id+" "+c.name+". Chain: "+r.ch.n+" ("+r.ch.s+"). Illustration of a documented chain, not observed activity.");}}
 else if(r.ph===1){r.t+=dt;var u=Math.min(1,r.t/1.1);r.tok=[g.x+(c.x-g.x)*u,2.3+Math.sin(u*3.1416)*.8,g.z+(c.z-g.z)*u,c.post==="human"?1:0];
  if(u>=1){r.tok=null;crxHand++;g.busy=0;g.st="idle";g.t=1+Math.random()*2;g.act="standing on a road";r.i++;
   if(r.i>=r.A.length-1){r.ph=2;r.t=0;if(c.post==="human")crxSay(c.id+" Human Approval Gateway receives an approval request. It waits for a human. No agent can approve it.");}else crxLeg(r);}}
 else{r.t+=dt;last=r.A[r.A.length-1];if(r.t>(last.post==="human"?3.5:1.6)){last.busy=0;last.st=last.post?"post":"idle";last.t=1+Math.random()*2;last.act=last.post?last.act:"standing on a road";RUN.splice(RUN.indexOf(r),1);}}}
function crxLogic(dt){if(!CRX.length||!V.length)return;
 CRX.forEach(function(a){a.mv=0;if(a.busy||a.st==="post")return;
  if(a.st==="idle"){a.t-=dt;if(a.t<=0){if(Math.random()<.05){crxGoto(a,CHKV,"checkin");a.act="walking to check in at codexresourceos";}else crxRoam(a);}}
  else if(a.st==="walk"){if(crxWalk(a,dt)){if(a.then==="checkin"){var nd=crxNode("co-res");a.st="checkin";a.t=2.4;if(nd)a.yaw=Math.atan2(nd.x-a.x,nd.z-a.z);a.act="checking in at codexresourceos (blueprint relation, proposed)";crxChk++;crxSay(a.id+" "+a.name+" checks in at codexresourceos. Relation from the CodexResourceOS blueprint (proposed). It is not evidence that the agent is registered or in use.");}else{a.st="idle";a.t=1+Math.random()*3;a.act="standing on a road";}}}
  else if(a.st==="checkin"){a.t-=dt;if(a.t<=0){a.st="idle";a.t=1+Math.random()*2;a.act="standing on a road";}}});
 RUN.slice().forEach(function(r){var g=r.A[r.i];if(r.ph===0)g.mv=0;crxRunStep(r,dt);});
 crxN-=dt;if(crxN<=0&&RUN.length<3&&CHN.length){crxN=2.2;var k;for(k=0;k<CHN.length;k++){var c=CHN[(crxIdx+k)%CHN.length];if(crxStart(c)){crxIdx=(crxIdx+k+1)%CHN.length;break;}}}
 if(crxMT>0){crxMT-=dt;if(crxMT<=0)crxTk.style.opacity="0";}}
function crxFig(a,tm){var x=a.x,z=a.z,yw=a.yaw,sw=(a.mv&&!reduced)?Math.sin(tm*7+a.ph)*.6:0,cs=Math.cos(yw),sn=Math.sin(yw),M1=[1,0,0,0],dk=[.14,.15,.2];
 boxT(D,0,-.45,0,.22,.9,.22,dk,M1,yw,sw,x-.12*cs,.95,z+.12*sn);boxT(D,0,-.45,0,.22,.9,.22,dk,M1,yw,-sw,x+.12*cs,.95,z-.12*sn);
 boxT(D,0,0,0,.6,.85,.34,a.col,M1,yw,0,x,1.38,z);boxT(D,0,0,0,.3,.3,.3,[.86,.68,.55],M1,yw,0,x,2.0,z);
 boxT(D,0,0,0,.26,.26,.26,a.mk,[2,0,0,0],reduced?0:tm*1.5+a.ph,0,x,2.55,z);}
function crxDraw(tm){CRX.forEach(function(a){crxFig(a,tm);
  if(a.post==="human"){box(D,a.x-.9,0,a.z,.16,3,.16,[1,.7,.3],[2,0,0,0]);box(D,a.x+.9,0,a.z,.16,3,.16,[1,.7,.3],[2,0,0,0]);box(D,a.x,3,a.z,2,.16,.16,[1,.7,.3],[2,0,0,0]);}
  if(a.post==="closed"){box(D,a.x,0,a.z+1.2,2.4,1,.2,[.8,.2,.2],[1,0,0,0]);box(D,a.x,1,a.z+1.2,2.4,.14,.2,[1,1,1],[1,0,0,0]);}
  if(a.st==="checkin"){var nd=crxNode("co-res");if(nd)lineSeg(DL,[a.x,2.3,a.z],[nd.x,nd.top*.6,nd.z],[.9,.8,.3]);}});
 RUN.forEach(function(r){if(r.tok)boxT(D,0,0,0,.3,.3,.3,r.tok[3]?[1,.7,.2]:[.3,.9,1],[2,0,0,0],tm*3,0,r.tok[0],r.tok[1],r.tok[2]);else if(r.ph===2&&r.A[r.A.length-1].post==="human"){var h=r.A[r.A.length-1];boxT(D,0,0,0,.3,.3,.3,[1,.7,.2],[2,0,0,0],tm*3,0,h.x,3.5,h.z);}});}
function crxShow(o){selected=o;dirty=true;flyTo(o);var cl=o.chains.map(function(c){return "<li>"+esc(c.n)+" ("+esc(c.s)+"): "+c.ids.join(" to ")+"</li>";}).join("");
 var spec=o.post==="closed"?"<p><b>Closed barrier.</b> The registry says this gateway is not reachable by agents directly, so no figure hands anything to it.</p>":(o.post==="human"?"<p><b>Human gate.</b> Handoffs end here. Only a human decision approves anything. A figure arriving here shows an approval request waiting.</p>":"");
 panel.innerHTML="<h2>"+esc(o.name)+"</h2><p class=meta>Codex Resource X · "+esc(ZN[o.g])+" · "+esc(o.id)+" · evidence: <b>specified</b></p><h3>What this figure is</h3><p>A registry entry in the Codex Resource X commercial agent registry. Its walking illustrates its role. It is not observed activity.</p><h3>Authority ceiling</h3><p>"+(o.auth?esc(o.auth):"Not stated in the registry table.")+"</p>"+spec+"<h3>Documented chains</h3>"+(cl?"<ul>"+cl+"</ul><p class=meta>These handoff orders come from the registry tables. The city replays them. It does not show that they ran.</p>":"<p>No handoff chain is documented for this agent in the registry tables I read, so it only walks the roads.</p>")+"<h3>What is not yet true</h3><p>Nothing here shows the agent is running, deployed or has produced revenue. Codex Resource X agents have no autonomous authority to charge, refund, send or sign. This is a separate commercial system from the War Lab, so no CI number applies.</p>";
 var lv=document.getElementById("live");if(lv)lv.textContent=o.id+" "+o.name;}
var crxData=null,dyn0=dynScene,pick0=pick,select0=select,bl0=buildList;
dynScene=function(tm){var sv=null;if(typeof AMB!=="undefined"){sv=AMB;AMB=[];}
 try{dyn0(tm);}finally{if(sv)AMB=sv;}
 try{var dt=crxLast<0?0:Math.min(.1,tm-crxLast);crxLast=tm;if(!reduced)crxLogic(dt);
  if(CRX.length&&V.length){crxDraw(tm);
   var tg=hover||selected;if(tg&&tg.kind==="crx"){var p=xf(VP,tg.x,3.3,tg.z,1);if(p[3]>0){crxLbl.style.display="block";crxLbl.textContent=tg.id+" "+tg.name;crxLbl.style.transform="translate("+((p[0]/p[3]*.5+.5)*cw).toFixed(1)+"px,"+((1-(p[1]/p[3]*.5+.5))*ch).toFixed(1)+"px) translate(-50%,-100%)";}else crxLbl.style.display="none";}else crxLbl.style.display="none";}
 }catch(e){}};
pick=function(mx,my){try{if(CRX.length&&V.length){var r=ray(mx,my),best=null,bt=1e9;CRX.forEach(function(c){var ox=c.x-r.o[0],oy=1.6-r.o[1],oz=c.z-r.o[2],tt=ox*r.d[0]+oy*r.d[1]+oz*r.d[2];if(tt<0)return;var px=r.o[0]+r.d[0]*tt-c.x,py=r.o[1]+r.d[1]*tt-1.6,pz=r.o[2]+r.d[2]*tt-c.z;if(Math.hypot(px,py*.55,pz)<1&&tt<bt){bt=tt;best=c;}});if(best)return best;}}catch(e){}return pick0(mx,my);};
select=function(o){if(o&&o.kind==="crx"){crxShow(o);return;}select0(o);};
buildList=function(){bl0();if(!CRX.length)return;var h=document.createElement("h3");h.textContent="Codex Resource X agents (registry entries, not running agents)";list.appendChild(h);var ul=document.createElement("ul");
 CRX.forEach(function(c){var li=document.createElement("li"),b=document.createElement("button");b.type="button";b.textContent=c.id+" "+c.name;b.addEventListener("click",function(){select(c);});li.appendChild(b);ul.appendChild(li);});list.appendChild(ul);};
var GATE80=0,GATE81=0,CHKV=0;
if(typeof welcome==="function"){welcome=function(){panel.innerHTML="<h2>Welcome</h2><p>Drag to orbit, scroll to zoom, click a building or a figure. The Guide will walk over and explain what it is, why a reviewer might care, and what is not yet true.</p><p class=meta>The walking figures on the roads are the Codex Resource X agent registry entries (CRX-001 to 062 and CRX-075 to 085; CRX-063 to 074 are not included yet). Their walking replays handoff orders written in the registry tables. It is not observed activity and does not show that any agent is running. Cars, drones and background buildings are decoration.</p>";};}
fetch("crx-agents.json").then(function(r){return r.ok?r.json():null;}).then(function(d){if(!d||!d.agents)return;crxData=d;crxBuild();crxInitAgents(d);buildList();dirty=true;}).catch(function(e){console.warn("crx agents: "+e.message);});
window.__crx={count:function(){return CRX.length;},stats:function(){return {handoffs:crxHand,checkins:crxChk,runs:RUN.length};},step:function(dt,n){var i;for(i=0;i<n;i++)crxLogic(dt);},agents:function(){return CRX.map(function(a){return [a.id,a.x,a.z,a.st,a.busy];});},verts:function(){return V.length;}};
function resize(){`);
 return src;
}
window.fetch=function(u,o){
 if(u==="city.js"){var self=this;return of.call(self,u,o).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var out;try{out=ap(t);new Function(out);}catch(e){console.warn("agent layer skipped: "+e.message);out=t;}return new Response(out,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
 return of.apply(this,arguments);};
})();
