(function(){
"use strict";
var cv=document.getElementById("city"),stage=document.getElementById("stage"),labels=document.getElementById("labels");
var gl=null;try{gl=cv.getContext("webgl",{antialias:true,alpha:false});}catch(e){gl=null;}
var mq=window.matchMedia("(prefers-reduced-motion: reduce)");
var reduced=mq.matches,dirty=true;
var hiQ=!/Mobi|Android/i.test(navigator.userAgent);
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
function rnd(seed){var s=seed>>>0;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function hex(h){var n=parseInt(h.slice(1),16);return [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];}
function mix(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];}
function sc(a,s){return [a[0]*s,a[1]*s,a[2]*s];}
function compile(vs,fs){var p=gl.createProgram();[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].forEach(function(s){var sh=gl.createShader(s[0]);gl.shaderSource(sh,s[1]);gl.compileShader(sh);
 if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh);});
 gl.bindAttribLocation(p,0,"aP");gl.bindAttribLocation(p,1,"aN");gl.bindAttribLocation(p,2,"aC");gl.bindAttribLocation(p,3,"aM");
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p;}
var HASH="float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p*=2.03;a*=.5;}return s;}";
var NB=56;
var VS_S="attribute vec3 aP,aN,aC;attribute vec4 aM;uniform mat4 uVP;varying vec3 vP,vN,vC;varying vec4 vM;void main(){vP=aP;vN=aN;vC=aC;vM=aM;gl_Position=uVP*vec4(aP,1.);}";
var FS_S="precision highp float;"+HASH+"uniform vec3 uCam,uFog,uSun;uniform float uT,uSm;uniform vec4 uBA["+NB+"];uniform float uBH["+NB+"];varying vec3 vP,vN,vC;varying vec4 vM;"+
"float occl(vec3 P,vec3 N,vec3 Sd){vec3 o=P+N*.09;vec3 id=1./Sd;float s=1.;for(int i=0;i<"+NB+";i++){vec4 b=uBA[i];if(b.z<=0.)continue;vec3 mn=vec3(b.x-b.z,0.,b.y-b.w),mx=vec3(b.x+b.z,uBH[i],b.y+b.w);vec3 t1=(mn-o)*id,t2=(mx-o)*id;vec3 tn=min(t1,t2),tf=max(t1,t2);float t0=max(max(tn.x,tn.y),max(tn.z,0.));float t3=min(min(tf.x,tf.y),tf.z);if(t3>t0)s=.0;}return s;}"+
"float shadow(vec3 P,vec3 N,vec3 S){float s=occl(P,N,S);if(uSm>.5){vec3 t=normalize(cross(S,vec3(0.,1.,0.)));vec3 b=cross(S,t);s+=occl(P,N,normalize(S+t*.04+b*.025));s+=occl(P,N,normalize(S-t*.04-b*.025));s/=3.;}return s;}"+
"float cao(vec3 P){float a=1.;for(int i=0;i<"+NB+";i++){vec4 bb=uBA[i];if(bb.z<=0.)continue;if(P.y>uBH[i]+.3)continue;vec2 q=max(abs(P.xz-bb.xy)-bb.zw,vec2(0.));if(q.x<=0.&&q.y<=0.)continue;a=min(a,.45+.55*smoothstep(0.,3.,length(q)));}return a;}"+
"void main(){int mt=int(floor(vM.x+.5));vec3 N=normalize(vN);vec3 Vv=uCam-vP;float dist=length(Vv);vec3 V=Vv/dist;vec3 S=normalize(uSun);"+
"float hemi=.5+.5*N.y;vec3 amb=mix(vec3(.2,.2,.17),vec3(.34,.45,.66),hemi);vec3 sunc=vec3(1.,.92,.78)*1.25;vec3 col;float alpha=1.;"+
"float sh=1.;float aoc=1.;if(mt!=4&&mt!=2){sh=shadow(vP,N,S);if(N.y>.5)aoc=cao(vP);}float dif=max(dot(N,S),0.)*sh;vec3 lightc=sunc*dif+amb*aoc;"+
"if(mt==4){float fr=pow(1.-abs(dot(N,V)),2.);col=vC*(.9+.6*fr);alpha=(.08+.22*fr)*(1.-vM.w*.8);}"+
"else if(mt==2){col=vC*1.25;}"+
"else if(mt==3){float nn=vn(vP.xz*.7)*.5+vn(vP.xz*3.1)*.5;col=vC*(.8+.35*nn)*lightc;if(vM.y>.5){vec2 g=abs(fract(vP.xz*.5)-.5);float ln=smoothstep(.44,.5,max(g.x,g.y));col*=1.-.22*ln;col*=.92+.08*h21(floor(vP.xz*.5));}else{col*=.9+.2*vn(vP.xz*14.);}}"+
"else if(mt==5){float nn=vn(vP.xz*4.)*.5+.5;col=vC*(.8+.3*nn)*lightc;vec3 R=reflect(-V,N);col+=pow(max(dot(R,S),0.),24.)*vec3(.5,.45,.35)*sh*.25;}"+
"else if(mt==6){float w=sin(vP.x*1.9+uT*1.1)*sin(vP.z*2.1-uT*.8)+sin((vP.x+vP.z)*3.1+uT*1.7)*.5;vec3 R=reflect(-V,N);vec3 sky=mix(vec3(.55,.7,.9),vec3(.25,.45,.85),clamp(R.y,0.,1.));float fr=pow(1.-max(dot(N,V),0.),3.)*.8+.15;col=mix(vec3(.04,.42,.5)*(.7+.2*w),sky,fr)+pow(max(dot(R,S),0.),60.)*vec3(1.,.95,.8)*2.;}"+
"else if(mt==9){float n1=vn(vP.xz*3.2+vP.y*2.1),n2=vn(vP.xz*9.+vP.y*5.);vec3 g=mix(vec3(.07,.22,.07),vec3(.3,.5,.14),n1);g=mix(g,vec3(.12,.34,.12),n2*.5);float fl=step(.965,h21(floor(vP.xz*7.+vP.y*4.)));g=mix(g,mix(vec3(.9,.35,.5),vec3(.95,.82,.3),h21(floor(vP.xz*7.))),fl);float lf=.75+.25*vn(vP.xz*18.+vP.y*9.);col=g*lf*(sunc*dif*.75+amb*1.15*aoc)*(.7+.3*smoothstep(0.,1.,N.y+.6))+g*sunc*.12*sh*(1.-abs(dot(N,S)));}"+
"else if(mt==10){vec3 R=reflect(-V,N);vec3 sky=mix(vec3(.9,.8,.6),vec3(.5,.62,.85),clamp(R.y,0.,1.));col=vec3(.95,.72,.26)*(.45*lightc+.55*sky)+pow(max(dot(R,S),0.),30.)*vec3(1.,.9,.6)*1.5*sh;}"+
"else if(mt==11){float nn=vn(vP.xz*2.+vP.y*1.3)*.4+.8;col=vC*nn*lightc;}"+
"else if(mt==1||abs(N.y)>.6){bool wall=abs(N.y)<.6;float st=.92+.08*sin(vP.y*16.);float nn=.84+.3*vn(vP.xz*2.6+vP.y*1.9);float ao=.6+.4*smoothstep(0.,3.,vP.y);"+
"vec3 Nb=normalize(N+(vec3(vn(vP.xz*7.+vP.y*5.),vn(vP.zx*7.+vP.y*3.+4.),vn(vP.xz*6.+vP.y*4.+9.))-.5)*.5);float db=max(dot(Nb,S),0.)*sh;"+
"float jn=1.;if(wall){float row=vP.y*1.5;float cc=(abs(N.x)>abs(N.z)?vP.z:vP.x)+floor(row)*.5;float fx=fract(cc),fy=fract(row);float jx=min(fx,1.-fx),jy=min(fy,1.-fy);jn=mix(.62,1.,smoothstep(0.,.06,min(jx*.9,jy)));}"+
"col=vC*st*nn*jn*ao*(sunc*db+amb*aoc);}"+
"else{bool big=(mt==8);bool vio=(mt==7);float tu=abs(N.x)>abs(N.z)?vP.z:vP.x;vec2 cell=vec2(tu/(big?2.6:1.1),vP.y/(big?1.9:1.3));vec2 id=floor(cell),f=fract(cell);"+
"float win=step(.07,f.x)*step(f.x,.93)*step(.1,f.y)*step(f.y,.9);float r=h21(id+vM.y*7.13+(abs(N.x)>abs(N.z)?5.:0.));"+
"vec3 R=reflect(-V,N);vec3 sky=mix(vec3(.62,.76,.94),vec3(.2,.42,.85),clamp(R.y*1.6+.1,0.,1.));float fr=pow(1.-max(dot(N,V),0.),2.)*.7+.22;"+
"vec3 inner=vC*(1.8+.8*r)*(.5+.5*amb);if(vio)inner=mix(inner,vec3(.35,.2,.6),.45);vec3 pane=mix(inner,sky*(.75+.35*dif),fr);pane+=pow(max(dot(R,S),0.),70.)*vec3(1.,.97,.85)*3.*sh;"+
"float e2=min(min(f.x-.07,.93-f.x),min(f.y-.1,.9-f.y));pane*=mix(.5,1.,smoothstep(0.,.07,e2));if(abs(f.x-.5)<.02)pane=mix(pane,vec3(.45,.42,.38),.8);"+
"float warm=step(r,vM.z)*.22;pane+=vec3(1.,.8,.5)*warm;vec3 frame=vec3(.62,.58,.5)*lightc*.85*(.85+.15*smoothstep(.0,.2,f.y));col=mix(frame,pane,win);col*=.8+.2*aoc;}"+
"if(mt!=4){col=mix(col,uFog*.95,vM.w*.72);}"+
"float fg=1.-exp(-dist*.0042);col=mix(col,uFog,fg);col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);col=pow(clamp(col,0.,1.),vec3(.62));gl_FragColor=vec4(col,alpha);}";
var VS_L="attribute vec3 aP,aC;uniform mat4 uVP;varying vec3 vC;void main(){vC=aC;gl_Position=uVP*vec4(aP,1.);}";
var FS_L="precision highp float;varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}";
var VS_K="attribute vec2 aP;varying vec2 vU;void main(){vU=aP;gl_Position=vec4(aP,.999,1.);}";
var FS_K="precision highp float;"+HASH+"uniform mat4 uIV;uniform vec3 uSun;uniform float uT;varying vec2 vU;"+
"void main(){vec4 a=uIV*vec4(vU,1.,1.);vec4 b=uIV*vec4(vU,-1.,1.);vec3 dir=normalize(a.xyz/a.w-b.xyz/b.w);vec3 S=normalize(uSun);"+
"float h=dir.y;vec3 hor=vec3(.78,.87,.96),zen=vec3(.2,.45,.88);vec3 c=mix(hor,zen,clamp(pow(max(h,0.),.5),0.,1.));if(h<0.)c=hor*.95;"+
"float sd=dot(dir,S);c+=vec3(1.,.93,.75)*(smoothstep(.9994,.9998,sd)*6.+exp((sd-1.)*60.)*.55+exp((sd-1.)*8.)*.12);"+
"if(h>.01){vec2 p=dir.xz/(h+.22)*1.3+vec2(uT*.012,uT*.004);float n=fbm(p);float cl=smoothstep(.5,.78,n)*smoothstep(.0,.2,h);vec3 cc=mix(vec3(.82,.86,.93),vec3(1.),smoothstep(.55,.85,n));c=mix(c,cc,cl*.9);}"+
"gl_FragColor=vec4(c,1.);}";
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
function pyramid(a,cx,cz,w,d,y,h,c,m){var x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2,ap=[cx,y+h,cz],k=h/(w/2),kd=h/(d/2);
 function tri(p,q,n){var l=Math.hypot(n[0],n[1],n[2]);n=[n[0]/l,n[1]/l,n[2]/l];Vt(a,p,n,c,m);Vt(a,q,n,c,m);Vt(a,ap,n,c,m);}
 tri([x0,y,z1],[x1,y,z1],[0,kd*.5,1]);tri([x1,y,z1],[x1,y,z0],[1,k*.5,0]);tri([x1,y,z0],[x0,y,z0],[0,kd*.5,-1]);tri([x0,y,z0],[x0,y,z1],[-1,k*.5,0]);}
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
var LAY={warlab:{c:[0,-34],cols:4,sp:10.5},commercial:{c:[40,-2],cols:3,sp:13.5},research:{c:[27,34],cols:3,sp:11},infra:{c:[-17,33],cols:2,sp:11},web:{c:[-38,-3],cols:3,sp:10}};
var byD={};NODES.forEach(function(n){(byD[n.d]=byD[n.d]||[]).push(n);});
Object.keys(byD).forEach(function(k){var L=LAY[k],arr=byD[k],cols=L.cols,rows=Math.ceil(arr.length/cols);
 arr.forEach(function(n,i){var c=i%cols,r=Math.floor(i/cols);n.x=L.c[0]+(c-(cols-1)/2)*L.sp;n.z=L.c[1]+(r-(rows-1)/2)*L.sp;n.seed=hash(n.id)%997;
  var t=n.type;n.H=12+n.seed%7;
  if(t==="repo"){n.w=7.5;n.d3=7.5;n.top=n.H+8;}else if(t==="module"){n.w=4.4;n.d3=4.4;n.H=17+n.seed%6;n.top=n.H+8;}else if(t==="product"){n.w=8.8;n.d3=6.4;n.top=11;}else if(t==="site"){n.w=4;n.d3=4;n.H=25;n.top=34;}else{n.w=7;n.d3=7;n.top=13;}});
 L.half=[Math.max(cols*L.sp/2+2,9),Math.max(rows*L.sp/2+2,9)];});
var SPIRE={id:"spire",name:"CodexImmortal ziggurat",x:0,z:0,w:11,d3:11,h:50,top:50,type:"spire",d:"center",ev:"packaged",seed:99,
 what:"The central ziggurat stands for the shared principle: agents propose, humans approve, everything is auditable.",
 why:"Every building in the city is meant to follow that principle.",
 not:"It is a symbol, not a product. Principles are stated here, and only the demo shows any of them running."};
var GLASS=[.2,.3,.38],SAND=[.8,.7,.54],SAND2=[.74,.62,.46],FOL=[.14,.34,.12],GOLD=[.95,.72,.26],CONC=[.5,.5,.52],GRASS=[.2,.37,.15],PAVE=[.64,.6,.54],ROAD=[.16,.16,.18];
var nTri=0,nGhost=0,nLine=0,bufTri,bufGhost,bufLine,bufDyn,bufDynL,bufSky;
var filter="all",selected=null,hover=null,t=0,last=0,auto=true;
var SHA=new Float32Array(NB*4),SHH=new Float32Array(NB);
if(gl){bufTri=gl.createBuffer();bufGhost=gl.createBuffer();bufLine=gl.createBuffer();bufDyn=gl.createBuffer();bufDynL=gl.createBuffer();bufSky=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,bufSky);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);}
var SHN=0;
function shadowBox(x,z,hw,hd,h){if(SHN>=NB)return;SHA[SHN*4]=x;SHA[SHN*4+1]=z;SHA[SHN*4+2]=hw;SHA[SHN*4+3]=hd;SHH[SHN]=h;SHN++;}
function tree(T,x,y,z,s,fade,sd){var r=rnd(sd||7);box(T,x,y,z,.22*s,1.5*s,.22*s,[.3,.2,.12],[1,0,0,fade]);
 box(T,x,y+1.2*s,z,1.7*s,1.5*s,1.7*s,FOL,[9,r(),0,fade]);box(T,x+.1*s,y+2.3*s,z-.1*s,1.1*s,1.1*s,1.1*s,FOL,[9,r(),0,fade]);}
