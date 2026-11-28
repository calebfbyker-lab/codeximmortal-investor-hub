(function(){
"use strict";
var cv=document.getElementById("city"),stage=document.getElementById("stage"),labels=document.getElementById("labels");
var gl=null;try{gl=cv.getContext("webgl",{antialias:true,alpha:false});}catch(e){gl=null;}
var mq=window.matchMedia("(prefers-reduced-motion: reduce)");
var reduced=mq.matches,dirty=true;
var panel=document.getElementById("panel");
function esc(s){return String(s).replace(/[&<>]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;"}[c];});}
function m4mul(a,b){var o=new Float32Array(16);for(var i=0;i<4;i++)for(var j=0;j<4;j++){var s=0;for(var k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s;}return o;}
function persp(fy,as,n,f){var t=1/Math.tan(fy/2),o=new Float32Array(16);o[0]=t/as;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o;}
function lookAt(e,c,u){var zx=e[0]-c[0],zy=e[1]-c[1],zz=e[2]-c[2],l=Math.hypot(zx,zy,zz);zx/=l;zy/=l;zz/=l;
 var xx=u[1]*zz-u[2]*zy,xy=u[2]*zx-u[0]*zz,xz=u[0]*zy-u[1]*zx;l=Math.hypot(xx,xy,xz);xx/=l;xy/=l;xz/=l;
 var yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
 return new Float32Array([xx,yx,zx,0,xy,yy,zy,0,xz,yz,zz,0,-(xx*e[0]+xy*e[1]+xz*e[2]),-(yx*e[0]+yy*e[1]+yz*e[2]),-(zx*e[0]+zy*e[1]+zz*e[2]),1]);}
function inv4(m){var i=new Float32Array(16),a=m;
 i[0]=a[5]*a[10]*a[15]-a[5]*a[11]*a[14]-a[9]*a[6]*a[15]+a[9]*a[7]*a[14]+a[13]*a[6]*a[11]-a[13]*a[7]*a[10];
 i[4]=-a[4]*a[10]*a[15]+a[4]*a[11]*a[14]+a[8]*a[6]*a[15]-a[8]*a[7]*a[14]-a[12]*a[6]*a[11]+a[12]*a[7]*a[10];
 i[8]=a[4]*a[9]*a[15]-a[4]*a[11]*a[13]-a[8]*a[5]*a[15]+a[8]*a[7]*a[13]+a[12]*a[5]*a[11]-a[12]*a[7]*a[9];
 i[12]=-a[4]*a[9]*a[14]+a[4]*a[10]*a[13]+a[8]*a[5]*a[14]-a[8]*a[6]*a[13]-a[12]*a[5]*a[10]+a[12]*a[6]*a[9];
 i[1]=-a[1]*a[10]*a[15]+a[1]*a[11]*a[14]+a[9]*a[2]*a[15]-a[9]*a[3]*a[14]-a[13]*a[2]*a[11]+a[13]*a[3]*a[10];
 i[5]=a[0]*a[10]*a[15]-a[0]*a[11]*a[14]-a[8]*a[2]*a[15]+a[8]*a[3]*a[14]+a[12]*a[2]*a[11]-a[12]*a[3]*a[10];
 i[9]=-a[0]*a[9]*a[15]+a[0]*a[11]*a[13]+a[8]*a[1]*a[15]-a[8]*a[3]*a[13]-a[12]*a[1]*a[11]+a[12]*a[3]*a[9];
 i[13]=a[0]*a[9]*a[14]-a[0]*a[10]*a[13]-a[8]*a[1]*a[14]+a[8]*a[2]*a[13]+a[12]*a[1]*a[10]-a[12]*a[2]*a[9];
 i[2]=a[1]*a[6]*a[15]-a[1]*a[7]*a[14]-a[5]*a[2]*a[15]+a[5]*a[3]*a[14]+a[13]*a[2]*a[7]-a[13]*a[3]*a[6];
 i[6]=-a[0]*a[6]*a[15]+a[0]*a[7]*a[14]+a[4]*a[2]*a[15]-a[4]*a[3]*a[14]-a[12]*a[2]*a[7]+a[12]*a[3]*a[6];
 i[10]=a[0]*a[5]*a[15]-a[0]*a[7]*a[13]-a[4]*a[1]*a[15]+a[4]*a[3]*a[13]+a[12]*a[1]*a[7]-a[12]*a[3]*a[5];
 i[14]=-a[0]*a[5]*a[14]+a[0]*a[6]*a[13]+a[4]*a[1]*a[14]-a[4]*a[2]*a[13]-a[12]*a[1]*a[6]+a[12]*a[2]*a[5];
 i[3]=-a[1]*a[6]*a[11]+a[1]*a[7]*a[10]+a[5]*a[2]*a[11]-a[5]*a[3]*a[10]-a[9]*a[2]*a[7]+a[9]*a[3]*a[6];
 i[7]=a[0]*a[6]*a[11]-a[0]*a[7]*a[10]-a[4]*a[2]*a[11]+a[4]*a[3]*a[10]+a[8]*a[2]*a[7]-a[8]*a[3]*a[6];
 i[11]=-a[0]*a[5]*a[11]+a[0]*a[7]*a[9]+a[4]*a[1]*a[11]-a[4]*a[3]*a[9]-a[8]*a[1]*a[7]+a[8]*a[3]*a[5];
 i[15]=a[0]*a[5]*a[10]-a[0]*a[6]*a[9]-a[4]*a[1]*a[10]+a[4]*a[2]*a[9]+a[8]*a[1]*a[6]-a[8]*a[2]*a[5];
 var d=a[0]*i[0]+a[1]*i[4]+a[2]*i[8]+a[3]*i[12];d=1/d;for(var k=0;k<16;k++)i[k]*=d;return i;}
function xf(m,x,y,z,w){return [m[0]*x+m[4]*y+m[8]*z+m[12]*w,m[1]*x+m[5]*y+m[9]*z+m[13]*w,m[2]*x+m[6]*y+m[10]*z+m[14]*w,m[3]*x+m[7]*y+m[11]*z+m[15]*w];}
function hash(s){var h=7;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h;}
function hex(h){var n=parseInt(h.slice(1),16);return [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];}
function mix(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];}
function sc(a,s){return [a[0]*s,a[1]*s,a[2]*s];}
function compile(vs,fs){var p=gl.createProgram();[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].forEach(function(s){var sh=gl.createShader(s[0]);gl.shaderSource(sh,s[1]);gl.compileShader(sh);
 if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh);});
 gl.bindAttribLocation(p,0,"aP");gl.bindAttribLocation(p,1,"aN");gl.bindAttribLocation(p,2,"aC");gl.bindAttribLocation(p,3,"aM");
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p;}
var HASH="float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}";
var VS_S="attribute vec3 aP,aN,aC;attribute vec4 aM;uniform mat4 uVP;varying vec3 vP,vN,vC;varying vec4 vM;void main(){vP=aP;vN=aN;vC=aC;vM=aM;gl_Position=uVP*vec4(aP,1.);}";
var FS_S="precision highp float;"+HASH+"uniform vec3 uCam,uFog;uniform float uT;varying vec3 vP,vN,vC;varying vec4 vM;"+
"void main(){int mt=int(floor(vM.x+.5));vec3 N=normalize(vN);vec3 Vv=uCam-vP;float dist=length(Vv);vec3 V=Vv/dist;vec3 moon=normalize(vec3(-.45,.75,.35));"+
"float dif=max(dot(N,moon),0.);float hemi=.5+.5*N.y;vec3 amb=mix(vec3(.05,.06,.1),vec3(.12,.16,.28),hemi);vec3 col;float alpha=1.;"+
"if(mt==4){float fr=pow(1.-abs(dot(N,V)),2.);col=vC*(.9+.6*fr);alpha=(.07+.2*fr)*(1.-vM.w*.8);}"+
"else if(mt==2){col=vC*1.6;}"+
"else if(mt==3){float g=.85+.15*h21(floor(vP.xz*1.5));col=vC*g*(.5+.5*dif)+amb*vC;}"+
"else if(mt==5){float g=.9+.1*h21(floor(vP.xz*3.));col=vC*g*(.6+.4*dif)+amb*.5;}"+
"else if(mt==6){float w=sin(vP.x*1.7+uT*1.2)*sin(vP.z*1.9-uT*.9);vec3 R=reflect(-V,N);col=vec3(.03,.15,.26)+vec3(.12,.3,.45)*(.5+.5*w)*.5+pow(max(dot(R,moon),0.),40.)*vec3(.8,.9,1.);}"+
"else if(mt==9){col=vC*(.35+.65*dif)+amb*vC;}"+
"else if(mt==1||abs(N.y)>.6){float ao=.55+.45*smoothstep(0.,6.,vP.y);col=vC*(.2+.8*dif)*ao+amb*vC*1.4;col+=vec3(1.,.72,.4)*.07*exp(-vP.y*.5);}"+
"else{bool big=(mt==8);bool vio=(mt==7);float tu=abs(N.x)>abs(N.z)?vP.z:vP.x;vec2 cell=vec2(tu/(big?2.4:1.0),vP.y/(big?1.7:1.25));vec2 id=floor(cell),f=fract(cell);"+
"float win=step(.1,f.x)*step(f.x,.9)*step(.16,f.y)*step(f.y,.82);float r=h21(id+vM.y*7.13+(abs(N.x)>abs(N.z)?5.:0.));float lit=step(r,vM.z)*win*(.88+.12*sin(uT*.5+r*40.));"+
"vec3 R=reflect(-V,N);vec3 sky=mix(vec3(.08,.1,.2),vec3(.3,.38,.58),clamp(R.y*1.4+.25,0.,1.));float fr=pow(1.-max(dot(N,V),0.),3.)*.75+.1;"+
"col=vC*(.22+.55*dif)+amb*vC*1.2;col=mix(col,sky*(.8+.4*dif),win*fr);col*=mix(.55,1.,win);"+
"vec3 warm=mix(vec3(1.,.74,.4),vec3(1.,.9,.7),h21(id+3.7));if(vio)warm=mix(vec3(.62,.4,1.),vec3(.8,.65,1.),h21(id+3.7));col+=lit*warm*(big?1.5:1.25);"+
"col+=vec3(1.,.72,.4)*.05*exp(-vP.y*.4)*win;}"+
"if(mt!=4){col=mix(col,uFog*.85,vM.w*.75);}"+
"float fg=1.-exp(-dist*.0105);col=mix(col,uFog,fg*.8);col=col/(1.+col*.18);col=pow(col,vec3(.92));gl_FragColor=vec4(col,alpha);}";
var VS_L="attribute vec3 aP,aC;uniform mat4 uVP;varying vec3 vC;void main(){vC=aC;gl_Position=uVP*vec4(aP,1.);}";
var FS_L="precision highp float;varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}";
var VS_K="attribute vec2 aP;varying vec2 vU;void main(){vU=aP;gl_Position=vec4(aP,.999,1.);}";
var FS_K="precision highp float;"+HASH+"uniform mat4 uIV;uniform float uT;varying vec2 vU;"+
"void main(){vec4 a=uIV*vec4(vU,1.,1.);vec4 b=uIV*vec4(vU,-1.,1.);vec3 dir=normalize(a.xyz/a.w-b.xyz/b.w);"+
"float h=dir.y;vec3 hor=vec3(.11,.13,.24),zen=vec3(.012,.025,.075);vec3 c=mix(hor,zen,clamp(pow(max(h,0.),.45),0.,1.));if(h<0.)c=hor*.8;"+
"vec3 p=floor(dir*260.);float s=h31(p);c+=vec3(.9,.92,1.)*step(.9975,s)*(.5+.5*sin(uT*1.3+s*80.))*smoothstep(0.,.25,h);"+
"vec3 moon=normalize(vec3(-.45,.75,.35));float md=dot(dir,moon);c+=vec3(1.,.97,.88)*smoothstep(.9992,.9996,md)+vec3(.5,.55,.75)*exp((md-1.)*180.)*.5;"+
"float am=smoothstep(.12,.45,h)*smoothstep(.95,.5,h);float n=vn(dir.xz/(h+.35)*2.2+vec2(uT*.02,0.));float band=sin(dir.x*5.+n*4.+uT*.05)*.5+.5;"+
"vec3 au=mix(vec3(.15,.9,.6),vec3(.55,.35,.95),clamp(h*1.6,0.,1.));c+=au*band*n*am*.28;gl_FragColor=vec4(c,1.);}";
var pS,pL,pK;
if(!gl){panel.innerHTML="<h2>3D view unavailable</h2><p>This browser could not start WebGL. The list view below has the same content.</p>";}
else{try{pS=compile(VS_S,FS_S);pL=compile(VS_L,FS_L);pK=compile(VS_K,FS_K);}catch(e){gl=null;panel.innerHTML="<h2>3D view unavailable</h2><p>Shader setup failed. The list view below has the same content.</p>";console.warn(e.message);}}
var STRIDE=13;
function Vt(a,p,n,c,m){a.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],m[0],m[1],m[2],m[3]);}
function quad(a,p0,p1,p2,p3,n,c,m){Vt(a,p0,n,c,m);Vt(a,p1,n,c,m);Vt(a,p2,n,c,m);Vt(a,p0,n,c,m);Vt(a,p2,n,c,m);Vt(a,p3,n,c,m);}
function box(a,cx,y,cz,w,h,d,c,m){var x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2,y1=y+h;
 quad(a,[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0],c,m);
 quad(a,[x0,y,z1],[x1,y,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],c,m);
 quad(a,[x1,y,z1],[x1,y,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0],c,m);
 quad(a,[x1,y,z0],[x0,y,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],c,m);
 quad(a,[x0,y,z0],[x0,y,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],c,m);}
function prism(a,cx,cz,r,y,h,n,c,m){var i,y1=y+h;for(i=0;i<n;i++){var a0=i/n*6.2832+.3927,a1=(i+1)/n*6.2832+.3927,am=(a0+a1)/2,nn=[Math.cos(am),0,Math.sin(am)];
 var p0=[cx+Math.cos(a0)*r,y,cz+Math.sin(a0)*r],p1=[cx+Math.cos(a1)*r,y,cz+Math.sin(a1)*r];
 quad(a,p0,p1,[p1[0],y1,p1[2]],[p0[0],y1,p0[2]],nn,c,m);
 Vt(a,[cx,y1,cz],[0,1,0],c,m);Vt(a,[p1[0],y1,p1[2]],[0,1,0],c,m);Vt(a,[p0[0],y1,p0[2]],[0,1,0],c,m);}}
function boxT(a,cx,cy,cz,sx,sy,sz,c,m,yaw,pitch,px,py,pz){var hx=sx/2,hy=sy/2,hz=sz/2;
 var f=[[[0,1,0],[-hx,hy,hz],[hx,hy,hz],[hx,hy,-hz],[-hx,hy,-hz]],[[0,0,1],[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]],[[1,0,0],[hx,-hy,hz],[hx,-hy,-hz],[hx,hy,-hz],[hx,hy,hz]],
 [[0,0,-1],[hx,-hy,-hz],[-hx,-hy,-hz],[-hx,hy,-hz],[hx,hy,-hz]],[[-1,0,0],[-hx,-hy,-hz],[-hx,-hy,hz],[-hx,hy,hz],[-hx,hy,-hz]]];
 var cp=Math.cos(pitch),sp=Math.sin(pitch),cyw=Math.cos(yaw),syw=Math.sin(yaw);
 function T(v,isN){var x=v[0]+(isN?0:cx),y=v[1]+(isN?0:cy),z=v[2]+(isN?0:cz);var y2=y*cp-z*sp,z2=y*sp+z*cp;y=y2;z=z2;var x3=x*cyw+z*syw,z3=-x*syw+z*cyw;return isN?[x3,y,z3]:[x3+px,y+py,z3+pz];}
 f.forEach(function(q){var n=T(q[0],true);quad(a,T(q[1]),T(q[2]),T(q[3]),T(q[4]),n,c,m);});}
function lineBox(L,cx,y,cz,w,h,d,c){var x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2,y1=y+h;
 var P=[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]];
 [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].forEach(function(e){L.push(P[e[0]][0],P[e[0]][1],P[e[0]][2],c[0],c[1],c[2],P[e[1]][0],P[e[1]][1],P[e[1]][2],c[0],c[1],c[2]);});}
