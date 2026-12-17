/* world/shaders.js: the shader sources of city.js (surface, line and sky) and the compile helper, moved out with the same text.
   Material ids used by the surface shader (read from its branches, not from documentation): 0 window glass, 1 stone, 2 emissive, 3 ground, 4 ghost (translucent), 5 road,
   6 water, 7 simulated window (violet tint), 8 large window, 9 foliage, 10 gold, 11 concrete. A vertex carries m = [material, seed, lit amount, fade].
   Attribute names: aP position, aN normal, aC color, aM material (the line shader has aP and aC only, the sky shader a 2D aP).
   NB is the number of occluder boxes the shadow code can test (56). Loads as window.WorldShaders and with require() in Node. city.js does not use this file yet. */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.WorldShaders=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var MAT={glass:0,stone:1,emissive:2,ground:3,ghost:4,road:5,water:6,simWindow:7,bigWindow:8,foliage:9,gold:10,concrete:11};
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
var FS_K="precision highp float;"+HASH+"uniform mat4 uIV;uniform vec3 uSun,uFog;uniform float uT;/*LOTS-DAYNIGHT-SKY*/varying vec2 vU;"+
"void main(){vec4 a=uIV*vec4(vU,1.,1.);vec4 b=uIV*vec4(vU,-1.,1.);vec3 dir=normalize(a.xyz/a.w-b.xyz/b.w);vec3 S=normalize(uSun);"+
"float h=dir.y;float dl=smoothstep(-.12,.18,S.y);vec3 hor=mix(uFog,vec3(.78,.87,.96),dl),zen=mix(uFog*.8,vec3(.2,.45,.88),dl);vec3 c=mix(hor,zen,clamp(pow(max(h,0.),.5),0.,1.));if(h<0.)c=hor*.95;"+
"float sd=dot(dir,S);c+=vec3(1.,.93,.75)*(smoothstep(.9994,.9998,sd)*6.+exp((sd-1.)*60.)*.55+exp((sd-1.)*8.)*.12);"+
"if(h>.01){vec2 p=dir.xz/(h+.22)*1.3+vec2(uT*.012,uT*.004);float n=fbm(p);float cl=smoothstep(.5,.78,n)*smoothstep(.0,.2,h);vec3 cc=mix(vec3(.82,.86,.93),vec3(1.),smoothstep(.55,.85,n));c=mix(c,cc,cl*.9);}"+
"gl_FragColor=vec4(c,1.);}";
function compile(gl,vs,fs){
 var p=gl.createProgram();
 [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].forEach(function(s){
  var sh=gl.createShader(s[0]);gl.shaderSource(sh,s[1]);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh);});
 gl.bindAttribLocation(p,0,"aP");gl.bindAttribLocation(p,1,"aN");gl.bindAttribLocation(p,2,"aC");gl.bindAttribLocation(p,3,"aM");
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p;}
return {MAT:MAT,NB:NB,VS_S:VS_S,FS_S:FS_S,VS_L:VS_L,FS_L:FS_L,VS_K:VS_K,FS_K:FS_K,compile:compile};
});