function palm(T,x,y,z,h,fade,sd){var r=rnd(sd||3),k;box(T,x,y,z,.28,h*.5,.28,[.45,.34,.2],[1,0,0,fade]);box(T,x+.05,y+h*.5,z,.24,h*.5,.24,[.42,.32,.2],[1,0,0,fade]);
 for(k=0;k<7;k++){boxT(T,0,0,1.3,.5,.06,2.6,[.12,.34,.1],[9,r(),0,fade],k*.9,.55,x,y+h,z);}}
function column(T,x,y,z,h,r,fade,sd){prism(T,x,z,r,y,.2,8,SAND2,[1,sd,0,fade]);prism(T,x,z,r*.8,y+.2,h-.6,8,SAND,[1,sd,0,fade]);box(T,x,y+h-.4,z,r*2.7,.4,r*2.7,SAND,[1,sd,0,fade]);}
function drape(T,cx,cz,w,d,ytop,fade,sd){var r=rnd(sd),sides=[[0,1,w],[0,-1,w],[1,0,d],[-1,0,d]],i,k;
 sides.forEach(function(s){var len=s[2],n=Math.max(3,Math.round(len/1.0)),seg=len/n;for(k=0;k<n;k++){var hh=.9+r()*2.0,off=-len/2+seg*(k+.5);
  var px=s[0]===0?cx+off:cx+s[0]*(w/2+.3),pz=s[0]===0?cz+s[1]*(d/2+.3):cz+off;
  box(T,px,ytop-hh,pz,s[0]===0?seg*.9:.34,hh,s[0]===0?.34:seg*.9,FOL,[9,r(),0,fade]);}});}