function lineSeg(L,a,b,c){L.push(a[0],a[1],a[2],c[0],c[1],c[2],b[0],b[1],b[2],c[0],c[1],c[2]);}
var DC={};DISTRICTS.forEach(function(d){DC[d.id]=d;d.rgb=hex(d.color);});
var LAY={warlab:{c:[0,-33],cols:4,sp:9.5},commercial:{c:[38,-2],cols:3,sp:12.5},research:{c:[26,33],cols:3,sp:10},infra:{c:[-16,32],cols:2,sp:10},web:{c:[-37,-3],cols:3,sp:10}};
var byD={};NODES.forEach(function(n){(byD[n.d]=byD[n.d]||[]).push(n);});
Object.keys(byD).forEach(function(k){var L=LAY[k],arr=byD[k],cols=L.cols,rows=Math.ceil(arr.length/cols);
 arr.forEach(function(n,i){var c=i%cols,r=Math.floor(i/cols);n.x=L.c[0]+(c-(cols-1)/2)*L.sp;n.z=L.c[1]+(r-(rows-1)/2)*L.sp;n.seed=hash(n.id)%997;
  var t=n.type;if(t==="repo"){n.w=5;n.d3=5;n.h=12+n.seed%7;}else if(t==="module"){n.w=3.2;n.d3=3.2;n.h=17+n.seed%6;}else if(t==="product"){n.w=8;n.d3=5.2;n.h=7;}else if(t==="site"){n.w=2.6;n.d3=2.6;n.h=25;}else{n.w=5;n.d3=5;n.h=8;}});
 L.half=[Math.max(cols*L.sp/2+2,8),Math.max(rows*L.sp/2+2,8)];});
