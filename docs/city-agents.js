(function(){
"use strict";
var of=window.fetch;if(!of)return;
function ap(src){
 var NL=String.fromCharCode(10),Q=String.fromCharCode(34);
 function rep(o,n){var i=src.indexOf(o);if(i<0||src.indexOf(o,i+1)>=0)throw new Error("anchor mismatch: "+o.slice(0,40));src=src.split(o).join(n);}
 rep("var DC={};DISTRICTS.forEach(","DISTRICTS.push({id:"+Q+"crx"+Q+",name:"+Q+"Workshop Yard"+Q+",color:"+Q+"#c9a227"+Q+"});"+NL+"var DC={};DISTRICTS.forEach(");
 rep("var byD={};NODES.forEach(","var LAYX={c:[0,85],cols:1,sp:10,half:[28,18]};LAY.crx=LAYX;"+NL+"var byD={};NODES.forEach(");
 rep("function resize(){",String.raw`var CRX=[],CMAP={},CHN=[],V=[],SPN=[],RUN=[],YW=[],LOTS=[],crxN=0,crxIdx=0,crxLast=-1,crxMT=0,crxHand=0,crxBuilt=0,crxSeq=0;
var crxLbl=document.createElement("div"),crxTk=document.createElement("div"),crxBox=labels.parentNode||document.body;
crxLbl.className="lb nd";crxLbl.style.display="none";labels.appendChild(crxLbl);
crxTk.style.cssText="position:absolute;left:8px;bottom:36px;max-width:62%;padding:5px 9px;background:rgba(10,14,24,.78);color:#fff;font:12px/1.35 system-ui,sans-serif;border-radius:4px;pointer-events:none;opacity:0;transition:opacity .4s;z-index:6";
crxBox.appendChild(crxTk);
var ZN=["Demand and deals","Service delivery","Digital products","Affiliate and sponsors","Marketplace and community","Finance and proof","Opportunity pipeline"],ZC=[[.85,.55,.3],[.3,.6,.85],[.5,.75,.4],[.8,.45,.65],[.85,.75,.3],[.45,.8,.8],[.7,.55,.85]];
function crxMark(a){if(!a)return [.7,.7,.72];if(/^L5/.test(a))return [1,.85,.3];if(/^L2/.test(a))return [.5,1,.6];if(/^L[01]/.test(a))return /^L0/.test(a)?[1,1,1]:[.4,.7,1];if(/block/.test(a))return [1,.5,.5];if(/human/.test(a))return [1,.7,.3];return [.4,.9,.9];}
function crxSay(t){crxTk.textContent=t;crxTk.style.opacity="1";crxMT=7;var lv=document.getElementById("live");if(lv)lv.textContent=t;}
function crxAV(x,z){V.push({x:x,z:z,a:[]});return V.length-1;}
function crxLink(i,j){var d=Math.hypot(V[i].x-V[j].x,V[i].z-V[j].z);V[i].a.push([j,d]);V[j].a.push([i,d]);}
function crxBuild(){V=[];SPN=[];YW=[];LOTS=[];var R=17.5,N=72,i,k,r2;
 DISTRICTS.forEach(function(d){var L=LAY[d.id],c=L.c,len=Math.hypot(c[0],c[1]),ux=c[0]/len,uz=c[1]/len,nx=-uz,nz=ux,mh=Math.min(L.half[0],L.half[1]),s1=len-mh*.9,ids=[],s;
  for(s=18;s<s1;s+=4)ids.push(crxAV(ux*s+nx*2.5,uz*s+nz*2.5));
  if(!ids.length)ids.push(crxAV(ux*18+nx*2.5,uz*18+nz*2.5));
  for(i=1;i<ids.length;i++)crxLink(ids[i-1],ids[i]);
  SPN.push({id:d.id,ids:ids});});
 var angs=[];for(i=0;i<N;i++)angs.push({a:i/N*6.2832,j:-1});
 SPN.forEach(function(s,k2){var p=V[s.ids[0]],a=Math.atan2(p.z,p.x);if(a<0)a+=6.2832;angs.push({a:a,j:k2});});
 angs.sort(function(p,q){return p.a-q.a;});
 var rid=angs.map(function(o){var id=crxAV(Math.cos(o.a)*R,Math.sin(o.a)*R);if(o.j>=0)crxLink(id,SPN[o.j].ids[0]);return id;});
 rid.forEach(function(id,k2){crxLink(id,rid[(k2+1)%rid.length]);});
 var WZ=[69,77,85,93,101];
 for(r2=0;r2<WZ.length;r2++){var row=[];for(k=-6;k<=6;k++)row.push(crxAV(-2.5+4*k,WZ[r2]));for(k=1;k<row.length;k++)crxLink(row[k-1],row[k]);YW.push(row);}
 for(r2=1;r2<WZ.length;r2++)crxLink(YW[r2-1][6],YW[r2][6]);
 var ys=SPN.filter(function(s){return s.id==="crx";})[0];crxLink(ys.ids[ys.ids.length-1],YW[0][6]);
 var RZ=[73,81,89,97],KS=[-4,-2,2,4];
 for(r2=0;r2<4;r2++)for(k=0;k<4;k++)LOTS.push({x:-2.5+4*KS[k],z:RZ[r2],sv:YW[r2][KS[k]+6],item:null,busy:0,done:0});}
function crxNear(x,z){var b=0,bd=1e9;V.forEach(function(v,i){var dd=Math.hypot(v.x-x,v.z-z);if(dd<bd){bd=dd;b=i;}});return b;}
function crxPath(a,b){var n=V.length,d=[],pr=[],dn=[],i,it;for(i=0;i<n;i++){d.push(1e9);pr.push(-1);dn.push(false);}d[a]=0;
 for(it=0;it<n;it++){var u=-1,bd=1e9;for(i=0;i<n;i++)if(!dn[i]&&d[i]<bd){bd=d[i];u=i;}if(u<0||u===b)break;dn[u]=true;
  V[u].a.forEach(function(e){if(d[u]+e[1]<d[e[0]]){d[e[0]]=d[u]+e[1];pr[e[0]]=u;}});}
 var p=[],c=b;while(c>=0){p.push([V[c].x,V[c].z]);c=pr[c];}return p.reverse();}
function crxGoto(a,vi,then){a.path=crxPath(crxNear(a.x,a.z),vi);a.pi=0;a.st="walk";a.then=then;}
function crxRoam(a){var vi=Math.floor(Math.random()*V.length);crxGoto(a,vi,"idle");a.act="walking between roads";}
function crxWalk(a,dt){var p=a.path;if(a.pi>=p.length)return true;var q=p[a.pi],dx=q[0]-a.x,dz=q[1]-a.z,d=Math.hypot(dx,dz),s=2.8*dt;a.mv=1;
 if(d<=s){a.x=q[0];a.z=q[1];a.pi++;return a.pi>=p.length;}a.x+=dx/d*s;a.z+=dz/d*s;a.yaw=Math.atan2(dx,dz);return false;}
function crxInitAgents(d){CRX=[];CMAP={};
 var cm=SPN.filter(function(s){return s.id==="commercial";})[0]||SPN[0],ids=cm.ids,L=ids.length-1;
 GATE80=ids[Math.max(0,L)];GATE81=ids[Math.max(0,L-1)];
 d.agents.forEach(function(r,k){var g=r[2],v=V[Math.floor(Math.random()*V.length)],a={kind:"crx",id:r[0],name:r[1],g:g,auth:r[3],x:v.x,z:v.z,yaw:Math.random()*6,col:ZC[g],mk:crxMark(r[3]),ph:k*1.3+g,top:3,w:1,d3:1,st:"idle",t:Math.random()*5,path:[],pi:0,busy:0,mv:0,act:"standing on a road",post:"",chains:[]};
  if(r[0]==="CRX-080"){a.post="human";a.x=V[GATE80].x;a.z=V[GATE80].z;a.st="post";a.act="stands at the human approval gate";}
  if(r[0]==="CRX-081"){a.post="closed";a.x=V[GATE81].x;a.z=V[GATE81].z;a.st="post";a.act="stands behind a closed barrier";}
  CRX.push(a);CMAP[a.id]=a;});
 CHN=d.chains||[];CHN.forEach(function(c){c.ids.forEach(function(id){if(CMAP[id])CMAP[id].chains.push(c);});});}
function crxCat(ch){return ch.s.indexOf("registry 5.1")===0?"concept microproduct":(ch.s.indexOf("registry 5.2")===0?"concept service unit":"");}
function crxLot(){var i,best=null;for(i=0;i<LOTS.length;i++)if(!LOTS[i].item&&!LOTS[i].busy)return LOTS[i];
 for(i=0;i<LOTS.length;i++){var l=LOTS[i];if(!l.busy&&(!best||l.done<best.done))best=l;}return best;}
function crxLeg(r){var g=r.A[r.i],c=r.A[r.i+1];c.st="hold";c.path=[];c.mv=0;c.act="waiting to receive a handoff";
 g.st="goto";g.act="carrying a handoff";var vi=crxNear(c.x,c.z),p=crxPath(crxNear(g.x,g.z),vi),lv=V[vi],dx=c.x-lv.x,dz=c.z-lv.z,dd=Math.hypot(dx,dz);
 if(dd>1.3)p.push([c.x-dx/dd*1.3,c.z-dz/dd*1.3]);g.path=p;g.pi=0;r.ph=0;}
function crxStart(ch){var A=ch.ids.map(function(id){return CMAP[id];});if(A.some(function(a){return !a||a.busy||a.post==="closed";}))return false;
 var cat=crxCat(ch),lot=null;if(cat){lot=crxLot();if(!lot)return false;}
 A.forEach(function(a){a.busy=1;});var r={ch:ch,A:A,i:0,ph:0,t:0,tok:null,lot:lot,item:null};
 if(lot){crxSeq++;lot.busy=1;r.item={kind:"asset",id:"YARD-"+crxSeq,name:ch.n,cat:cat,ch:ch,stage:0,x:lot.x,z:lot.z,top:3.4+(crxSeq%3)*.8,w:5.6,d3:5.6,col:ZC[CMAP[ch.ids[0]].g],agents:ch.ids.slice()};lot.item=r.item;crxSay("Build started in the Workshop Yard: "+ch.n+" ("+cat+", "+ch.s+"). A simulated build, not a real product.");}
 RUN.push(r);crxLeg(r);return true;}
function crxRelease(r){var last=r.A[r.A.length-1];last.busy=0;last.st=last.post?"post":"idle";last.t=1+Math.random()*2;if(!last.post)last.act="standing on a road";if(r.lot)r.lot.busy=0;RUN.splice(RUN.indexOf(r),1);}
function crxRunStep(r,dt){var g=r.A[r.i],c=r.A[r.i+1],last=r.A[r.A.length-1];
 if(r.ph===0){if(crxWalk(g,dt)){g.yaw=Math.atan2(c.x-g.x,c.z-g.z);c.yaw=Math.atan2(g.x-c.x,g.z-c.z);r.ph=1;r.t=0;g.mv=0;
   crxSay(g.id+" "+g.name+" hands over to "+c.id+" "+c.name+". Chain: "+r.ch.n+" ("+r.ch.s+"). Illustration of a documented chain, not observed activity.");}}
 else if(r.ph===1){r.t+=dt;var u=Math.min(1,r.t/1.1);r.tok=[g.x+(c.x-g.x)*u,2.3+Math.sin(u*3.1416)*.8,g.z+(c.z-g.z)*u,c.post==="human"?1:0];
  if(u>=1){r.tok=null;crxHand++;g.busy=0;g.st="idle";g.t=1+Math.random()*2;g.act="standing on a road";r.i++;
   if(r.item&&r.item.stage<1)r.item.stage=1;
   if(r.i>=r.A.length-1){r.ph=2;r.t=0;if(r.item)r.item.stage=2;if(c.post==="human")crxSay(c.id+" Human Approval Gateway receives an approval request. It waits for a human. No agent can approve it.");}else crxLeg(r);}}
 else if(r.ph===2){r.t+=dt;if(r.t>(last.post==="human"?3.5:1.6)){if(r.lot){last.path=crxPath(crxNear(last.x,last.z),r.lot.sv);last.pi=0;last.st="goto";last.act="walking to the Workshop Yard to finish a build";r.ph=3;}else crxRelease(r);}}
 else if(r.ph===3){if(crxWalk(last,dt)){last.yaw=Math.atan2(r.lot.x-last.x,r.lot.z-last.z);last.mv=0;r.ph=4;r.t=0;last.act="finishing a concept build";}}
 else{r.t+=dt;if(r.t>2.4){r.item.stage=3;r.lot.done=++crxBuilt;crxSay(last.id+" "+last.name+" finishes "+r.item.name+" in the Workshop Yard. It is a concept item from the registry catalog. Nothing is for sale and no revenue is shown.");buildList();crxRelease(r);}}}
function crxLogic(dt){if(!CRX.length||!V.length)return;
 CRX.forEach(function(a){a.mv=0;if(a.busy||a.st==="post")return;
  if(a.st==="idle"){a.t-=dt;if(a.t<=0)crxRoam(a);}
  else if(a.st==="walk"){if(crxWalk(a,dt)){a.st="idle";a.t=1+Math.random()*3;a.act="standing on a road";}}});
 RUN.slice().forEach(function(r){var g=r.A[r.i];if(r.ph===0)g.mv=0;crxRunStep(r,dt);});
 crxN-=dt;if(crxN<=0&&RUN.length<4&&CHN.length){crxN=2.2;var k;for(k=0;k<CHN.length;k++){var c=CHN[(crxIdx+k)%CHN.length];if(crxStart(c)){crxIdx=(crxIdx+k+1)%CHN.length;break;}}}
 if(crxMT>0){crxMT-=dt;if(crxMT<=0)crxTk.style.opacity="0";}}
function crxFig(a,tm){var x=a.x,z=a.z,yw=a.yaw,sw=(a.mv&&!reduced)?Math.sin(tm*7+a.ph)*.6:0,cs=Math.cos(yw),sn=Math.sin(yw),M1=[1,0,0,0],dk=[.14,.15,.2];
 boxT(D,0,-.45,0,.22,.9,.22,dk,M1,yw,sw,x-.12*cs,.95,z+.12*sn);boxT(D,0,-.45,0,.22,.9,.22,dk,M1,yw,-sw,x+.12*cs,.95,z-.12*sn);
 boxT(D,0,0,0,.6,.85,.34,a.col,M1,yw,0,x,1.38,z);boxT(D,0,0,0,.3,.3,.3,[.86,.68,.55],M1,yw,0,x,2.0,z);
 boxT(D,0,0,0,.26,.26,.26,a.mk,[2,0,0,0],reduced?0:tm*1.5+a.ph,0,x,2.55,z);}
function crxItem(it,tm){var x=it.x,z=it.z,c=it.col,s=it.stage,h=it.top,sv=/service/.test(it.cat),p;
 box(D,x,0,z,5.6,.14,5.6,[.82,.78,.62],[1,0,0,0]);
 if(s===0){[[-2.6,-2.6],[2.6,-2.6],[2.6,2.6],[-2.6,2.6]].forEach(function(q){box(D,x+q[0],.14,z+q[1],.2,.7,.2,[1,.8,.2],[2,0,0,0]);});return;}
 if(s===1){[[-2.2,-2.2],[2.2,-2.2],[2.2,2.2],[-2.2,2.2]].forEach(function(q){box(D,x+q[0],.14,z+q[1],.24,h,.24,[.55,.55,.6],[1,0,0,0]);});box(D,x,h+.14,z,4.8,.16,4.8,[.55,.55,.6],[1,0,0,0]);return;}
 box(D,x,.14,z,4.6,h,4.6,mix(c,[1,1,1],.15),[1,0,0,0]);box(D,x,h+.14,z,5.2,.3,5.2,[.25,.28,.34],[1,0,0,0]);
 if(sv){box(D,x,h-.7,z+2.9,5.2,.14,1.5,c,[2,0,0,0]);box(D,x-2.3,.14,z+2.6,.14,h-.7,.14,[.4,.4,.45],[1,0,0,0]);box(D,x+2.3,.14,z+2.6,.14,h-.7,.14,[.4,.4,.45],[1,0,0,0]);}
 else{box(D,x,1.2,z+2.32,3.2,.5,.06,[.95,.9,.7],[1,0,0,0]);box(D,x,2.0,z+2.32,3.2,.5,.06,[.95,.9,.7],[1,0,0,0]);}
 if(s>=3){box(D,x,h+.44,z,.14,1.4,.14,[.35,.35,.4],[1,0,0,0]);box(D,x,h+1.84,z,3,.8,.16,c,[2,0,0,0]);}}
function crxDraw(tm){CRX.forEach(function(a){crxFig(a,tm);
  if(a.post==="human"){box(D,a.x-.9,0,a.z,.16,3,.16,[1,.7,.3],[2,0,0,0]);box(D,a.x+.9,0,a.z,.16,3,.16,[1,.7,.3],[2,0,0,0]);box(D,a.x,3,a.z,2,.16,.16,[1,.7,.3],[2,0,0,0]);}
  if(a.post==="closed"){box(D,a.x,0,a.z+1.2,2.4,1,.2,[.8,.2,.2],[1,0,0,0]);box(D,a.x,1,a.z+1.2,2.4,.14,.2,[1,1,1],[1,0,0,0]);}});
 LOTS.forEach(function(l){if(l.item)crxItem(l.item,tm);});
 RUN.forEach(function(r){if(r.tok)boxT(D,0,0,0,.3,.3,.3,r.tok[3]?[1,.7,.2]:[.3,.9,1],[2,0,0,0],tm*3,0,r.tok[0],r.tok[1],r.tok[2]);
  else if(r.ph===2&&r.A[r.A.length-1].post==="human"){var h=r.A[r.A.length-1];boxT(D,0,0,0,.3,.3,.3,[1,.7,.2],[2,0,0,0],tm*3,0,h.x,3.5,h.z);}
  else if(r.ph===4){var f=r.A[r.A.length-1];lineSeg(DL,[f.x,2.3,f.z],[r.lot.x,r.item.top*.7,r.lot.z],[.4,.9,1]);}});}
function crxShow(o){selected=o;dirty=true;flyTo(o);var cl=o.chains.map(function(c){return "<li>"+esc(c.n)+" ("+esc(c.s)+"): "+c.ids.join(" to ")+"</li>";}).join("");
 var spec=o.post==="closed"?"<p><b>Closed barrier.</b> The registry says this gateway is not reachable by agents directly, so no figure hands anything to it.</p>":(o.post==="human"?"<p><b>Human gate.</b> Handoffs end here. Only a human decision approves anything. A figure arriving here shows an approval request waiting.</p>":"");
 panel.innerHTML="<h2>"+esc(o.name)+"</h2><p class=meta>Codex Resource X · "+esc(ZN[o.g])+" · "+esc(o.id)+" · evidence: <b>specified</b></p><h3>What this figure is</h3><p>A registry entry in the Codex Resource X commercial agent registry. Its walking illustrates its role. It is not observed activity.</p><h3>Authority ceiling</h3><p>"+(o.auth?esc(o.auth):"Not stated in the registry table.")+"</p>"+spec+"<h3>Documented chains</h3>"+(cl?"<ul>"+cl+"</ul><p class=meta>These handoff orders come from the registry tables. The city replays them. It does not show that they ran.</p>":"<p>No handoff chain is documented for this agent in the registry tables I read, so it only walks the roads.</p>")+"<h3>What is not yet true</h3><p>Nothing here shows the agent is running, deployed or has produced revenue. Codex Resource X agents have no autonomous authority to charge, refund, send or sign. This is a separate commercial system from the War Lab, so no CI number applies.</p>";
 var lv=document.getElementById("live");if(lv)lv.textContent=o.id+" "+o.name;}
function crxShowItem(o){selected=o;dirty=true;flyTo(o);var st=["Plot marked","Frame going up","Built, waiting for the last agent to finish","Finished"][o.stage];
 panel.innerHTML="<h2>"+esc(o.name)+"</h2><p class=meta>Workshop Yard · "+esc(o.cat)+" · "+esc(o.id)+" · evidence: <b>specified</b></p><h3>What this is</h3><p>An illustration of a catalog item from the Codex Resource X registry, built in the city by replaying the documented agent chain ("+esc(o.ch.s)+"): "+o.ch.ids.join(" to ")+". Build stage: "+st+".</p><h3>What is not yet true</h3><p>No real product, code, service or asset was made. Nothing here is for sale, and no sales, customers, delivery or revenue are shown or claimed. The registry says an agent earns credit only for settled, verified work, and nothing here has been verified. Items are not saved after you leave this page.</p>";
 var lv=document.getElementById("live");if(lv)lv.textContent=o.id+" "+o.name;}
var crxData=null,dyn0=dynScene,pick0=pick,select0=select,bl0=buildList;
function crxOn(){return CRX.length&&V.length&&(filter==="all"||filter==="commercial"||filter==="crx");}
dynScene=function(tm){var sv=null;/*LOTS-FIG-DIAG*/if(typeof AMB!=="undefined"&&crxOn()){sv=AMB;AMB=[];}
 try{dyn0(tm);}finally{if(sv)AMB=sv;}
 try{var dt=crxLast<0?0:Math.min(.1,tm-crxLast);crxLast=tm;if(!reduced)crxLogic(dt);
  if(crxOn()){crxDraw(tm);
   var tg=hover||selected;if(tg&&(tg.kind==="crx"||tg.kind==="asset")){var p=xf(VP,tg.x,tg.kind==="asset"?tg.top+2.6:3.3,tg.z,1);if(p[3]>0){crxLbl.style.display="block";crxLbl.textContent=tg.id+" "+tg.name;crxLbl.style.transform="translate("+((p[0]/p[3]*.5+.5)*cw).toFixed(1)+"px,"+((1-(p[1]/p[3]*.5+.5))*ch).toFixed(1)+"px) translate(-50%,-100%)";}else crxLbl.style.display="none";}else crxLbl.style.display="none";}
 }catch(e){if(!window.__crxErr){window.__crxErr=e;try{console.warn("agent layer draw error: "+(e&&e.message?e.message:e));}catch(e2){}}}};
pick=function(mx,my){try{if(crxOn()){var r=ray(mx,my),best=null,bt=1e9,T=[];CRX.forEach(function(c){T.push([c,c.x,1.6,c.z,1]);});LOTS.forEach(function(l){if(l.item)T.push([l.item,l.item.x,2,l.item.z,3.2]);});
  T.forEach(function(q){var ox=q[1]-r.o[0],oy=q[2]-r.o[1],oz=q[3]-r.o[2],tt=ox*r.d[0]+oy*r.d[1]+oz*r.d[2];if(tt<0)return;var px=r.o[0]+r.d[0]*tt-q[1],py=r.o[1]+r.d[1]*tt-q[2],pz=r.o[2]+r.d[2]*tt-q[3];if(Math.hypot(px,py*(q[4]>2?1:.55),pz)<q[4]&&tt<bt){bt=tt;best=q[0];}});if(best)return best;}}catch(e){}return pick0(mx,my);};
select=function(o){if(o&&o.kind==="crx"){crxShow(o);return;}if(o&&o.kind==="asset"){crxShowItem(o);return;}select0(o);};
buildList=function(){bl0();if(!CRX.length)return;var h=document.createElement("h3");h.textContent="Codex Resource X agents (registry entries, not running agents)";list.appendChild(h);var ul=document.createElement("ul");
 CRX.forEach(function(c){var li=document.createElement("li"),b=document.createElement("button");b.type="button";b.textContent=c.id+" "+c.name;b.addEventListener("click",function(){select(c);});li.appendChild(b);ul.appendChild(li);});list.appendChild(ul);
 var bl=LOTS.filter(function(l){return l.item&&l.item.stage>=2;});if(bl.length){var h2=document.createElement("h3");h2.textContent="Workshop Yard concept items built this visit (illustrations, not products)";list.appendChild(h2);var u2=document.createElement("ul");
  bl.forEach(function(l){var li=document.createElement("li"),b=document.createElement("button");b.type="button";b.textContent=l.item.id+" "+l.item.name;b.addEventListener("click",function(){select(l.item);});li.appendChild(b);u2.appendChild(li);});list.appendChild(u2);}};
var GATE80=0,GATE81=0;window.__crxDiag=function(){var c=window.__city||{},e=window.__crxErr;return {agents:CRX.length,graph:V.length,runs:RUN.length,handoffs:crxHand,built:crxBuilt,crxOn:crxOn(),filter:filter,reduced:reduced,movers:c.movers?c.movers():null,dynVerts:c.dynVerts?Math.round(c.dynVerts()):null,drawError:e?String(e.message||e):null};};setTimeout(function(){try{console.info("[figures] "+JSON.stringify(window.__crxDiag()));}catch(e){}},4000);
if(typeof welcome==="function"){welcome=function(){panel.innerHTML="<h2>Welcome</h2><p>Drag to orbit, scroll to zoom, click a building or a figure. The Guide will walk over and explain what it is, why a reviewer might care, and what is not yet true.</p><p class=meta>The walking figures on the roads are the Codex Resource X agent registry entries (CRX-001 to 062 and CRX-075 to 085; CRX-063 to 074 are not included yet). Their walking replays handoff orders written in the registry tables. When a catalog chain finishes, the agents build an illustration of that catalog item in the Workshop Yard. None of it is observed activity, a real product, or evidence that any agent is running. Cars, drones and background buildings are decoration.</p>";};}
fetch("crx-agents.json").then(function(r){return r.ok?r.json():null;}).then(function(d){if(!d||!d.agents)return;crxData=d;crxBuild();crxInitAgents(d);buildList();dirty=true;}).catch(function(e){console.warn("crx agents: "+e.message);});
window.__crx={count:function(){return CRX.length;},stats:function(){return {handoffs:crxHand,built:crxBuilt,runs:RUN.length};},step:function(dt,n){var i;for(i=0;i<n;i++)crxLogic(dt);},agents:function(){return CRX.map(function(a){return [a.id,a.x,a.z,a.st,a.busy];});},lots:function(){return LOTS.map(function(l){return [l.x,l.z,l.item?l.item.stage:-1,l.busy,l.item?l.item.name:""];});},verts:function(){return V.length;},/*LOTS-V2-SELECT*/selectNode:function(id){var i;for(i=0;i<NODES.length;i++)if(NODES[i].id===id){select(NODES[i]);return true;}return false;},/*LOTS-V2-GRAPH*/graph:function(){return V;},near:function(x,z){return crxNear(x,z);},path:function(a,b){return crxPath(a,b);},walk:function(a,dt){return crxWalk(a,dt);},agent:function(id){return CMAP[id]||null;},connected:function(){var bad=0;LOTS.forEach(function(l){var p=crxPath(crxNear(CRX[0].x,CRX[0].z),l.sv);if(p.length<1||Math.hypot(p[p.length-1][0]-V[l.sv].x,p[p.length-1][1]-V[l.sv].z)>.01)bad++;});return bad;},nodes:function(){return NODES.map(function(n){return [n.x,n.z,n.w,n.d3];});},items:function(){return LOTS.filter(function(l){return l.item;}).map(function(l){return l.item;});}};
function resize(){`);
 return src;
}
window.fetch=function(u,o){
 if(u==="city.js"){var self=this;return of.call(self,u,o).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var out;try{out=ap(t);new Function(out);}catch(e){console.warn("agent layer skipped: "+e.message);out=t;}return new Response(out,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
 return of.apply(this,arguments);};
})();