function fins(T,cx,cz,w,d,y,h,fade,sd){var k,n=Math.max(2,Math.round(w/2)),m=Math.max(2,Math.round(d/2)),M=[1,sd,0,fade];
 for(k=0;k<=n;k++){var o=-w/2+w*k/n;box(T,cx+o,y,cz+d/2+.07,.3,h,.16,SAND2,M);box(T,cx+o,y,cz-d/2-.07,.3,h,.16,SAND2,M);}
 for(k=0;k<=m;k++){var q=-d/2+d*k/m;box(T,cx+w/2+.07,y,cz+q,.16,h,.3,SAND2,M);box(T,cx-w/2-.07,y,cz+q,.16,h,.3,SAND2,M);}}
function dentils(T,cx,cz,w,d,y,fade,sd){var k,n=Math.max(3,Math.round(w/.9)),m=Math.max(3,Math.round(d/.9)),M=[1,sd,0,fade],hw=w/2+.2,hd=d/2+.2;
 for(k=0;k<n;k++){var o=-w/2+.45+(w-.9)*k/(n-1);box(T,cx+o,y,cz+hd,.3,.22,.3,SAND,M);box(T,cx+o,y,cz-hd,.3,.22,.3,SAND,M);}
 for(k=0;k<m;k++){var q=-d/2+.45+(d-.9)*k/(m-1);box(T,cx+hw,y,cz+q,.3,.22,.3,SAND,M);box(T,cx-hw,y,cz+q,.3,.22,.3,SAND,M);}}