var SPIRE={id:"spire",name:"CodexImmortal tower",x:0,z:0,w:6,d3:6,h:44,type:"spire",d:"center",ev:"packaged",seed:99,
 what:"The central tower stands for the shared principle: agents propose, humans approve, everything is auditable.",
 why:"Every building in the city is meant to follow that principle.",
 not:"It is a symbol, not a product. Principles are stated here, and only the demo shows any of them running."};
function volumes(n){var w=n.w,d=n.d3,h=n.h,t=n.type,v=[];
 if(t==="repo"){v.push({x:0,z:0,w:w*1.5,d:d*1.5,y:0,h:1.4,k:"s"},{x:0,z:0,w:w,d:d,y:1.4,h:h,k:"g"},{x:0,z:0,w:w*.62,d:d*.62,y:1.4+h,h:h*.3,k:"g"},{x:0,z:0,w:1.4,d:1.4,y:1.4+h*1.3,h:.9,k:"s"});}
 else if(t==="module"){v.push({x:0,z:0,w:w*1.5,d:d*1.5,y:0,h:1,k:"s"},{x:0,z:0,w:w,d:d,y:1,h:h,k:"g"},{x:0,z:0,w:w*.5,d:d*.5,y:1+h,h:1.6,k:"s"},{x:0,z:0,w:.28,d:.28,y:2.6+h,h:5,k:"a"});}
 else if(t==="product"){v.push({x:0,z:0,w:w*1.12,d:d*1.25,y:0,h:.5,k:"s"},{x:0,z:0,w:w,d:d*.8,y:.5,h:3.4,k:"G"},{x:w*.12,z:0,w:w*.74,d:d*.8,y:3.9,h:3,k:"G"},{x:w*.08,z:0,w:w*.9,d:d*.98,y:6.9,h:.4,k:"s"});}
 else if(t==="site"){v.push({x:0,z:0,w:w*1.7,d:d*1.7,y:0,h:1,k:"s"},{x:0,z:0,w:w,d:d,y:1,h:h,k:"g"},{x:0,z:0,w:w*.55,d:d*.55,y:1+h,h:3,k:"s"},{x:0,z:0,w:.3,d:.3,y:4+h,h:6,k:"a"});}
 return v;}
