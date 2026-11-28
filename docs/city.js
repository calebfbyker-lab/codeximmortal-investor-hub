(function(){
"use strict";
var W=1200,H=720,TW=30,TH=15,OX=600,OY=410;
var cv=document.getElementById("city"),ctx=cv.getContext("2d");
cv.width=W;cv.height=H;
var mq=window.matchMedia("(prefers-reduced-motion: reduce)");
var reduced=mq.matches;
var filter="all",selected=null,t=0,last=0;
function iso(x,y,z){return [OX+(x-y)*TW,OY+(x+y)*TH-(z||0)];}
function hash(s){var h=7;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h;}
function rnd(seed){var s=seed>>>0;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
var DC={},ANG={};
DISTRICTS.forEach(function(d,i){DC[d.id]=d;ANG[d.id]=(-90+i*72)*Math.PI/180;});
var SIZE={repo:[1.2,46],module:[1.0,36],product:[1.4,62],site:[1.0,30],demo:[1.1,34]};
var byD={};
NODES.forEach(function(n){(byD[n.d]=byD[n.d]||[]).push(n);});
Object.keys(byD).forEach(function(k){
  var arr=byD[k],cols=Math.ceil(Math.sqrt(arr.length)),rows=Math.ceil(arr.length/cols);
  var cx=Math.cos(ANG[k])*9.2,cy=Math.sin(ANG[k])*9.2,sp=2.2;
  arr.forEach(function(n,i){
    var c=i%cols,r=Math.floor(i/cols);
    n.x=cx+(c-(cols-1)/2)*sp;n.y=cy+(r-(rows-1)/2)*sp;
    n.s=SIZE[n.type][0];n.h=SIZE[n.type][1];n.seed=hash(n.id);
  });
  DC[k].cx=cx;DC[k].cy=cy;DC[k].r=Math.max(cols,rows)*sp/2+1.2;
});
var SPIRE={id:"spire",name:"CodexImmortal spire",x:0,y:0,s:1.4,h:150,type:"spire",d:"center",ev:"packaged",seed:99,
 what:"The central spire stands for the shared principle: agents propose, humans approve, everything is auditable.",
 why:"Every building in the city is meant to follow that principle.",
 not:"It is a symbol, not a product. Principles are stated here, and only the demo shows any of them running."};
var CH=ROLES.map(function(r,i){
  var a=i*1.26+0.4;
  return {role:r,x:Math.cos(a)*3.2,y:Math.sin(a)*3.2,tx:null,ty:null,phase:i*1.7,wait:i*1.2,target:null,kind:"char"};
});
var guide=CH[4];
function lighten(hex,f){var n=parseInt(hex.slice(1),16),r=n>>16,g=(n>>8)&255,b=n&255;
  function m(v){return Math.max(0,Math.min(255,Math.round(v*f)));}return "rgb("+m(r)+","+m(g)+","+m(b)+")";}
function poly(p,fill,stroke,dash,lw){ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);
  for(var i=1;i<p.length;i++)ctx.lineTo(p[i][0],p[i][1]);ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.setLineDash(dash||[]);ctx.strokeStyle=stroke;ctx.lineWidth=lw||1;ctx.stroke();ctx.setLineDash([]);}}
var stars=[],rs=rnd(5);
for(var i=0;i<140;i++)stars.push({x:rs()*W,y:rs()*260,r:rs()*1.3+0.3,p:rs()*6});
var sky=[],rk=rnd(11),sx=0;
while(sx<W){var w=24+rk()*40,h=20+rk()*70;sky.push({x:sx,w:w,h:h,l:rk()});sx+=w+2;}
var parts=[],rp=rnd(23);
for(i=0;i<60;i++)parts.push({x:rp()*W,y:rp()*H,v:6+rp()*14,r:rp()*1.6+0.4,p:rp()*6});
function drawSky(){
  var g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,"#050914");g.addColorStop(0.5,"#0b1530");g.addColorStop(1,"#101a2c");
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  stars.forEach(function(s){var a=reduced?0.8:0.5+0.5*Math.sin(t*1.5+s.p);ctx.fillStyle="rgba(255,255,255,"+(0.25+0.6*a)+")";
    ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,6.3);ctx.fill();});
  var cols=[["60,220,160","90,120,255"],["120,255,200","200,100,255"]];
  for(var b=0;b<3;b++){
    ctx.beginPath();ctx.moveTo(0,150+b*22);
    for(var x=0;x<=W;x+=20){var y=110+b*26+Math.sin(x*0.006+b+(reduced?0:t*0.35))*28+Math.sin(x*0.013+t*0.2*(reduced?0:1))*10;ctx.lineTo(x,y);}
    ctx.lineTo(W,300);ctx.lineTo(0,300);ctx.closePath();
    var ag=ctx.createLinearGradient(0,90,0,300);var c=cols[b%2];
    ag.addColorStop(0,"rgba("+c[0]+",0.0)");ag.addColorStop(0.35,"rgba("+c[0]+",0.20)");ag.addColorStop(1,"rgba("+c[1]+",0)");
    ctx.fillStyle=ag;ctx.fill();
  }
  sky.forEach(function(s){ctx.fillStyle="rgb("+(14+s.l*10)+","+(20+s.l*10)+","+(38+s.l*14)+")";
    ctx.fillRect(s.x,300-s.h,s.w,s.h+120);
    if(s.l>0.5){ctx.fillStyle="rgba(255,220,130,0.35)";ctx.fillRect(s.x+4,300-s.h+8,3,3);ctx.fillRect(s.x+s.w-8,300-s.h+18,3,3);}});
}
function drawGround(){
  var g=ctx.createLinearGradient(0,280,0,H);g.addColorStop(0,"#0f1a2b");g.addColorStop(1,"#0a1220");
  ctx.fillStyle=g;ctx.fillRect(0,300,W,H-300);
  DISTRICTS.forEach(function(d){
    var c=DC[d.id],r=c.r,dim=(filter!=="all"&&filter!==d.id);
    var p=[iso(c.cx-r,c.cy-r),iso(c.cx+r,c.cy-r),iso(c.cx+r,c.cy+r),iso(c.cx-r,c.cy+r)];
    ctx.globalAlpha=dim?0.25:1;
    poly(p,hexA(d.color,0.14),hexA(d.color,0.7),[6,4],1.2);
    var lp=iso(c.cx,c.cy+r+0.5);
    ctx.fillStyle=d.color;ctx.font="bold 14px system-ui,sans-serif";ctx.textAlign="center";
    ctx.fillText(d.name.toUpperCase(),lp[0],lp[1]+8);
    ctx.globalAlpha=1;
  });
  var q=[iso(-2.2,-2.2),iso(2.2,-2.2),iso(2.2,2.2),iso(-2.2,2.2)];poly(q,"rgba(140,170,255,0.10)","rgba(140,170,255,0.5)",[3,3],1);
}
function hexA(hex,a){var n=parseInt(hex.slice(1),16);return "rgba("+(n>>16)+","+((n>>8)&255)+","+(n&255)+","+a+")";}
function drawBuilding(b){
  var dim=(b.d!=="center"&&filter!=="all"&&filter!==b.d);
  ctx.globalAlpha=dim?0.2:1;
  var col=b.d==="center"?"#8aa4ff":DC[b.d].color,hs=b.s/2,h=b.h;
  var x0=b.x-hs,x1=b.x+hs,y0=b.y-hs,y1=b.y+hs;
  var A=iso(x0,y1,0),B=iso(x1,y1,0),C=iso(x1,y0,0);
  var A2=iso(x0,y1,h),B2=iso(x1,y1,h),C2=iso(x1,y0,h),D2=iso(x0,y0,h);
  var left=[A,B,B2,A2],right=[B,C,C2,B2],top=[A2,B2,C2,D2];
  var ev=b.ev,sel=selected===b;
  if(ev==="specified"){
    poly(left,hexA(col,0.05),hexA(col,0.9),[5,4],1.3);poly(right,hexA(col,0.05),hexA(col,0.9),[5,4],1.3);poly(top,hexA(col,0.08),hexA(col,0.9),[5,4],1.3);
  }else if(ev==="unverified"){
    poly(left,"rgba(70,80,100,0.55)",hexA(col,0.5),[],1);poly(right,"rgba(90,100,120,0.55)",hexA(col,0.5),[],1);poly(top,"rgba(120,130,150,0.55)",hexA(col,0.5),[],1);
    ctx.fillStyle="rgba(230,235,245,0.8)";ctx.font="bold 13px system-ui,sans-serif";ctx.textAlign="center";var tc=iso(b.x,b.y,h);ctx.fillText("?",tc[0],tc[1]+5);
  }else{
    poly(left,lighten(col,0.45),"rgba(0,0,0,0.5)",null,1);poly(right,lighten(col,0.7),"rgba(0,0,0,0.5)",null,1);
    poly(top,ev==="simulation"?"#8e6fd0":lighten(col,1.0),"rgba(0,0,0,0.5)",null,1);
  }
  if(ev!=="specified"&&ev!=="unverified"||b.d==="center"){
    var rr=rnd(b.seed),rows=Math.max(2,Math.floor(h/12)),nc=2;
    for(var r=0;r<rows;r++)for(var c=0;c<nc;c++){
      var u=(c+0.5)/nc,z=6+r*12;if(z>h-6)continue;
      var lit=rr()>0.25;var p1=iso(x0+(x1-x0)*u,y1,z),p2=iso(x1,y1-(y1-y0)*u,z);
      ctx.fillStyle=lit?"rgba(255,225,140,0.95)":"rgba(20,25,40,0.8)";ctx.fillRect(p1[0]-2,p1[1]-4,4,5);
      ctx.fillStyle=lit?"rgba(255,215,120,0.8)":"rgba(20,25,40,0.8)";ctx.fillRect(p2[0]-2,p2[1]-4+0,4,5);
    }
  }
  if(ev==="tested"||b.d==="center"&&false){
    var tp=iso(b.x,b.y,h+8),pulse=reduced?1:0.6+0.4*Math.sin(t*3+b.seed);
    ctx.fillStyle="rgba(60,255,140,"+(0.25*pulse)+")";ctx.beginPath();ctx.arc(tp[0],tp[1],9,0,6.3);ctx.fill();
    ctx.fillStyle="#3cff8c";ctx.beginPath();ctx.arc(tp[0],tp[1],3.5,0,6.3);ctx.fill();
  }
  if(b.d==="center"){var sp=iso(b.x,b.y,h+14);ctx.fillStyle="#cfe0ff";ctx.beginPath();ctx.arc(sp[0],sp[1],4,0,6.3);ctx.fill();
    ctx.strokeStyle="rgba(200,220,255,"+(reduced?0.5:0.3+0.2*Math.sin(t*2))+")";ctx.beginPath();ctx.moveTo(sp[0],sp[1]);ctx.lineTo(sp[0],sp[1]-60);ctx.stroke();}
  if(sel||(hover===b)){poly(top,null,"#ffffff",[],2);poly(left,null,"#ffffff",[],2);poly(right,null,"#ffffff",[],2);}
  var lp=iso(b.x,b.y+hs+0.2,0);
  ctx.fillStyle="rgba(230,238,250,0.92)";ctx.font="11px system-ui,sans-serif";ctx.textAlign="center";
  ctx.fillText(b.name.length>22?b.name.slice(0,21)+"…":b.name,lp[0],lp[1]+13);
  b.poly=[A,B,C,C2,D2,A2];b.top=top;
  ctx.globalAlpha=1;
}
function drawChar(c){
  var p=iso(c.x,c.y,0),moving=c.moving&&!reduced,sw=moving?Math.sin(t*9+c.phase)*5:0,bob=moving?Math.abs(Math.sin(t*9+c.phase))*1.5:0;
  var r=c.role,x=p[0],y=p[1];
  ctx.fillStyle="rgba(0,0,0,0.35)";ctx.beginPath();ctx.ellipse(x,y+1,8,3,0,0,6.3);ctx.fill();
  ctx.strokeStyle="#1d2433";ctx.lineWidth=3;ctx.lineCap="round";
  ctx.beginPath();ctx.moveTo(x-2,y-12);ctx.lineTo(x-2+sw,y);ctx.moveTo(x+2,y-12);ctx.lineTo(x+2-sw,y);ctx.stroke();
  ctx.strokeStyle=r.color;ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(x,y-14-bob);ctx.lineTo(x,y-26-bob);ctx.stroke();
  ctx.strokeStyle=r.color;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(x-5,y-24-bob);ctx.lineTo(x-7-sw*0.6,y-15-bob);ctx.moveTo(x+5,y-24-bob);ctx.lineTo(x+7+sw*0.6,y-15-bob);ctx.stroke();
  ctx.fillStyle="#e8c4a0";ctx.beginPath();ctx.arc(x,y-32-bob,5,0,6.3);ctx.fill();
  ctx.fillStyle=r.hair;ctx.beginPath();ctx.arc(x,y-33-bob,5,3.3,6.1);ctx.fill();
  if(selected===c||hover===c){ctx.strokeStyle="#fff";ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(x,y+1,11,5,0,0,6.3);ctx.stroke();}
  ctx.fillStyle="#fff";ctx.font="bold 10px system-ui,sans-serif";ctx.textAlign="center";ctx.fillText(r.name,x,y+14);
  c.sx=x;c.sy=y-16;
}
function drawFog(){
  for(var i=0;i<3;i++){
    var y=H-70-i*95+(reduced?0:Math.sin(t*0.2+i)*8);
    var g=ctx.createLinearGradient(0,y-50,0,y+50);g.addColorStop(0,"rgba(150,170,210,0)");g.addColorStop(0.5,"rgba(150,170,210,0.07)");g.addColorStop(1,"rgba(150,170,210,0)");
    ctx.fillStyle=g;ctx.fillRect(0,y-50,W,100);
  }
}
function drawParts(dt){
  parts.forEach(function(p){
    if(!reduced){p.y-=p.v*dt;p.x+=Math.sin(t+p.p)*6*dt;if(p.y<0){p.y=H;p.x=Math.random()*W;}}
    ctx.fillStyle="rgba(180,210,255,0.35)";ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,6.3);ctx.fill();
  });
}
var hover=null;
function update(dt){
  CH.forEach(function(c){
    c.moving=false;
    if(c.tx!==null){
      var dx=c.tx-c.x,dy=c.ty-c.y,d=Math.sqrt(dx*dx+dy*dy);
      if(d<0.08){c.tx=null;if(c.onArrive){var f=c.onArrive;c.onArrive=null;f();}}
      else{var sp=(c===guide&&c.fast?3.2:1.3)*dt;c.x+=dx/d*Math.min(sp,d);c.y+=dy/d*Math.min(sp,d);c.moving=true;}
    }else if(c!==guide||!guide.busy){
      c.wait-=dt;
      if(c.wait<=0&&!reduced){var n=NODES[Math.floor(Math.random()*NODES.length)];c.tx=n.x+1.0+Math.random()*0.4;c.ty=n.y+1.0+Math.random()*0.4;c.wait=2+Math.random()*4;}
    }
  });
}
function frame(ts){
  var dt=Math.min(0.05,(ts-last)/1000||0);last=ts;
  if(!reduced)t+=dt;
  draw(dt);
  if(!reduced){update(dt);requestAnimationFrame(frame);}
}
function draw(dt){
  drawSky();drawGround();
  var items=NODES.concat([SPIRE],CH);
  items.sort(function(a,b){return (a.x+a.y)-(b.x+b.y);});
  items.forEach(function(o){if(o.kind==="char")drawChar(o);else drawBuilding(o);});
  drawFog();drawParts(dt||0);
}
function redraw(){if(reduced)draw(0);}
mq.addEventListener&&mq.addEventListener("change",function(e){reduced=e.matches;if(!reduced){last=performance.now();requestAnimationFrame(frame);}else redraw();});
var panel=document.getElementById("panel");
function esc(s){return String(s).replace(/[&<>]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;"}[c];});}
function showNode(n){
  var evl=EVIDENCE[n.ev]+(n.env?" Environment: "+n.env+".":"");
  panel.innerHTML="<h2>"+esc(n.name)+"</h2><p class=meta>"+(n.d==="center"?"Center":esc(DC[n.d].name))+" district · "+esc(n.type)+" · "+esc(n.vis||"")+" · evidence: <b>"+esc(n.ev)+"</b></p>"+
   "<h3>What it is</h3><p>"+esc(n.what)+"</p><h3>Why a reviewer might care</h3><p>"+esc(n.why)+"</p><h3>What is not yet true</h3><p>"+esc(n.not)+"</p><p class=meta>"+esc(evl)+"</p>";
}
function showChar(c){
  var r=c.role;
  panel.innerHTML="<h2>"+esc(r.name)+"</h2><p class=meta>Illustration of a planned role. This figure is not a running agent.</p>"+
   "<h3>Role</h3><p>"+esc(r.what)+"</p><h3>What exists today</h3><p>"+esc(r.real)+"</p><h3>What is not yet true</h3><p>No autonomous deployment, customer use or outside review is claimed.</p>";
}
function showWalking(name){panel.innerHTML="<h2>The Guide is walking to "+esc(name)+"…</h2>";}
function select(o){
  selected=o;
  if(o===guide){showChar(o);redraw();return;}
  if(o.kind==="char"){showChar(o);redraw();return;}
  var name=o.name;
  var done=function(){guide.busy=false;showNode(o);redraw();setLive(o.name+": "+o.what);};
  if(reduced){guide.x=o.x+1.0;guide.y=o.y+1.0;done();return;}
  guide.busy=true;guide.fast=true;guide.tx=o.x+1.0;guide.ty=o.y+1.0;guide.onArrive=function(){guide.fast=false;done();};
  showWalking(name);
}
function setLive(s){document.getElementById("live").textContent=s;}
function pick(mx,my){
  var best=null;
  CH.forEach(function(c){if(c.sx!==undefined&&Math.abs(mx-c.sx)<14&&Math.abs(my-c.sy)<24)best=c;});
  if(best)return best;
  var items=NODES.concat([SPIRE]).sort(function(a,b){return (b.x+b.y)-(a.x+a.y);});
  for(var i=0;i<items.length;i++){var b=items[i];if(b.poly&&inPoly(mx,my,b.poly)){
    if(b.d!=="center"&&filter!=="all"&&filter!==b.d)continue;return b;}}
  return null;
}
function inPoly(x,y,p){var c=false;for(var i=0,j=p.length-1;i<p.length;j=i++){
  if(((p[i][1]>y)!==(p[j][1]>y))&&(x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0]))c=!c;}return c;}
function coords(e){var r=cv.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height];}
cv.addEventListener("click",function(e){var m=coords(e),o=pick(m[0],m[1]);if(o)select(o);});
cv.addEventListener("mousemove",function(e){var m=coords(e),o=pick(m[0],m[1]);if(o!==hover){hover=o;cv.style.cursor=o?"pointer":"default";redraw();}});
// list view and filters
var list=document.getElementById("list"),fbar=document.getElementById("filters");
function buildList(){
  list.innerHTML="";
  var all=NODES.concat([SPIRE]);
  DISTRICTS.forEach(function(d){
    if(filter!=="all"&&filter!==d.id)return;
    var h=document.createElement("h3");h.textContent=d.name;list.appendChild(h);
    var ul=document.createElement("ul");
    all.filter(function(n){return n.d===d.id;}).forEach(function(n){
      var li=document.createElement("li"),b=document.createElement("button");b.type="button";
      b.textContent=n.name+" ("+n.ev+")";b.addEventListener("click",function(){select(n);panel.scrollIntoView&&panel.scrollIntoView({block:"nearest"});});
      li.appendChild(b);ul.appendChild(li);});
    list.appendChild(ul);
  });
  var b2=document.createElement("button");b2.type="button";b2.textContent="CodexImmortal spire (center)";b2.addEventListener("click",function(){select(SPIRE);});
  list.appendChild(b2);
  var h2=document.createElement("h3");h2.textContent="Characters (illustrations of planned roles)";list.appendChild(h2);
  var ul2=document.createElement("ul");
  CH.forEach(function(c){var li=document.createElement("li"),b=document.createElement("button");b.type="button";b.textContent=c.role.name;b.addEventListener("click",function(){select(c);});li.appendChild(b);ul2.appendChild(li);});
  list.appendChild(ul2);
}
function buildFilters(){
  var opts=[{id:"all",name:"All districts"}].concat(DISTRICTS);
  opts.forEach(function(o){
    var b=document.createElement("button");b.type="button";b.textContent=o.name;b.setAttribute("aria-pressed",o.id==="all");b.dataset.f=o.id;
    b.addEventListener("click",function(){filter=o.id;Array.prototype.forEach.call(fbar.children,function(x){x.setAttribute("aria-pressed",x.dataset.f===filter);});buildList();redraw();});
    fbar.appendChild(b);
  });
}
buildFilters();buildList();
// FAQ box reuses faq.js answer()
var log=document.getElementById("log"),q=document.getElementById("q");
function add(text,cls){var d=document.createElement("div");d.className="m "+cls;d.textContent=text;log.appendChild(d);log.scrollTop=log.scrollHeight;}
function ask(text){if(!text.trim())return;add(text,"u");add(answer(text).text,"b");}
document.getElementById("f").addEventListener("submit",function(e){e.preventDefault();ask(q.value);q.value="";});
var chips=document.getElementById("chips");
FAQ.slice(0,8).forEach(function(f){var b=document.createElement("button");b.type="button";b.textContent=f.q;b.onclick=function(){ask(f.q);};chips.appendChild(b);});
add("Hello. I give pre-written answers about what CodexImmortal is and what exists today.","b");
panel.innerHTML="<h2>Welcome</h2><p>Click a building or a character. The Guide will walk over and explain what it is, why a reviewer might care, and what is not yet true.</p>";
window.__city={nodes:NODES.length,select:function(id){var n=NODES.filter(function(x){return x.id===id;})[0];if(n)select(n);}};
if(reduced)redraw();else requestAnimationFrame(frame);
})();