function zig(n,tiers,o){
 var T=o.T,G=o.G,L=o.L,fade=o.fade,ev=n.ev,ghost=o.ghost,unv=o.unv,sim=ev==="simulation",y=o.y0||0,i,seed=n.seed;
 var col=unv?CONC:mix(GLASS,DC[n.d].rgb,.18),litp=unv?0:(n.type==="product"?.85:.55),r=rnd(seed+1);
 for(i=0;i<tiers.length;i++){var t=tiers[i],x=n.x+(t.ox||0),z=n.z+(t.oz||0);
  if(ghost){var gc=mix([1,.8,.35],DC[n.d].rgb,.2);box(G,x,y,z,t.w,t.h,t.d,gc,[4,0,0,fade]);lineBox(L,x,y,z,t.w,t.h,t.d,sc(gc,o.dim?.35:1));y+=t.h;continue;}
  var bm=unv?[11,seed,0,fade]:(t.k==="s"?[1,seed,0,fade]:[t.k==="G"?(sim?7:8):(sim?7:0),seed,litp,fade]);
  box(T,x,y,z,t.w,t.h,t.d,unv?CONC:(t.k==="s"?(i%2?SAND2:SAND):col),bm);
  if(!unv&&t.k!=="s"&&t.w>=2.4)fins(T,x,z,t.w,t.d,y,t.h,fade,seed+i);
  if(i===0)shadowBox(x,z,t.w/2,t.d/2,t.h+.5);
  if(i===1)shadowBox(x,z,t.w/2,t.d/2,o.total);
  y+=t.h;
  if(!unv)dentils(T,x,z,t.w,t.d,y-.22,fade,seed+i);
  box(T,x,y,z,t.w+.5,.28,t.d+.5,unv?CONC:SAND,unv?[11,seed,0,fade]:[1,seed,0,fade]);y+=.28;
  if(!unv){box(T,x,y,z,t.w+.3,.16,t.d+.3,FOL,[9,r(),0,fade]);y+=.16;drape(T,x,z,t.w,t.d,y-.28,fade,seed+i*13);
   if(t.trees){var q;for(q=0;q<t.trees;q++){tree(T,x+(q%2?1:-1)*(t.w/2-.2),y,z+(q<2?1:-1)*(t.d/2-.2),.7,fade,seed+q+i);}}}
 }
 return y;}