var GLASS_BASE=[.09,.13,.2],ROAD=[.085,.1,.14],GROUND=[.04,.055,.085],STONE=[.55,.52,.46];
function nodeColor(n){return mix(GLASS_BASE,DC[n.d].rgb,.22);}
var nTri=0,nGhost=0,nLine=0,bufTri,bufGhost,bufLine,bufDyn,bufDynL,bufSky;
var filter="all",selected=null,hover=null,t=0,last=0,auto=true;
if(gl){bufTri=gl.createBuffer();bufGhost=gl.createBuffer();bufLine=gl.createBuffer();bufDyn=gl.createBuffer();bufDynL=gl.createBuffer();bufSky=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,bufSky);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);}
function buildStatic(){
 var T=[],G=[],L=[],i;
 box(T,0,-.5,0,260,.5,260,GROUND,[3,0,0,0]);
 quad(T,[-10,.02,10],[10,.02,10],[10,.02,-10],[-10,.02,-10],[0,1,0],[.1,.12,.17],[3,0,0,0]);
 var RN=64;for(i=0;i<RN;i++){var a0=i/RN*6.2832,a1=(i+1)/RN*6.2832,r0=12,r1=16;
  quad(T,[Math.cos(a0)*r0,.04,Math.sin(a0)*r0],[Math.cos(a1)*r0,.04,Math.sin(a1)*r0],[Math.cos(a1)*r1,.04,Math.sin(a1)*r1],[Math.cos(a0)*r1,.04,Math.sin(a0)*r1],[0,1,0],ROAD,[5,0,0,0]);
  lineSeg(L,[Math.cos(a0)*14,.09,Math.sin(a0)*14],[Math.cos(a1)*14,.09,Math.sin(a1)*14],[.55,.45,.2]);}
 DISTRICTS.forEach(function(d){var Ld=LAY[d.id],c=Ld.c,len=Math.hypot(c[0],c[1]),ux=c[0]/len,uz=c[1]/len,px=-uz*1.8,pz=ux*1.8,mh=Math.min(Ld.half[0],Ld.half[1]);
  var s0=[ux*16,uz*16],s1=[c[0]-ux*mh*.9,c[1]-uz*mh*.9];
  quad(T,[s0[0]-px,.04,s0[1]-pz],[s0[0]+px,.04,s0[1]+pz],[s1[0]+px,.04,s1[1]+pz],[s1[0]-px,.04,s1[1]-pz],[0,1,0],ROAD,[5,0,0,0]);
  lineSeg(L,[s0[0],.09,s0[1]],[s1[0],.09,s1[1]],[.55,.45,.2]);
  var dim=(filter!=="all"&&filter!==d.id),hx=Ld.half[0],hz=Ld.half[1];
  quad(T,[c[0]-hx,.03,c[1]+hz],[c[0]+hx,.03,c[1]+hz],[c[0]+hx,.03,c[1]-hz],[c[0]-hx,.03,c[1]-hz],[0,1,0],mix([.09,.1,.14],d.rgb,.16),[3,0,0,dim?1:0]);
  lineBox(L,c[0],.1,c[1],hx*2,.01,hz*2,sc(d.rgb,dim?.4:1.3));
  for(i=0;i<4;i++){var lx=c[0]+((i&1)?hx-1:-(hx-1)),lz=c[1]+((i&2)?hz-1:-(hz-1));
   box(T,lx,0,lz,.18,3.6,.18,[.2,.22,.28],[1,0,0,dim?1:0]);box(T,lx,3.6,lz,.9,.18,.5,[1,.85,.55],[2,0,0,0]);}});
 for(i=0;i<24;i++){var an=i/24*6.2832,lx=Math.cos(an)*16.6,lz=Math.sin(an)*16.6;box(T,lx,0,lz,.16,3.4,.16,[.2,.22,.28],[1,0,0,0]);box(T,lx,3.4,lz,.7,.16,.7,[1,.85,.55],[2,0,0,0]);}
 quad(T,[-6.4,.1,6.4],[6.4,.1,6.4],[6.4,.1,-6.4],[-6.4,.1,-6.4],[0,1,0],[1,1,1],[6,0,0,0]);
 box(T,0,0,0,9,.6,9,[.5,.5,.52],[1,0,0,0]);
 box(T,0,.6,0,6,8,6,[.14,.2,.3],[0,5,.8,0]);box(T,0,8.6,0,4.8,18,4.8,[.12,.2,.32],[0,8,.8,0]);box(T,0,26.6,0,3.4,10,3.4,[.15,.22,.35],[0,3,.85,0]);
 box(T,0,36.6,0,2.2,4,2.2,[1,.82,.5],[2,0,0,0]);box(T,0,40.6,0,.4,8,.4,[1,.85,.55],[2,0,0,0]);box(T,0,48.4,0,.9,.9,.9,[1,.35,.25],[2,0,0,0]);
 for(i=0;i<4;i++){var q=i*1.5708+.785;box(T,Math.cos(q)*3.2,.6,Math.sin(q)*3.2,.45,6,.45,STONE,[1,0,0,0]);}
 NODES.forEach(function(n){var dim=(filter!=="all"&&filter!==n.d),fade=dim?1:0,ev=n.ev,col=nodeColor(n),acc=DC[n.d].rgb;
  var ghost=(ev==="specified"),unv=(ev==="unverified"),litp=(ghost||unv)?0:(n.type==="product"?.9:(ev==="simulation"?.55:.6));
  var gmat=ev==="simulation"?7:0,vs=volumes(n);if(unv)col=[.2,.19,.2];
  vs.forEach(function(v){var gx=n.x+v.x,gz=n.z+v.z;
   if(ghost){if(v.k==="a")return;var gc=mix([1,.82,.4],acc,.25);box(G,gx,v.y,gz,v.w,v.h,v.d,gc,[4,0,0,fade]);lineBox(L,gx,v.y,gz,v.w,v.h,v.d,sc(gc,dim?.3:1));return;}
   if(v.k==="s")box(T,gx,v.y,gz,v.w,v.h,v.d,unv?[.28,.27,.27]:STONE,[1,n.seed,0,fade]);
   else if(v.k==="a")box(T,gx,v.y,gz,v.w,v.h,v.d,unv?[.3,.3,.3]:[1,.85,.55],[unv?1:2,0,0,fade]);
   else box(T,gx,v.y,gz,v.w,v.h,v.d,col,[v.k==="G"?(ev==="simulation"?7:8):gmat,n.seed,litp,fade]);});
  if(n.type==="demo"){var R=2.5;prism(T,n.x,n.z,R*1.35,0,.5,8,STONE,[1,0,0,fade]);prism(T,n.x,n.z,R,.5,n.h,8,col,[gmat,n.seed,litp,fade]);prism(T,n.x,n.z,R*1.2,.5+n.h,.5,8,STONE,[1,0,0,fade]);}
  if(!ghost&&!unv){var top=0;vs.forEach(function(v){if(v.k!=="a"&&v.y+v.h>top)top=v.y+v.h;});if(n.type==="demo")top=.5+n.h+.5;
   box(T,n.x,top,n.z,n.type==="demo"?4.6:(n.type==="product"?n.w*.9:n.w*.55),.18,n.type==="demo"?4.6:(n.type==="product"?n.d3*.98:n.d3*.55),acc,[2,0,0,0]);}
  if(n.type==="product"&&!ghost){var pz=n.z+n.d3/2;
   box(T,n.x,0,pz+2.8,7.2,.12,3.6,[.6,.58,.52],[1,0,0,0]);
   quad(T,[n.x-3,.14,pz+4.2],[n.x+3,.14,pz+4.2],[n.x+3,.14,pz+1.4],[n.x-3,.14,pz+1.4],[0,1,0],[1,1,1],[6,0,0,0]);
   [[-4.6,1.8],[4.8,2.4],[-5.2,-1.5],[5.4,-2]].forEach(function(o){box(T,n.x+o[0],0,n.z+o[1],.3,1.6,.3,[.25,.18,.12],[1,0,0,0]);box(T,n.x+o[0],1.4,n.z+o[1],1.9,1.8,1.9,[.07,.22,.12],[9,0,0,0]);box(T,n.x+o[0],2.8,n.z+o[1],1.2,1.2,1.2,[.09,.27,.15],[9,0,0,0]);});}
  if(ev==="tested"){var by=n.type==="demo"?.5+n.h+.9:n.h+3;box(T,n.x,by,n.z,.9,.9,.9,[.2,1,.55],[2,0,0,0]);box(T,n.x,by+.9,n.z,.12,6,.12,[.2,1,.55],[2,0,0,0]);}});
 var sT=new Float32Array(T),sG=new Float32Array(G),sL=new Float32Array(L);nTri=sT.length/STRIDE;nGhost=sG.length/STRIDE;nLine=sL.length/6;
 gl.bindBuffer(gl.ARRAY_BUFFER,bufTri);gl.bufferData(gl.ARRAY_BUFFER,sT,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,bufGhost);gl.bufferData(gl.ARRAY_BUFFER,sG,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,bufLine);gl.bufferData(gl.ARRAY_BUFFER,sL,gl.STATIC_DRAW);}
var CH=ROLES.map(function(r,i){var a=i*1.26+.4;return {role:r,x:Math.cos(a)*10.5,z:Math.sin(a)*10.5,tx:null,tz:null,yaw:0,phase:i*1.7,wait:i*1.2,kind:"char",rgb:hex(r.color),hair:hex(r.hair),moving:false,w:1,d3:1,h:3};});
var guide=CH[4];
var CARS=[];for(var ci=0;ci<14;ci++)CARS.push({a:ci/14*6.2832,sp:(ci%2?1:-1)*(.16+.02*(ci%4)),r:ci%2?13:15,c:[[.7,.1,.1],[.15,.25,.55],[.8,.8,.82],[.2,.2,.22],[.65,.5,.15]][ci%5]});
var D=[],DL=[];
function figure(c,tm){var r=c.rgb,sw=c.moving&&!reduced?Math.sin(tm*8+c.phase)*.7:0,bob=c.moving&&!reduced?Math.abs(Math.sin(tm*8+c.phase))*.08:0;
 var px=c.x,pz=c.z,yw=c.yaw,skin=[.86,.68,.55],dark=[.1,.12,.18],ME=[2,0,0,0],M1=[1,0,0,0],cs=Math.cos(yw),sn=Math.sin(yw);
 boxT(D,0,-.7,0,.34,1.4,.34,dark,M1,yw,sw,px-.18*cs,1.5+bob,pz+.18*sn);
 boxT(D,0,-.7,0,.34,1.4,.34,dark,M1,yw,-sw,px+.18*cs,1.5+bob,pz-.18*sn);
 boxT(D,0,0,0,.9,1.35,.5,mix(r,[0,0,0],.15),M1,yw,0,px,2.18+bob,pz);
 boxT(D,0,0,0,.92,.12,.52,[.9,.76,.4],ME,yw,0,px,2.2+bob,pz);
 boxT(D,0,-.6,0,.24,1.2,.26,mix(r,[0,0,0],.1),M1,yw,-sw*.8,px-.58*cs,2.82+bob,pz+.58*sn);
 boxT(D,0,-.6,0,.24,1.2,.26,mix(r,[0,0,0],.1),M1,yw,sw*.8,px+.58*cs,2.82+bob,pz-.58*sn);
 boxT(D,0,0,0,.42,.46,.42,skin,M1,yw,0,px,3.12+bob,pz);
 boxT(D,0,0,0,.46,.2,.46,c.hair,M1,yw,0,px,3.34+bob,pz);
 if(c===guide){boxT(D,0,0,0,.08,2.6,.08,[.9,.8,.5],M1,yw,0,px+.8*cs,1.3,pz-.8*sn);boxT(D,0,0,0,.22,.22,.22,[1,.85,.5],ME,yw,0,px+.8*cs,2.65,pz-.8*sn);}}