function buildNode(n,T,G,L){
 var dim=(filter!=="all"&&filter!==n.d),fade=dim?1:0,ev=n.ev,ghost=(ev==="specified"),unv=(ev==="unverified"),H=n.H,o={T:T,G:G,L:L,fade:fade,ghost:ghost,unv:unv,dim:dim};
 var acc=DC[n.d].rgb,t=n.type,y,x=n.x,z=n.z;
 if(t==="repo"){o.total=n.H+8;
  y=zig(n,[{w:7.5,d:7.5,h:3.2,k:"s",trees:2},{w:6,d:6,h:H*.34,k:"g",trees:2},{w:4.6,d:4.6,h:H*.34,k:"g",trees:2},{w:3.2,d:3.2,h:H*.32,k:"g"}],o);
  if(!ghost){if(unv)box(T,x,y,z,2.4,1.4,2.4,CONC,[11,n.seed,0,fade]);else pyramid(T,x,z,3,3,y,2.6,GOLD,[10,0,0,fade]);
   var fz=z+3.75+.5;if(!unv){box(T,x-2,0,fz,1.3,5,1.1,SAND,[1,n.seed,0,fade]);box(T,x+2,0,fz,1.3,5,1.1,SAND,[1,n.seed,0,fade]);box(T,x-2,5,fz,1.6,.3,1.4,GOLD,[10,0,0,fade]);box(T,x+2,5,fz,1.6,.3,1.4,GOLD,[10,0,0,fade]);}}}
 else if(t==="module"){o.total=n.H+8;
  y=zig(n,[{w:4.4,d:4.4,h:2,k:"s"},{w:3.2,d:3.2,h:H*.45,k:"g",trees:1},{w:2.6,d:2.6,h:H*.3,k:"g"},{w:2,d:2,h:H*.25,k:"g"}],o);
  if(!ghost){if(unv)box(T,x,y,z,1.4,1.4,1.4,CONC,[11,n.seed,0,fade]);else{pyramid(T,x,z,2.1,2.1,y,3.4,GOLD,[10,0,0,fade]);column(T,x-2.1,0,z+2.7,4.6,.28,fade,n.seed);column(T,x+2.1,0,z+2.7,4.6,.28,fade,n.seed);}}}
 else if(t==="site"){o.total=n.top;var tt=[{w:4,d:4,h:1.2,k:"s"}],q;for(q=0;q<5;q++)tt.push({w:2.8-q*.2,d:2.8-q*.2,h:H/5,k:"g"});o.total=n.top;
  y=zig(n,tt,o);if(!ghost){if(unv)box(T,x,y,z,1.2,1.2,1.2,CONC,[11,n.seed,0,fade]);else pyramid(T,x,z,2,2,y,3.6,GOLD,[10,0,0,fade]);}}
 else if(t==="product"){o.total=11;
  y=zig(n,[{w:8.8,d:6.4,h:3.2,k:"G",trees:2},{w:6.4,d:4.6,h:3,k:"G",ox:.8,trees:1},{w:4,d:3.2,h:2.6,k:"s",ox:1.3}],o);
  if(!ghost){var fz2=z+3.2+.9,k;if(!unv)for(k=0;k<6;k++)column(T,x-4+k*1.6,0,fz2,3.4,.22,fade,n.seed+k);
   if(!unv){palm(T,x-5.3,0,z+4.2,4.4,fade,n.seed);palm(T,x+5.3,0,z+4.6,5,fade,n.seed+1);palm(T,x-5.6,0,z-3,4.6,fade,n.seed+2);palm(T,x+5.6,0,z-3.4,4.2,fade,n.seed+3);
    box(T,x,0,z+3.2+3.3,7.4,.14,3.4,SAND2,[1,n.seed,0,fade]);quad(T,[x-3,.18,z+6.8],[x+3,.18,z+6.8],[x+3,.18,z+5.4],[x-3,.18,z+5.4],[0,1,0],[1,1,1],[6,0,0,0]);
    box(T,x+1.3,y,z,1,.8,1,GOLD,[10,0,0,fade]);}}}
 else{
  var rs=[3.4,2.7,2,1.3],hs=3,yy=0.0,j;prism(T,x,z,3.9,0,.5,8,SAND2,[1,n.seed,0,fade]);yy=.5;
  for(j=0;j<3;j++){prism(T,x,z,rs[j],yy,hs,8,mix(GLASS,DC[n.d].rgb,.18),[0,n.seed,.6,fade]);yy+=hs;prism(T,x,z,rs[j]+.35,yy,.28,8,SAND,[1,n.seed,0,fade]);yy+=.28;
   prism(T,x,z,rs[j]+.2,yy,.18,8,FOL,[9,j,0,fade]);yy+=.18;
   var q2;for(q2=0;q2<6;q2++){var an=q2*1.0472+j*.5;tree(T,x+Math.cos(an)*(rs[j]-.1),yy,z+Math.sin(an)*(rs[j]-.1),.6,fade,n.seed+q2+j);}}
  shadowBox(x,z,3.4,3.4,2.5);shadowBox(x,z,2.4,2.4,10);
  box(T,x,yy,z,1.2,.5,1.2,SAND,[1,0,0,fade]);}
 if(ev==="tested"){var by=n.top+.5;box(T,x,by,z,1,1,1,[.2,1,.55],[2,0,0,0]);box(T,x,by+1,z,.14,5,.14,[.2,1,.55],[2,0,0,0]);}
 if(!ghost&&!unv){var top2=n.top-1.2;box(T,x,top2,z,.1,.1,.1,acc,[2,0,0,0]);}
}
function buildStatic(){
 var T=[],G=[],L=[],i;SHN=0;SHA.fill(0);SHH.fill(0);
 box(T,0,-.5,0,300,.5,300,GRASS,[3,0,0,0]);
 quad(T,[-11,.02,11],[11,.02,11],[11,.02,-11],[-11,.02,-11],[0,1,0],PAVE,[3,1,0,0]);
 var RN=64;for(i=0;i<RN;i++){var a0=i/RN*6.2832,a1=(i+1)/RN*6.2832,r0=12,r1=16;
  quad(T,[Math.cos(a0)*r0,.04,Math.sin(a0)*r0],[Math.cos(a1)*r0,.04,Math.sin(a1)*r0],[Math.cos(a1)*r1,.04,Math.sin(a1)*r1],[Math.cos(a0)*r1,.04,Math.sin(a0)*r1],[0,1,0],ROAD,[5,0,0,0]);
  if(i%2===0)lineSeg(L,[Math.cos(a0)*14,.09,Math.sin(a0)*14],[Math.cos(a1)*14,.09,Math.sin(a1)*14],[.95,.92,.7]);}
 DISTRICTS.forEach(function(d){var Ld=LAY[d.id],c=Ld.c,len=Math.hypot(c[0],c[1]),ux=c[0]/len,uz=c[1]/len,px=-uz*2,pz=ux*2,mh=Math.min(Ld.half[0],Ld.half[1]);
  var s0=[ux*16,uz*16],s1=[c[0]-ux*mh*.9,c[1]-uz*mh*.9];
  quad(T,[s0[0]-px,.04,s0[1]-pz],[s0[0]+px,.04,s0[1]+pz],[s1[0]+px,.04,s1[1]+pz],[s1[0]-px,.04,s1[1]-pz],[0,1,0],ROAD,[5,0,0,0]);
  lineSeg(L,[s0[0],.09,s0[1]],[s1[0],.09,s1[1]],[.95,.92,.7]);
  var dim=(filter!=="all"&&filter!==d.id),hx=Ld.half[0],hz=Ld.half[1];
  quad(T,[c[0]-hx,.03,c[1]+hz],[c[0]+hx,.03,c[1]+hz],[c[0]+hx,.03,c[1]-hz],[c[0]-hx,.03,c[1]-hz],[0,1,0],mix(PAVE,d.rgb,.2),[3,1,0,dim?1:0]);
  lineBox(L,c[0],.1,c[1],hx*2,.01,hz*2,sc(d.rgb,dim?.5:1));
  for(i=0;i<4;i++){var lx=c[0]+((i&1)?hx-1:-(hx-1)),lz=c[1]+((i&2)?hz-1:-(hz-1));
   box(T,lx,0,lz,.2,4,.2,[.25,.25,.3],[1,0,0,dim?1:0]);box(T,lx,4,lz,.8,.2,.5,[1,.95,.8],[2,0,0,0]);}});
 for(i=0;i<24;i++){var an=i/24*6.2832,lx=Math.cos(an)*16.8,lz=Math.sin(an)*16.8;box(T,lx,0,lz,.18,3.6,.18,[.25,.25,.3],[1,0,0,0]);box(T,lx,3.6,lz,.7,.18,.7,[1,.95,.8],[2,0,0,0]);}
 var rt=rnd(11),placed=0,guard=0;while(placed<70&&guard<600){guard++;var ang=rt()*6.2832,rad=20+rt()*55,tx=Math.cos(ang)*rad,tz=Math.sin(ang)*rad,ok=true;
  DISTRICTS.forEach(function(d){var Ld=LAY[d.id];if(Math.abs(tx-Ld.c[0])<Ld.half[0]+3&&Math.abs(tz-Ld.c[1])<Ld.half[1]+3)ok=false;});
  if(ok&&Math.abs(Math.hypot(tx,tz)-14)>4){tree(T,tx,0,tz,.9+rt()*.6,0,placed+5);placed++;}}
 var tiersS=[[11,2.4],[9,2.4],[7,2.4],[5.2,2.4]],y=0,w,h;
 tiersS.forEach(function(s,k){w=s[0];h=s[1];box(T,0,y,0,w,h,w,k%2?SAND2:SAND,[1,k,0,0]);dentils(T,0,0,w,w,y+h-.22,0,k);y+=h;box(T,0,y,0,w+.5,.28,w+.5,SAND,[1,k,0,0]);y+=.28;box(T,0,y,0,w+.3,.16,w+.3,FOL,[9,k,0,0]);y+=.16;drape(T,0,0,w,w,y-.28,0,k*7+3);
  if(k<3){tree(T,w/2-.3,y,w/2-.3,.8,0,k);tree(T,-w/2+.3,y,w/2-.3,.8,0,k+9);}});
 shadowBox(0,0,5.5,5.5,2.9);shadowBox(0,0,2.6,2.6,11.5);
 box(T,0,y,0,3.2,28,3.2,mix(GLASS,[.3,.5,.7],.3),[0,5,.7,0]);fins(T,0,0,3.2,3.2,y,28,0,5);shadowBox(0,0,1.6,1.6,y+28);
 pyramid(T,0,0,3.6,3.6,y+28,5,GOLD,[10,0,0,0]);box(T,0,y+33,0,.18,3.2,.18,GOLD,[10,0,0,0]);box(T,0,y+36.2,0,.7,.7,.7,[1,.95,.7],[2,0,0,0]);
 [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(s,k){var ox=s[0]*7.3,oz=s[1]*7.3;box(T,ox,0,oz,1.6,.6,1.6,SAND2,[1,k,0,0]);box(T,ox,.6,oz,.9,9,.9,SAND,[1,k,0,0]);pyramid(T,ox,oz,.9,.9,9.6,1.2,GOLD,[10,0,0,0]);});
 box(T,0,.1,0,.2,.2,.2,[1,1,1],[2,0,0,0]);
 quad(T,[-8,.08,8],[8,.08,8],[8,.08,6.6],[-8,.08,6.6],[0,1,0],[1,1,1],[6,0,0,0]);
 NODES.forEach(function(n){buildNode(n,T,G,L);});
 var sT=new Float32Array(T),sG=new Float32Array(G),sL=new Float32Array(L);nTri=sT.length/STRIDE;nGhost=sG.length/STRIDE;nLine=sL.length/6;
 gl.bindBuffer(gl.ARRAY_BUFFER,bufTri);gl.bufferData(gl.ARRAY_BUFFER,sT,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,bufGhost);gl.bufferData(gl.ARRAY_BUFFER,sG,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,bufLine);gl.bufferData(gl.ARRAY_BUFFER,sL,gl.STATIC_DRAW);}