function dynScene(tm){D.length=0;DL.length=0;
 CH.forEach(function(c){figure(c,tm);});
 CARS.forEach(function(c){var an=reduced?c.a:c.a+tm*c.sp,x=Math.cos(an)*c.r,z=Math.sin(an)*c.r,dir=c.sp>0?1:-1,fx=-Math.sin(an)*dir,fz=Math.cos(an)*dir,yw=Math.atan2(-fz,fx);
  boxT(D,0,0,0,2.2,.7,1.0,c.c,[1,0,0,0],yw,0,x,.55,z);
  boxT(D,0,0,0,1.1,.5,.9,[.08,.1,.14],[1,0,0,0],yw,0,x-.1*fx,1.05,z-.1*fz);
  boxT(D,0,0,0,.12,.16,.7,[1,.95,.8],[2,0,0,0],yw,0,x+1.12*fx,.6,z+1.12*fz);
  boxT(D,0,0,0,.12,.16,.7,[1,.15,.1],[2,0,0,0],yw,0,x-1.12*fx,.6,z-1.12*fz);});
 var tg=hover||selected;if(tg){if(tg.kind==="char")lineBox(DL,tg.x,0,tg.z,1.8,3.8,1.8,[1,.9,.55]);else{var hh=tg===SPIRE?50:(tg.type==="product"?7.3:tg.h*1.3+8);lineBox(DL,tg.x,0,tg.z,tg.w*1.5,hh,tg.d3*1.5,[1,.9,.55]);}}}
var cam={tx:0,ty:7,tz:0,yaw:.65,pitch:.42,dist:92,gtx:0,gty:7,gtz:0,gdist:92,fov:.82};
function camEye(){var cp=Math.cos(cam.pitch);return [cam.tx+cam.dist*cp*Math.sin(cam.yaw),cam.ty+cam.dist*Math.sin(cam.pitch),cam.tz+cam.dist*cp*Math.cos(cam.yaw)];}
var VP=new Float32Array(16),IVP=new Float32Array(16),cw=1,ch=1;
function resize(){var dpr=Math.min(window.devicePixelRatio||1,2),w=Math.max(320,stage.clientWidth),h=Math.round(w*9/16);cv.style.height=h+"px";cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);cw=w;ch=h;dirty=true;}
window.addEventListener("resize",resize);
function setAttribs(spec,stride){for(var i=0;i<4;i++){var s=spec[i];if(s){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,s[0],gl.FLOAT,false,stride*4,s[1]*4);}else gl.disableVertexAttribArray(i);}}
function drawTri(buf,count){if(!count)return;gl.bindBuffer(gl.ARRAY_BUFFER,buf);setAttribs([[3,0],[3,3],[3,6],[4,9]],STRIDE);gl.drawArrays(gl.TRIANGLES,0,count);}
function drawLines(buf,count){if(!count)return;gl.bindBuffer(gl.ARRAY_BUFFER,buf);setAttribs([[3,0],null,[3,3],null],6);gl.drawArrays(gl.LINES,0,count);}
function U(p,n){return gl.getUniformLocation(p,n);}
function render(){
 if(!gl)return;
 gl.viewport(0,0,cv.width,cv.height);gl.clearColor(.05,.06,.1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 var eye=camEye(),P=persp(cam.fov,cw/ch,.5,600),Vw=lookAt(eye,[cam.tx,cam.ty,cam.tz],[0,1,0]);VP=m4mul(P,Vw);IVP=inv4(VP);
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
 gl.useProgram(pK);gl.uniformMatrix4fv(U(pK,"uIV"),false,IVP);gl.uniform1f(U(pK,"uT"),t);
 gl.bindBuffer(gl.ARRAY_BUFFER,bufSky);setAttribs([[2,0],null,null,null],2);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
 gl.useProgram(pS);gl.uniformMatrix4fv(U(pS,"uVP"),false,VP);gl.uniform3fv(U(pS,"uCam"),eye);gl.uniform3fv(U(pS,"uFog"),[.07,.09,.17]);gl.uniform1f(U(pS,"uT"),t);
 drawTri(bufTri,nTri);
 dynScene(t);var dd=new Float32Array(D);gl.bindBuffer(gl.ARRAY_BUFFER,bufDyn);gl.bufferData(gl.ARRAY_BUFFER,dd,gl.DYNAMIC_DRAW);drawTri(bufDyn,dd.length/STRIDE);
 gl.useProgram(pL);gl.uniformMatrix4fv(U(pL,"uVP"),false,VP);drawLines(bufLine,nLine);
 var dl=new Float32Array(DL);gl.bindBuffer(gl.ARRAY_BUFFER,bufDynL);gl.bufferData(gl.ARRAY_BUFFER,dl,gl.DYNAMIC_DRAW);drawLines(bufDynL,dl.length/6);
 gl.useProgram(pS);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);drawTri(bufGhost,nGhost);gl.depthMask(true);gl.disable(gl.BLEND);
 updateLabels();}