var CH=ROLES.map(function(r,i){var a=i*1.26+.4;return {role:r,x:Math.cos(a)*10.5,z:Math.sin(a)*10.5,tx:null,tz:null,yaw:0,phase:i*1.7,wait:i*1.2,kind:"char",rgb:hex(r.color),hair:hex(r.hair),moving:false,w:1,d3:1,top:3};});
var guide=CH[4];
var CARS=[];for(var ci=0;ci<14;ci++)CARS.push({a:ci/14*6.2832,sp:(ci%2?1:-1)*(.16+.02*(ci%4)),r:ci%2?13:15,c:[[.7,.1,.1],[.15,.25,.55],[.9,.9,.92],[.2,.2,.22],[.75,.55,.15]][ci%5]});
var D=[],DL=[];
function figure(c,tm){var r=c.rgb,sw=c.moving&&!reduced?Math.sin(tm*8+c.phase)*.7:0,bob=c.moving&&!reduced?Math.abs(Math.sin(tm*8+c.phase))*.08:0;
 var px=c.x,pz=c.z,yw=c.yaw,skin=[.86,.68,.55],dark=[.12,.14,.2],ME=[2,0,0,0],M1=[1,0,0,0],cs=Math.cos(yw),sn=Math.sin(yw);
 boxT(D,0,-.7,0,.34,1.4,.34,dark,M1,yw,sw,px-.18*cs,1.5+bob,pz+.18*sn);
 boxT(D,0,-.7,0,.34,1.4,.34,dark,M1,yw,-sw,px+.18*cs,1.5+bob,pz-.18*sn);
 boxT(D,0,0,0,.9,1.35,.5,mix(r,[0,0,0],.12),M1,yw,0,px,2.18+bob,pz);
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
  boxT(D,0,0,0,1.1,.5,.9,[.12,.16,.22],[0,0,0,0],yw,0,x-.1*fx,1.05,z-.1*fz);
  boxT(D,0,0,0,.12,.16,.7,[1,.95,.8],[2,0,0,0],yw,0,x+1.12*fx,.6,z+1.12*fz);
  boxT(D,0,0,0,.12,.16,.7,[1,.15,.1],[2,0,0,0],yw,0,x-1.12*fx,.6,z-1.12*fz);});
 var tg=hover||selected;if(tg){if(tg.kind==="char")lineBox(DL,tg.x,0,tg.z,1.8,3.8,1.8,[1,.85,.2]);else lineBox(DL,tg.x,0,tg.z,tg.w*1.15,tg.top+1,tg.d3*1.15,[1,.85,.2]);}}