var LB=[];
function mkLabel(o,cls,text){var e=document.createElement("div");e.className="lb "+cls;e.textContent=text;labels.appendChild(e);LB.push({e:e,o:o});}
DISTRICTS.forEach(function(d){var L=LAY[d.id],e=document.createElement("div");e.className="lb dist";e.textContent=d.name;e.style.color=d.color;labels.appendChild(e);LB.push({e:e,o:{x:L.c[0],z:L.c[1]+L.half[1]+1.2,dist:true,d:d.id}});});
NODES.forEach(function(n){mkLabel(n,"nd",n.name+(n.ev==="unverified"?"  ?":"")+(n.ev==="tested"?"  \u2713":""));});
mkLabel(SPIRE,"nd tw","CodexImmortal");
CH.forEach(function(c){mkLabel(c,"ch",c.role.name);});
function updateLabels(){LB.forEach(function(L){var o=L.o,y=o.dist?.5:(o.kind==="char"?4.3:(o.type==="product"?8.6:(o===SPIRE?50:(o.h*1.3+4.6)))),p=xf(VP,o.x,y,o.z,1);
 if(p[3]<=0){L.e.style.display="none";return;}L.e.style.display="block";var sx=(p[0]/p[3]*.5+.5)*cw,sy=(1-(p[1]/p[3]*.5+.5))*ch;
 L.e.style.transform="translate("+sx.toFixed(1)+"px,"+sy.toFixed(1)+"px) translate(-50%,-100%)";
 var dim=false;if(o.dist)dim=(filter!=="all"&&filter!==o.d);else if(o!==SPIRE&&o.kind!=="char")dim=(filter!=="all"&&filter!==o.d);L.e.style.opacity=dim?.25:1;});}
function ray(mx,my){var nx=mx/cw*2-1,ny=1-my/ch*2,a=xf(IVP,nx,ny,-1,1),b=xf(IVP,nx,ny,1,1);a=[a[0]/a[3],a[1]/a[3],a[2]/a[3]];b=[b[0]/b[3],b[1]/b[3],b[2]/b[3]];var d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(d[0],d[1],d[2]);return {o:a,d:[d[0]/l,d[1]/l,d[2]/l]};}
function hitBox(r,n,hh,sx){var mn=[n.x-n.w*sx/2,0,n.z-n.d3*sx/2],mx=[n.x+n.w*sx/2,hh,n.z+n.d3*sx/2],t0=0,t1=1e9;
 for(var i=0;i<3;i++){var o=r.o[i],d=r.d[i];if(Math.abs(d)<1e-9){if(o<mn[i]||o>mx[i])return -1;}else{var a=(mn[i]-o)/d,b=(mx[i]-o)/d;if(a>b){var q=a;a=b;b=q;}t0=Math.max(t0,a);t1=Math.min(t1,b);if(t0>t1)return -1;}}return t0;}
function pick(mx,my){var r=ray(mx,my),best=null,bt=1e9;
 CH.forEach(function(c){var ox=c.x-r.o[0],oy=2.2-r.o[1],oz=c.z-r.o[2],tt=ox*r.d[0]+oy*r.d[1]+oz*r.d[2];if(tt<0)return;var px=r.o[0]+r.d[0]*tt-c.x,py=r.o[1]+r.d[1]*tt-2.2,pz=r.o[2]+r.d[2]*tt-c.z;if(Math.hypot(px,py*.6,pz)<1.7&&tt<bt){bt=tt;best=c;}});
 NODES.concat([SPIRE]).forEach(function(n){if(n!==SPIRE&&filter!=="all"&&filter!==n.d)return;var hh=n===SPIRE?50:(n.type==="product"?7.3:n.h*1.3+8),th=hitBox(r,n,hh,(n.type==="product"||n===SPIRE)?1:1.4);if(th>=0&&th<bt){bt=th;best=n;}});
 return best;}
function showNode(n){var evl=EVIDENCE[n.ev]+(n.env?" Environment: "+n.env+".":"");
 panel.innerHTML="<h2>"+esc(n.name)+"</h2><p class=meta>"+(n.d==="center"?"Center":esc(DC[n.d].name))+" district \u00b7 "+esc(n.type)+" \u00b7 "+esc(n.vis||"")+" \u00b7 evidence: <b>"+esc(n.ev)+"</b></p>"+
 "<h3>What it is</h3><p>"+esc(n.what)+"</p><h3>Why a reviewer might care</h3><p>"+esc(n.why)+"</p><h3>What is not yet true</h3><p>"+esc(n.not)+"</p><p class=meta>"+esc(evl)+"</p>";}
function showChar(c){var r=c.role;panel.innerHTML="<h2>"+esc(r.name)+"</h2><p class=meta>Illustration of a planned role. This figure is not a running agent.</p><h3>Role</h3><p>"+esc(r.what)+"</p><h3>What exists today</h3><p>"+esc(r.real)+"</p><h3>What is not yet true</h3><p>No autonomous deployment, customer use or outside review is claimed.</p>";}
function setLive(s){document.getElementById("live").textContent=s;}
function flyTo(n){var hh=n===SPIRE?24:(n.type==="product"?4:Math.min(n.h*.6,10));cam.gtx=n.x;cam.gty=hh;cam.gtz=n.z;cam.gdist=n===SPIRE?58:(n.type==="product"?30:34);auto=false;
 if(reduced){cam.tx=cam.gtx;cam.ty=cam.gty;cam.tz=cam.gtz;cam.dist=cam.gdist;}}
function select(o){selected=o;dirty=true;
 if(o.kind==="char"){showChar(o);return;}
 flyTo(o);
 var done=function(){guide.busy=false;showNode(o);dirty=true;setLive(o.name+": "+o.what);};
 var gx=o.x+o.w/2+2.2,gz=o.z+o.d3/2+2.2;
 if(reduced||o===SPIRE){guide.x=gx;guide.z=gz;done();return;}
 guide.busy=true;guide.fast=true;guide.tx=gx;guide.tz=gz;guide.onArrive=function(){guide.fast=false;done();};
 panel.innerHTML="<h2>The Guide is walking to "+esc(o.name)+"\u2026</h2>";}