var cam={tx:0,ty:8,tz:0,yaw:.65,pitch:.4,dist:96,gtx:0,gty:8,gtz:0,gdist:96,fov:.82};
function camEye(){var cp=Math.cos(cam.pitch);return [cam.tx+cam.dist*cp*Math.sin(cam.yaw),cam.ty+cam.dist*Math.sin(cam.pitch),cam.tz+cam.dist*cp*Math.cos(cam.yaw)];}
var VP=new Float32Array(16),IVP=new Float32Array(16),cw=1,ch=1,SUN=[.55,.72,.42];
function resize(){var dpr=Math.min(window.devicePixelRatio||1,2),w=Math.max(320,stage.clientWidth),h=Math.round(w*9/16);cv.style.height=h+"px";cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);cw=w;ch=h;dirty=true;}
window.addEventListener("resize",resize);
function setAttribs(spec,stride){for(var i=0;i<4;i++){var s=spec[i];if(s){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,s[0],gl.FLOAT,false,stride*4,s[1]*4);}else gl.disableVertexAttribArray(i);}}
function drawTri(buf,count){if(!count)return;gl.bindBuffer(gl.ARRAY_BUFFER,buf);setAttribs([[3,0],[3,3],[3,6],[4,9]],STRIDE);gl.drawArrays(gl.TRIANGLES,0,count);}
function drawLines(buf,count){if(!count)return;gl.bindBuffer(gl.ARRAY_BUFFER,buf);setAttribs([[3,0],null,[3,3],null],6);gl.drawArrays(gl.LINES,0,count);}
function U(p,n){return gl.getUniformLocation(p,n);}
function render(){
 if(!gl)return;
 gl.viewport(0,0,cv.width,cv.height);gl.clearColor(.7,.8,.92,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 var eye=camEye(),P=persp(cam.fov,cw/ch,.5,700),Vw=lookAt(eye,[cam.tx,cam.ty,cam.tz],[0,1,0]);VP=m4mul(P,Vw);IVP=inv4(VP);
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
 gl.useProgram(pK);gl.uniformMatrix4fv(U(pK,"uIV"),false,IVP);gl.uniform3fv(U(pK,"uSun"),SUN);gl.uniform1f(U(pK,"uT"),t);
 gl.bindBuffer(gl.ARRAY_BUFFER,bufSky);setAttribs([[2,0],null,null,null],2);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
 gl.useProgram(pS);gl.uniformMatrix4fv(U(pS,"uVP"),false,VP);gl.uniform3fv(U(pS,"uCam"),eye);gl.uniform3fv(U(pS,"uFog"),[.72,.82,.93]);gl.uniform3fv(U(pS,"uSun"),SUN);gl.uniform1f(U(pS,"uT"),t);gl.uniform1f(U(pS,"uSm"),hiQ?1:0);
 gl.uniform4fv(U(pS,"uBA[0]"),SHA);gl.uniform1fv(U(pS,"uBH[0]"),SHH);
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
function updateLabels(){LB.forEach(function(L){var o=L.o,y=o.dist?.5:(o.kind==="char"?4.3:o.top+2),p=xf(VP,o.x,y,o.z,1);
 if(p[3]<=0){L.e.style.display="none";return;}L.e.style.display="block";var sx=(p[0]/p[3]*.5+.5)*cw,sy=(1-(p[1]/p[3]*.5+.5))*ch;
 L.e.style.transform="translate("+sx.toFixed(1)+"px,"+sy.toFixed(1)+"px) translate(-50%,-100%)";
 var dim=false;if(o.dist)dim=(filter!=="all"&&filter!==o.d);else if(o!==SPIRE&&o.kind!=="char")dim=(filter!=="all"&&filter!==o.d);L.e.style.opacity=dim?.3:1;});}
function ray(mx,my){var nx=mx/cw*2-1,ny=1-my/ch*2,a=xf(IVP,nx,ny,-1,1),b=xf(IVP,nx,ny,1,1);a=[a[0]/a[3],a[1]/a[3],a[2]/a[3]];b=[b[0]/b[3],b[1]/b[3],b[2]/b[3]];var d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(d[0],d[1],d[2]);return {o:a,d:[d[0]/l,d[1]/l,d[2]/l]};}
function hitBox(r,n,hh,sx){var mn=[n.x-n.w*sx/2,0,n.z-n.d3*sx/2],mx=[n.x+n.w*sx/2,hh,n.z+n.d3*sx/2],t0=0,t1=1e9;
 for(var i=0;i<3;i++){var o=r.o[i],d=r.d[i];if(Math.abs(d)<1e-9){if(o<mn[i]||o>mx[i])return -1;}else{var a=(mn[i]-o)/d,b=(mx[i]-o)/d;if(a>b){var q=a;a=b;b=q;}t0=Math.max(t0,a);t1=Math.min(t1,b);if(t0>t1)return -1;}}return t0;}
function pick(mx,my){var r=ray(mx,my),best=null,bt=1e9;
 CH.forEach(function(c){var ox=c.x-r.o[0],oy=2.2-r.o[1],oz=c.z-r.o[2],tt=ox*r.d[0]+oy*r.d[1]+oz*r.d[2];if(tt<0)return;var px=r.o[0]+r.d[0]*tt-c.x,py=r.o[1]+r.d[1]*tt-2.2,pz=r.o[2]+r.d[2]*tt-c.z;if(Math.hypot(px,py*.6,pz)<1.7&&tt<bt){bt=tt;best=c;}});
 NODES.concat([SPIRE]).forEach(function(n){if(n!==SPIRE&&filter!=="all"&&filter!==n.d)return;var th=hitBox(r,n,n.top+1,1);if(th>=0&&th<bt){bt=th;best=n;}});
 return best;}
function showNode(n){var evl=EVIDENCE[n.ev]+(n.env?" Environment: "+n.env+".":"");
 panel.innerHTML="<h2>"+esc(n.name)+"</h2><p class=meta>"+(n.d==="center"?"Center":esc(DC[n.d].name))+" district \u00b7 "+esc(n.type)+" \u00b7 "+esc(n.vis||"")+" \u00b7 evidence: <b>"+esc(n.ev)+"</b></p>"+
 "<h3>What it is</h3><p>"+esc(n.what)+"</p><h3>Why a reviewer might care</h3><p>"+esc(n.why)+"</p><h3>What is not yet true</h3><p>"+esc(n.not)+"</p><p class=meta>"+esc(evl)+"</p>";}
function showChar(c){var r=c.role;panel.innerHTML="<h2>"+esc(r.name)+"</h2><p class=meta>Illustration of a planned role. This figure is not a running agent.</p><h3>Role</h3><p>"+esc(r.what)+"</p><h3>What exists today</h3><p>"+esc(r.real)+"</p><h3>What is not yet true</h3><p>No autonomous deployment, customer use or outside review is claimed.</p>";}
function setLive(s){document.getElementById("live").textContent=s;}
function flyTo(n){cam.gtx=n.x;cam.gty=Math.min(n.top*.45,14);cam.gtz=n.z;cam.gdist=n===SPIRE?64:(n.top>25?48:36);auto=false;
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
cv.addEventListener("wheel",function(e){e.preventDefault();cam.dist=Math.max(14,Math.min(160,cam.dist*(1+Math.sign(e.deltaY)*.08)));cam.gdist=cam.dist;auto=false;dirty=true;},{passive:false});
document.getElementById("home").addEventListener("click",function(){cam.gtx=0;cam.gty=8;cam.gtz=0;cam.gdist=96;if(reduced){cam.tx=0;cam.ty=8;cam.tz=0;cam.dist=96;}selected=null;dirty=true;});
var qb=document.getElementById("quality");
function setQ(){if(qb){qb.textContent="Quality: "+(hiQ?"High":"Low");qb.setAttribute("aria-pressed",hiQ);}dirty=true;}
if(qb){qb.addEventListener("click",function(){hiQ=!hiQ;setQ();});}
setQ();
var list=document.getElementById("list"),fbar=document.getElementById("filters");
function buildList(){list.innerHTML="";
 DISTRICTS.forEach(function(d){if(filter!=="all"&&filter!==d.id)return;var h=document.createElement("h3");h.textContent=d.name;list.appendChild(h);var ul=document.createElement("ul");
  NODES.filter(function(n){return n.d===d.id;}).forEach(function(n){var li=document.createElement("li"),b=document.createElement("button");b.type="button";b.textContent=n.name+" ("+n.ev+")";b.addEventListener("click",function(){select(n);});li.appendChild(b);ul.appendChild(li);});list.appendChild(ul);});
 var b2=document.createElement("button");b2.type="button";b2.textContent="CodexImmortal ziggurat (center)";b2.addEventListener("click",function(){select(SPIRE);});list.appendChild(b2);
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
 if(!reduced){t+=dt;update(dt);if(auto)cam.yaw+=dt*.04;}
 if(move&&!reduced){var k=1-Math.pow(.0015,dt);cam.tx+=(cam.gtx-cam.tx)*k;cam.ty+=(cam.gty-cam.ty)*k;cam.tz+=(cam.gtz-cam.tz)*k;cam.dist+=(cam.gdist-cam.dist)*k;}
 if(!reduced||dirty||move){render();dirty=false;}
 requestAnimationFrame(frame);}
mq.addEventListener&&mq.addEventListener("change",function(e){reduced=e.matches;dirty=true;});
window.__city={redraw:function(){dirty=true;},step:function(dt){update(dt);},nodes:NODES.length,webgl:!!gl,shadowBoxes:function(){return SHN;},tris:function(){return nTri/3;},select:function(id){var n=NODES.filter(function(x){return x.id===id;})[0];if(n)select(n);},setQ:function(v){hiQ=!!v;setQ();}};
resize();if(gl){buildStatic();requestAnimationFrame(frame);}
})();