var drag=null;
cv.addEventListener("pointerdown",function(e){if(cv.setPointerCapture)cv.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,moved:0};auto=false;});
cv.addEventListener("pointermove",function(e){var r=cv.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top;
 if(drag&&(e.buttons&1)){var dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;cam.yaw-=dx*.006;cam.pitch=Math.max(.12,Math.min(1.3,cam.pitch+dy*.005));dirty=true;}
 else{var h=pick(mx,my);if(h!==hover){hover=h;cv.style.cursor=h?"pointer":"grab";dirty=true;}}});
cv.addEventListener("pointerup",function(e){var r=cv.getBoundingClientRect();if(drag&&drag.moved<5){var o=pick(e.clientX-r.left,e.clientY-r.top);if(o)select(o);}drag=null;});
cv.addEventListener("wheel",function(e){e.preventDefault();cam.dist=Math.max(14,Math.min(150,cam.dist*(1+Math.sign(e.deltaY)*.08)));cam.gdist=cam.dist;auto=false;dirty=true;},{passive:false});
document.getElementById("home").addEventListener("click",function(){cam.gtx=0;cam.gty=7;cam.gtz=0;cam.gdist=92;if(reduced){cam.tx=0;cam.ty=7;cam.tz=0;cam.dist=92;}selected=null;dirty=true;});
var list=document.getElementById("list"),fbar=document.getElementById("filters");
function buildList(){list.innerHTML="";
 DISTRICTS.forEach(function(d){if(filter!=="all"&&filter!==d.id)return;var h=document.createElement("h3");h.textContent=d.name;list.appendChild(h);var ul=document.createElement("ul");
  NODES.filter(function(n){return n.d===d.id;}).forEach(function(n){var li=document.createElement("li"),b=document.createElement("button");b.type="button";b.textContent=n.name+" ("+n.ev+")";b.addEventListener("click",function(){select(n);});li.appendChild(b);ul.appendChild(li);});list.appendChild(ul);});
 var b2=document.createElement("button");b2.type="button";b2.textContent="CodexImmortal tower (center)";b2.addEventListener("click",function(){select(SPIRE);});list.appendChild(b2);
 var h2=document.createElement("h3");h2.textContent="Characters (illustrations of planned roles)";list.appendChild(h2);var ul2=document.createElement("ul");
 CH.forEach(function(c){var li=document.createElement("li"),b=document.createElement("button");b.type="button";b.textContent=c.role.name;b.addEventListener("click",function(){select(c);});li.appendChild(b);ul2.appendChild(li);});list.appendChild(ul2);}
function buildFilters(){[{id:"all",name:"All districts"}].concat(DISTRICTS).forEach(function(o){var b=document.createElement("button");b.type="button";b.textContent=o.name;b.setAttribute("aria-pressed",o.id==="all");b.dataset.f=o.id;
 b.addEventListener("click",function(){filter=o.id;Array.prototype.forEach.call(fbar.children,function(x){x.setAttribute("aria-pressed",x.dataset.f===filter);});buildList();if(gl)buildStatic();dirty=true;});fbar.appendChild(b);});}
buildFilters();buildList();
var log=document.getElementById("log"),q=document.getElementById("q");
function add(text,cls){var d=document.createElement("div");d.className="m "+cls;d.textContent=text;log.appendChild(d);log.scrollTop=log.scrollHeight;}
function ask(text){if(!text.trim())return;add(text,"u");add(answer(text).text,"b");}
document.getElementById("f").addEventListener("submit",function(e){e.preventDefault();ask(q.value);q.value="";});
var chips=document.getElementById("chips");FAQ.slice(0,8).forEach(function(f){var b=document.createElement("button");b.type="button";b.textContent=f.q;b.onclick=function(){ask(f.q);};chips.appendChild(b);});
add("Hello. I give pre-written answers about what CodexImmortal is and what exists today.","b");
if(gl)panel.innerHTML="<h2>Welcome</h2><p>Drag to orbit, scroll to zoom, click a building or a figure. The Guide will walk over and explain what it is, why a reviewer might care, and what is not yet true.</p>";
function update(dt){CH.forEach(function(c){c.moving=false;
 if(c.tx!==null){var dx=c.tx-c.x,dz=c.tz-c.z,d=Math.hypot(dx,dz);if(d<.15){c.tx=null;if(c.onArrive){var f=c.onArrive;c.onArrive=null;f();}}
  else{var sp=(c===guide&&c.fast?11:2.6)*dt;c.x+=dx/d*Math.min(sp,d);c.z+=dz/d*Math.min(sp,d);c.yaw=Math.atan2(dx,dz);c.moving=true;}}
 else if(c!==guide||!guide.busy){c.wait-=dt;if(c.wait<=0&&!reduced){var n=NODES[Math.floor(Math.random()*NODES.length)];c.tx=n.x+n.w/2+2.5+Math.random()*1.5;c.tz=n.z+n.d3/2+2.5+Math.random()*1.5;c.wait=2+Math.random()*4;}}});}
function frame(ts){var dt=Math.min(.05,(ts-last)/1000||0);last=ts;
 var move=Math.abs(cam.tx-cam.gtx)+Math.abs(cam.tz-cam.gtz)+Math.abs(cam.dist-cam.gdist)+Math.abs(cam.ty-cam.gty)>.02;
 if(!reduced){t+=dt;update(dt);if(auto)cam.yaw+=dt*.045;}
 if(move&&!reduced){var k=1-Math.pow(.0015,dt);cam.tx+=(cam.gtx-cam.tx)*k;cam.ty+=(cam.gty-cam.ty)*k;cam.tz+=(cam.gtz-cam.tz)*k;cam.dist+=(cam.gdist-cam.dist)*k;}
 if(!reduced||dirty||move){render();dirty=false;}
 requestAnimationFrame(frame);}
mq.addEventListener&&mq.addEventListener("change",function(e){reduced=e.matches;dirty=true;});
window.__city={nodes:NODES.length,webgl:!!gl,select:function(id){var n=NODES.filter(function(x){return x.id===id;})[0];if(n)select(n);}};
resize();if(gl){buildStatic();requestAnimationFrame(frame);}
})();
