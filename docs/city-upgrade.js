(function(){
"use strict";
window.__cityBoot=1;
function inject(text){var s=document.createElement("script");s.textContent=text;document.body.appendChild(s);}
function plain(){var s=document.createElement("script");s.src="city.js";document.body.appendChild(s);}
function patch(src){
 var NL=String.fromCharCode(10),Q=String.fromCharCode(34);
 function rep(o,n){var i=src.indexOf(o);if(i<0||src.indexOf(o,i+1)>=0)throw new Error("anchor mismatch: "+o.slice(0,50));src=src.split(o).join(n);}
 rep("vec2 cell=vec2(tu/(big?2.6:1.1),vP.y/(big?1.9:1.3));","vec2 cell=vec2(tu/(big?3.07:2.1),vP.y/(big?1.9:1.3));");
 rep("var pS,pL,pK;",String.raw`var VS_M="attribute vec3 aP,aN;attribute vec2 aC;uniform mat4 uVP;uniform mat4 uM;varying vec3 vP,vN;varying vec2 vU;void main(){vec4 w=uM*vec4(aP,1.);vP=w.xyz;vN=mat3(uM)*aN;vU=aC;gl_Position=uVP*w;}";
var FS_M="precision highp float;uniform vec3 uCam,uFog,uSun;uniform float uSm,uDim,uHas;uniform vec2 uSelf;uniform vec4 uBA["+NB+"];uniform float uBH["+NB+"];uniform vec4 uBase;uniform sampler2D uTex;varying vec3 vP,vN;varying vec2 vU;"+
"float occl(vec3 P,vec3 N,vec3 Sd){vec3 o=P+N*.09;vec3 id=1./Sd;float s=1.;for(int i=0;i<"+NB+";i++){vec4 b=uBA[i];if(b.z<=0.)continue;if(abs(b.x-uSelf.x)<.01&&abs(b.y-uSelf.y)<.01)continue;vec3 mn=vec3(b.x-b.z,0.,b.y-b.w),mx=vec3(b.x+b.z,uBH[i],b.y+b.w);vec3 t1=(mn-o)*id,t2=(mx-o)*id;vec3 tn=min(t1,t2),tf=max(t1,t2);float t0=max(max(tn.x,tn.y),max(tn.z,0.));float t3=min(min(tf.x,tf.y),tf.z);if(t3>t0)s=.0;}return s;}"+
"float shadow(vec3 P,vec3 N,vec3 S){float s=occl(P,N,S);if(uSm>.5){vec3 t=normalize(cross(S,vec3(0.,1.,0.)));vec3 b=cross(S,t);s+=occl(P,N,normalize(S+t*.04+b*.025));s+=occl(P,N,normalize(S-t*.04-b*.025));s/=3.;}return s;}"+
"void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 Vv=uCam-vP;float dist=length(Vv);vec3 V=Vv/dist;vec3 S=normalize(uSun);"+
"vec3 amb=mix(vec3(.2,.2,.17),vec3(.34,.45,.66),.5+.5*N.y);vec3 sunc=vec3(1.,.92,.78)*1.25;vec3 base=uBase.rgb;if(uHas>.5)base*=texture2D(uTex,vU).rgb;"+
"float sh=shadow(vP,N,S);float dif=max(dot(N,S),0.)*sh;vec3 col=base*(sunc*dif+amb);vec3 R=reflect(-V,N);col+=pow(max(dot(R,S),0.),48.)*vec3(1.,.95,.85)*.3*sh;"+
"col=mix(col,uFog*.95,uDim*.72);float fg=1.-exp(-dist*.0042);col=mix(col,uFog,fg);col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);col=pow(clamp(col,0.,1.),vec3(.62));gl_FragColor=vec4(col,1.);}";
var pS,pL,pK,pM=null;`);
 rep("var STRIDE=13;","if(gl){try{pM=compile(VS_M,FS_M);}catch(e){pM=null;console.warn("+Q+"model shader: "+Q+"+e.message);}}"+NL+"var u32=gl?gl.getExtension("+Q+"OES_element_index_uint"+Q+"):null;"+NL+"var STRIDE=13;");
 rep("var SHN=0;"+NL+"","var SHN=0,FB=[];"+NL+"");
 rep(""+NL+" }"+NL+" return y;}"+NL+"function buildNode(n,T,G,L){",String.raw`
 }
 if(!ghost&&!unv&&tiers.length>1){var lt=tiers[tiers.length-1],rx=n.x+(lt.ox||0),rz=n.z+(lt.oz||0),M2=[1,seed,0,fade];
  box(T,rx+lt.w*.28,y,rz-lt.d*.28,lt.w*.22,.7,lt.d*.22,[.45,.45,.48],[11,seed,0,fade]);box(T,rx-lt.w*.28,y,rz-lt.d*.28,.12,2.2,.12,[.3,.3,.34],M2);box(T,rx-lt.w*.28,y+2.2,rz-lt.d*.28,.5,.08,.08,[.3,.3,.34],M2);}
 return y;}
function buildNode(n,T,G,L){`);
 rep(" var acc=DC[n.d].rgb,t=n.type,y,x=n.x,z=n.z;"+NL+"",String.raw` var acc=DC[n.d].rgb,t=n.type,y,x=n.x,z=n.z;
 if(n.model){shadowBox(x,z,n.model.hw,n.model.hd,n.model.h);
  if(ev==="tested"){var by0=n.top+.5;box(T,x,by0,z,1,1,1,[.2,1,.55],[2,0,0,0]);box(T,x,by0+1,z,.14,5,.14,[.2,1,.55],[2,0,0,0]);}
  return;}
`);
 var F=String.raw`var PHI=1.618034,TETRA=[];
(function(){for(var k=1;k<=4;k++)for(var j=0;j<k;j++)TETRA.push([9.6-2.2*(k-1),-2+1.9*(j-(k-1)/2)]);})();
function stripe(T,ax,az,bx,bz,w,c,m){var dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz),nx=-dz/l*w/2,nz=dx/l*w/2;quad(T,[ax-nx,.065,az-nz],[bx-nx,.065,bz-nz],[bx+nx,.065,bz+nz],[ax+nx,.065,az+nz],[0,1,0],c,m);}
function plazaInlay(T){var g=[.7,.55,.2],m=[2,0,0,0],A=[-9,-4],B=[-3,-4],C=[-9,4];
 stripe(T,A[0],A[1],B[0],B[1],.14,g,m);stripe(T,A[0],A[1],C[0],C[1],.14,g,m);stripe(T,B[0],B[1],C[0],C[1],.14,g,m);
 stripe(T,-9,-3.2,-8.2,-3.2,.1,g,m);stripe(T,-8.2,-3.2,-8.2,-4,.1,g,m);
 TETRA.forEach(function(p){box(T,p[0],.06,p[1],.5,.04,.5,[.95,.72,.26],[10,0,0,0]);});}
function pillar(T,x,z,k){var BR=[.72,.45,.22],M=[5,0,0,0],i,a;box(T,x,0,z,1.8,.6,1.8,SAND2,[1,k,0,0]);prism(T,x,z,.55,.6,9,12,BR,M);prism(T,x,z,.8,9.6,.35,12,BR,M);prism(T,x,z,.95,9.95,1,12,BR,M);prism(T,x,z,.7,10.95,.6,12,BR,M);prism(T,x,z,1.15,11.55,.55,6,BR,M);
 for(i=0;i<12;i++){a=i/12*6.2832;box(T,x+Math.cos(a)*1,10.05,z+Math.sin(a)*1,.22,.22,.22,[.7,.1,.1],[2,0,0,0]);box(T,x+Math.cos(a+.26)*.78,10.8,z+Math.sin(a+.26)*.78,.2,.2,.2,[.7,.1,.1],[2,0,0,0]);}}
function buildFiller(T){var r=rnd(23),placed=0,guard=0,fade=(filter==="all"?0:.55),cols=[[.2,.3,.38],[.24,.3,.34],[.3,.34,.38],[.22,.28,.3],[.36,.38,.4]];FB=[];
 while(placed<110&&guard<2500){guard++;var ang=r()*6.2832,rad=24+Math.pow(r(),.7)*118,x=Math.cos(ang)*rad,z=Math.sin(ang)*rad,ok=true,w=4+r()*6,d=4+r()*6,q;
  DISTRICTS.forEach(function(dd){var Ld=LAY[dd.id];if(Math.abs(x-Ld.c[0])<Ld.half[0]+w/2+4&&Math.abs(z-Ld.c[1])<Ld.half[1]+d/2+4)ok=false;
   var len=Math.hypot(Ld.c[0],Ld.c[1]),ux=Ld.c[0]/len,uz=Ld.c[1]/len,tp=x*ux+z*uz,off=Math.abs(-x*uz+z*ux);if(tp>10&&tp<len&&off<Math.max(w,d)/2+4)ok=false;});
  if(!ok)continue;
  for(q=0;q<FB.length;q++){var f=FB[q];if(Math.abs(x-f.x)<(w+f.w)/2+1.5&&Math.abs(z-f.z)<(d+f.d)/2+1.5){ok=false;break;}}
  if(!ok)continue;
  var tall=rad>70?(18+r()*50):(10+r()*22),seed=Math.floor(r()*997),col=cols[seed%5],tiers=1+Math.floor(r()*2.99),hs=tiers===1?[1]:(tiers===2?[.65,.35]:[.5,.3,.2]),k,y=0,ww=w,dd2=d,mt=(seed%3===0?8:0);
  FB.push({x:x,z:z,w:w,d:d});placed++;
  for(k=0;k<tiers;k++){var hh=tall*hs[k];box(T,x,y,z,ww,hh,dd2,col,[mt,seed+k,.5,fade]);y+=hh;box(T,x,y,z,ww+.3,.25,dd2+.3,CONC,[11,seed,0,fade]);y+=.25;ww*=.78;dd2*=.78;}
  if(seed%2===0)box(T,x,y,z,ww*.8,.2,dd2*.8,FOL,[9,seed,0,fade]);
  if(seed%3!==1)box(T,x,y,z,.15,2+r()*4,.15,[.3,.3,.33],[1,0,0,fade]);}}
function streetKit(T){DISTRICTS.forEach(function(d){var Ld=LAY[d.id],c=Ld.c,len=Math.hypot(c[0],c[1]),ux=c[0]/len,uz=c[1]/len,nx=-uz,nz=ux,mh=Math.min(Ld.half[0],Ld.half[1]),k,s,e1=len-mh*.9;
 for(k=0;k<6;k++){var o=-1.5+k*.6,cx=ux*17.6+nx*o,cz=uz*17.6+nz*o;
  quad(T,[cx-ux*1.1-nx*.15,.07,cz-uz*1.1-nz*.15],[cx+ux*1.1-nx*.15,.07,cz+uz*1.1-nz*.15],[cx+ux*1.1+nx*.15,.07,cz+uz*1.1+nz*.15],[cx-ux*1.1+nx*.15,.07,cz-uz*1.1+nz*.15],[0,1,0],[.85,.85,.82],[5,0,0,0]);}
 [-1,1].forEach(function(sd){var bx=ux*18.5+nx*sd*2.7,bz=uz*18.5+nz*sd*2.7;box(T,bx,0,bz,.16,5,.16,[.25,.25,.3],[1,0,0,0]);box(T,bx,2.6,bz,.12,2.2,1,d.rgb,[2,0,0,0]);});
 for(s=24;s<e1;s+=7){[-1,1].forEach(function(sd){var lx=ux*s+nx*sd*2.5,lz=uz*s+nz*sd*2.5;box(T,lx,0,lz,.14,3.4,.14,[.25,.25,.3],[1,0,0,0]);box(T,lx,3.4,lz,.5,.14,.5,[1,.95,.8],[2,0,0,0]);});}});
 [[0,9.6,3,.8],[0,-9.6,3,.8],[9.6,0,.8,3],[-9.6,0,.8,3]].forEach(function(b){box(T,b[0],0,b[1],b[2],.5,b[3],[.4,.3,.2],[1,0,0,0]);box(T,b[0],.5,b[1],b[2],.12,b[3],[.5,.38,.25],[1,0,0,0]);});}
var LENSL=[];
(function(){var c=[1,.85,.35];
 function seg3(a,b){LENSL.push(a[0],a[1],a[2],c[0],c[1],c[2],b[0],b[1],b[2],c[0],c[1],c[2]);}
 function seg(a,b){seg3([a[0],.16,a[1]],[b[0],.16,b[1]]);}
 function circ(cx,cz,r,n){for(var i=0;i<n;i++){var a0=i/n*6.2832,a1=(i+1)/n*6.2832;seg([cx+Math.cos(a0)*r,cz+Math.sin(a0)*r],[cx+Math.cos(a1)*r,cz+Math.sin(a1)*r]);}}
 function arc(cx,cz,r,t0,t1){var n=14,i;for(i=0;i<n;i++){var a=t0+(t1-t0)*i/n,b=t0+(t1-t0)*(i+1)/n;seg([cx+Math.cos(a)*r,cz+Math.sin(a)*r],[cx+Math.cos(b)*r,cz+Math.sin(b)*r]);}}
 function poly(p){for(var i=0;i<p.length;i++)seg(p[i],p[(i+1)%p.length]);}
 circ(-3.5,0,7,40);circ(3.5,0,7,40);circ(0,0,10.5,48);
 var tp=[0,1,2].map(function(i){var a=-1.5708+i*2.0944;return [Math.cos(a)*10.5,Math.sin(a)*10.5];});poly(tp);
 poly([[-9,-4],[-3,-4],[-9,4]]);poly([[-9,-4],[-3,-4],[-3,-10],[-9,-10]]);poly([[-9,-4],[-9,4],[-17,4],[-17,-4]]);poly([[-3,-4],[-9,4],[-1,10],[5,2]]);
 var x0=-8.9,z0=-5.5,x1=8.9,z1=5.5,s,i;
 for(i=0;i<8;i++){var o=i%4;
  if(o===0){s=z1-z0;poly([[x0,z0],[x0+s,z0],[x0+s,z1],[x0,z1]]);arc(x0+s,z1,s,Math.PI,1.5*Math.PI);x0+=s;}
  else if(o===1){s=x1-x0;poly([[x0,z0],[x1,z0],[x1,z0+s],[x0,z0+s]]);arc(x1,z0,s,Math.PI,.5*Math.PI);z0+=s;}
  else if(o===2){s=z1-z0;poly([[x1-s,z0],[x1,z0],[x1,z1],[x1-s,z1]]);arc(x1-s,z0,s,0,.5*Math.PI);x1-=s;}
  else{s=x1-x0;poly([[x0,z1-s],[x1,z1-s],[x1,z1],[x0,z1]]);arc(x0,z1,s,0,-.5*Math.PI);z1-=s;}}
 for(i=0;i<TETRA.length;i++)for(var j=i+1;j<TETRA.length;j++){var dx=TETRA[i][0]-TETRA[j][0],dz=TETRA[i][1]-TETRA[j][1];if(Math.hypot(dx,dz)<2.4)seg(TETRA[i],TETRA[j]);}
 [-7.3,7.3].forEach(function(px){seg3([px,0,-7.3],[px,12.1,-7.3]);seg3([px-1.2,9.6,-7.3],[px+1.2,9.6,-7.3]);seg3([px,9.6,-8.5],[px,9.6,-6.1]);});
 [[1.7,30.9],[1.1,42.7]].forEach(function(q){var h=q[0],y=q[1];[[-h,-h,h,-h],[h,-h,h,h],[h,h,-h,h],[-h,h,-h,-h]].forEach(function(e){seg3([e[0],y,e[1]],[e[2],y,e[3]]);});});})();
`;
 rep("function buildStatic(){"+NL+"",F+"function buildStatic(){"+NL+"");
 rep(" var rt=rnd(11),placed=0,guard=0;"," buildFiller(T);streetKit(T);plazaInlay(T);"+NL+" var rt=rnd(11),placed=0,guard=0;");
 rep("  if(ok&&Math.abs(Math.hypot(tx,tz)-14)>4){tree(","  FB.forEach(function(f){if(Math.abs(tx-f.x)<f.w/2+1.5&&Math.abs(tz-f.z)<f.d/2+1.5)ok=false;});"+NL+"  if(ok&&Math.abs(Math.hypot(tx,tz)-14)>4){tree(");
 var i0=src.indexOf(" var tiersS="),i1=src.indexOf(" box(T,0,.1,0,.2,.2,.2,");
 if(i0<0||i1<i0)throw new Error("anchor mismatch: spire block");
 var NEWS=String.raw` var y=0,tw=[11,6.8,4.2,2.6],th=[7.6,4.7,2.9,1.8];
 if(SPIRE.model){shadowBox(0,0,SPIRE.model.hw,SPIRE.model.hd,SPIRE.model.h);}
 else{
 tw.forEach(function(w,k){var h=th[k];box(T,0,y,0,w,h,w,k%2?SAND2:SAND,[1,k,0,0]);dentils(T,0,0,w,w,y+h-.22,0,k);y+=h;box(T,0,y,0,w+.5,.28,w+.5,SAND,[1,k,0,0]);y+=.28;box(T,0,y,0,w+.3,.16,w+.3,FOL,[9,k,0,0]);y+=.16;drape(T,0,0,w,w,y-.28,0,k*7+3);
  if(k<3){tree(T,w/2-.3,y,w/2-.3,.8,0,k);tree(T,-w/2+.3,y,w/2-.3,.8,0,k+9);}});
 shadowBox(0,0,5.5,5.5,8);shadowBox(0,0,3.4,3.4,y);
 var s1=50/PHI-y;box(T,0,y,0,3.2,s1,3.2,mix(GLASS,[.3,.5,.7],.3),[0,5,.7,0]);fins(T,0,0,3.2,3.2,y,s1,0,5);y+=s1;
 var s2=19.1/PHI;box(T,0,y,0,1.98,s2,1.98,mix(GLASS,[.3,.5,.7],.3),[0,6,.7,0]);fins(T,0,0,1.98,1.98,y,s2,0,6);shadowBox(0,0,1.6,1.6,y+s2);y+=s2;
 pyramid(T,0,0,2.4,2.4,y,19.1/(PHI*PHI),GOLD,[10,0,0,0]);box(T,0,y+7.3,0,.14,3.2,.14,GOLD,[10,0,0,0]);box(T,0,y+10.3,0,.6,.6,.6,[1,.95,.7],[2,0,0,0]);
 }
 [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(s,k){var ox=s[0]*7.3,oz=s[1]*7.3;
  if(s[1]===-1){pillar(T,ox,oz,k);return;}
  box(T,ox,0,oz,1.6,.6,1.6,SAND2,[1,k,0,0]);box(T,ox,.6,oz,.9,9,.9,SAND,[1,k,0,0]);pyramid(T,ox,oz,.9,.9,9.6,1.2,GOLD,[10,0,0,0]);});
`;
 src=src.slice(0,i0)+NEWS+src.slice(i1);
 rep("wait:i*1.2,","wait:i*.6,");
 rep("w:1,d3:1,top:3};});","w:1,d3:1,top:3,trail:[],tt:0};});");
 rep("for(var ci=0;ci<14;ci++)CARS.push({a:ci/14*6.2832","for(var ci=0;ci<28;ci++)CARS.push({a:ci/28*6.2832");
 rep("var D=[],DL=[];",String.raw`var SPK=[],AMB=[],DRN=[];
(function(){var r=rnd(77),i,k;
 DISTRICTS.forEach(function(d,di){var Ld=LAY[d.id],c=Ld.c,len=Math.hypot(c[0],c[1]),mh=Math.min(Ld.half[0],Ld.half[1]),g={ux:c[0]/len,uz:c[1]/len,s0:18,s1:len-mh*.9};g.nx=-g.uz;g.nz=g.ux;
  for(k=0;k<3;k++)SPK.push({g:g,p:r()*2,sp:(.05+.02*k)*(k%2?1:-1),c:[[.7,.1,.1],[.15,.25,.55],[.9,.9,.92],[.2,.2,.22],[.75,.55,.15]][(di+k)%5]});
  for(k=0;k<4;k++)AMB.push({k:1,g:g,p:r()*2,sp:(.035+.02*r())*(r()<.5?-1:1),off:(r()<.5?-1:1)*(2.4+r()*.6),col:[[.8,.3,.3],[.3,.5,.8],[.85,.8,.4],[.4,.7,.5],[.7,.5,.8]][Math.floor(r()*5)],ph:r()*6});
  DRN.push({cx:c[0],cz:c[1],r:6+r()*6,sp:(.25+.15*r())*(r()<.5?-1:1),y:20+r()*14,ph:r()*6});});
 for(i=0;i<22;i++)AMB.push({k:0,a:r()*6.2832,r:i%2?10.4:17.5,dir:i%3?1:-1,sp:1.1+r()*.9,col:[[.8,.3,.3],[.3,.5,.8],[.85,.8,.4],[.4,.7,.5],[.7,.5,.8]][Math.floor(r()*5)],ph:r()*6});
 DRN.push({cx:0,cz:0,r:9,sp:.3,y:56,ph:1});})();
var lens=false;
var D=[],DL=[];`);
 rep(" if(c===guide){boxT(D,0,0,0,.08,2.6,.08"," boxT(D,0,0,0,.34,.34,.34,r,ME,tm*2+c.phase,0,px,4.15+(reduced?0:Math.sin(tm*3+c.phase)*.15),pz);"+NL+" if(c===guide){boxT(D,0,0,0,.08,2.6,.08");
 var j0=src.indexOf("function dynScene(tm){"),j1=src.indexOf("var cam={tx:0");
 if(j0<0||j1<j0)throw new Error("anchor mismatch: dynScene");
 var DYN=String.raw`function mini(x,z,yw,col,tm,ph){var sw=reduced?0:Math.sin(tm*7+ph)*.6,M1=[1,0,0,0],cs=Math.cos(yw),sn=Math.sin(yw),dk=[.14,.15,.2];
 boxT(D,0,-.45,0,.22,.9,.22,dk,M1,yw,sw,x-.12*cs,.95,z+.12*sn);boxT(D,0,-.45,0,.22,.9,.22,dk,M1,yw,-sw,x+.12*cs,.95,z-.12*sn);
 boxT(D,0,0,0,.6,.85,.34,col,M1,yw,0,x,1.38,z);boxT(D,0,0,0,.3,.3,.3,[.86,.68,.55],M1,yw,0,x,2.0,z);}
function carBox(c,x,z,fx,fz){var yw=Math.atan2(-fz,fx);
 boxT(D,0,0,0,2.2,.7,1.0,c,[1,0,0,0],yw,0,x,.55,z);boxT(D,0,0,0,1.1,.5,.9,[.12,.16,.22],[0,0,0,0],yw,0,x-.1*fx,1.05,z-.1*fz);
 boxT(D,0,0,0,.12,.16,.7,[1,.95,.8],[2,0,0,0],yw,0,x+1.12*fx,.6,z+1.12*fz);boxT(D,0,0,0,.12,.16,.7,[1,.15,.1],[2,0,0,0],yw,0,x-1.12*fx,.6,z-1.12*fz);}
function dynScene(tm){D.length=0;DL.length=0;
 CH.forEach(function(c){figure(c,tm);
  for(var k=1;k<c.trail.length;k++){var a=c.trail[k-1],b=c.trail[k],f=k/c.trail.length;lineSeg(DL,[a[0],.14,a[1]],[b[0],.14,b[1]],sc(c.rgb,.25+.75*f));}});
 CARS.forEach(function(c){var an=reduced?c.a:c.a+tm*c.sp,dir=c.sp>0?1:-1;carBox(c.c,Math.cos(an)*c.r,Math.sin(an)*c.r,-Math.sin(an)*dir,Math.cos(an)*dir);});
 SPK.forEach(function(c){var ph=((c.p+(reduced?0:tm*c.sp))%2+2)%2,u=ph<1?ph:2-ph,ds=(ph<1?1:-1)*(c.sp>0?1:-1),g=c.g,s=g.s0+(g.s1-g.s0)*u,lane=ds*.9;
  carBox(c.c,g.ux*s+g.nx*lane,g.uz*s+g.nz*lane,g.ux*ds,g.uz*ds);});
 var step=hiQ?1:2;
 AMB.forEach(function(a,i){if(i%step)return;
  if(a.k===0){var an=a.a+(reduced?0:tm*a.sp/a.r*a.dir),fx=-Math.sin(an)*a.dir,fz=Math.cos(an)*a.dir;mini(Math.cos(an)*a.r,Math.sin(an)*a.r,Math.atan2(fx,fz),a.col,tm,a.ph);}
  else{var g=a.g,ph=((a.p+(reduced?0:tm*a.sp))%2+2)%2,u=ph<1?ph:2-ph,ds=(ph<1?1:-1)*(a.sp>0?1:-1),s=g.s0+(g.s1-g.s0)*u;mini(g.ux*s+g.nx*a.off,g.uz*s+g.nz*a.off,Math.atan2(g.ux*ds,g.uz*ds),a.col,tm,a.ph);}});
 DRN.forEach(function(d){var an=d.ph+(reduced?0:tm*d.sp),x=d.cx+Math.cos(an)*d.r,z=d.cz+Math.sin(an)*d.r,y=d.y+(reduced?0:Math.sin(tm*.8+d.ph)*.8);
  boxT(D,0,0,0,.9,.25,.9,[.15,.16,.2],[1,0,0,0],0,0,x,y,z);boxT(D,0,0,0,.3,.2,.3,[.4,.9,1],[2,0,0,0],0,0,x,y-.2,z);boxT(D,0,0,0,1.6,.05,.14,[.3,.3,.35],[1,0,0,0],reduced?0:tm*18,0,x,y+.28,z);});
 var tg=hover||selected;if(tg){if(tg.kind==="char")lineBox(DL,tg.x,0,tg.z,1.8,3.8,1.8,[1,.85,.2]);else lineBox(DL,tg.x,0,tg.z,tg.w*1.15,tg.top+1,tg.d3*1.15,[1,.85,.2]);}
 if(lens)Array.prototype.push.apply(DL,LENSL);}
`;
 src=src.slice(0,j0)+DYN+src.slice(j1);
 rep("var sp=(c===guide&&c.fast?11:2.6)*dt;","var sp=(c===guide&&c.fast?11:3.4)*dt;");
 rep("c.wait=2+Math.random()*4;}}});}","c.wait=1+Math.random()*2.5;}}"+NL+" c.tt+=dt;if(c.tt>.12){c.tt=0;if(c.moving){c.trail.push([c.x,c.z]);if(c.trail.length>14)c.trail.shift();}else if(c.trail.length)c.trail.shift();}});}");
 rep("(o.kind==="+Q+"char"+Q+"?4.3:o.top+2)","(o.kind==="+Q+"char"+Q+"?5.3:o.top+2)");
 var LOADER=String.raw`var IDENT=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function trsM(tr,q,s){var x=q[0],y=q[1],z=q[2],w=q[3],x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;
 return new Float32Array([(1-(yy+zz))*s[0],(xy+wz)*s[0],(xz-wy)*s[0],0,(xy-wz)*s[1],(1-(xx+zz))*s[1],(yz+wx)*s[1],0,(xz+wy)*s[2],(yz-wx)*s[2],(1-(xx+yy))*s[2],0,tr[0],tr[1],tr[2],1]);}
function parseGLB(buf){var dv=new DataView(buf);if(dv.getUint32(0,true)!==0x46546C67)throw new Error("not a GLB file");var len=dv.getUint32(8,true),off=12,json=null,bin=null;
 while(off<len){var cl=dv.getUint32(off,true),ct=dv.getUint32(off+4,true),d=buf.slice(off+8,off+8+cl);if(ct===0x4E4F534A)json=JSON.parse(new TextDecoder().decode(d));else if(ct===0x004E4942)bin=d;off+=8+cl;}
 if(!json)throw new Error("GLB has no JSON chunk");return {json:json,bin:bin};}
var CT={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array,5120:Int8Array,5122:Int16Array},NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
function readAcc(g,bin,i){var a=g.accessors[i],bv=g.bufferViews[a.bufferView],n=NC[a.type],T=CT[a.componentType],es=T.BYTES_PER_ELEMENT*n,off=(bv.byteOffset||0)+(a.byteOffset||0),st=bv.byteStride||es,out;
 if(st===es){out=new T(bin.slice(off,off+a.count*es));}else{var src=new Uint8Array(bin),dst=new Uint8Array(a.count*es);for(var k=0;k<a.count;k++)for(var b=0;b<es;b++)dst[k*es+b]=src[off+k*st+b];out=new T(dst.buffer);}
 return {data:out,count:a.count};}
function tPts(p,m){var o=new Float32Array(p.length);for(var i=0;i<p.length;i+=3){var x=p[i],y=p[i+1],z=p[i+2];o[i]=m[0]*x+m[4]*y+m[8]*z+m[12];o[i+1]=m[1]*x+m[5]*y+m[9]*z+m[13];o[i+2]=m[2]*x+m[6]*y+m[10]*z+m[14];}return o;}
function tNrm(p,m){var o=new Float32Array(p.length);for(var i=0;i<p.length;i+=3){var x=p[i],y=p[i+1],z=p[i+2],a=m[0]*x+m[4]*y+m[8]*z,b=m[1]*x+m[5]*y+m[9]*z,c=m[2]*x+m[6]*y+m[10]*z,l=Math.hypot(a,b,c)||1;o[i]=a/l;o[i+1]=b/l;o[i+2]=c/l;}return o;}
function loadImg(g,bin,i){var im=g.images[i];if(im.bufferView!==undefined){var bv=g.bufferViews[im.bufferView];return createImageBitmap(new Blob([bin.slice(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength)],{type:im.mimeType||"image/png"}));}
 return fetch(im.uri).then(function(r){return r.blob();}).then(createImageBitmap);}
function mkTex(bm){var t=gl.createTexture(),p2=function(v){return (v&(v-1))===0;};gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bm);
 if(p2(bm.width)&&p2(bm.height)){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);}
 else{gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);}
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t;}
function buildModel(buf,n,ent){var P=parseGLB(buf),g=P.json,bin=P.bin,prims=[],mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
 if(g.extensionsRequired&&g.extensionsRequired.length)throw new Error("unsupported glTF extension: "+g.extensionsRequired.join(","));
 function walk(ni,pm){var nd=g.nodes[ni],m=nd.matrix?new Float32Array(nd.matrix):trsM(nd.translation||[0,0,0],nd.rotation||[0,0,0,1],nd.scale||[1,1,1]),w=m4mul(pm,m);
  if(nd.mesh!==undefined)g.meshes[nd.mesh].primitives.forEach(function(pr){if(pr.mode!==undefined&&pr.mode!==4)return;
   var pos=readAcc(g,bin,pr.attributes.POSITION),pp=tPts(pos.data,w),nn=pr.attributes.NORMAL!==undefined?tNrm(readAcc(g,bin,pr.attributes.NORMAL).data,w):null,uv=pr.attributes.TEXCOORD_0!==undefined?readAcc(g,bin,pr.attributes.TEXCOORD_0).data:null,idx,i;
   if(pr.indices!==undefined)idx=readAcc(g,bin,pr.indices).data;else{idx=new Uint32Array(pos.count);for(i=0;i<pos.count;i++)idx[i]=i;}
   if(!nn){nn=new Float32Array(pp.length);for(var t3=0;t3<idx.length;t3+=3){var a=idx[t3]*3,b=idx[t3+1]*3,c=idx[t3+2]*3,ux=pp[b]-pp[a],uy=pp[b+1]-pp[a+1],uz=pp[b+2]-pp[a+2],vx=pp[c]-pp[a],vy=pp[c+1]-pp[a+1],vz=pp[c+2]-pp[a+2],fx=uy*vz-uz*vy,fy=uz*vx-ux*vz,fz=ux*vy-uy*vx;
     [a,b,c].forEach(function(q){nn[q]+=fx;nn[q+1]+=fy;nn[q+2]+=fz;});}
    for(i=0;i<nn.length;i+=3){var l=Math.hypot(nn[i],nn[i+1],nn[i+2])||1;nn[i]/=l;nn[i+1]/=l;nn[i+2]/=l;}}
   for(i=0;i<pp.length;i+=3){for(var d=0;d<3;d++){if(pp[i+d]<mn[d])mn[d]=pp[i+d];if(pp[i+d]>mx[d])mx[d]=pp[i+d];}}
   prims.push({pos:pp,nrm:nn,uv:uv,idx:idx,mat:pr.material,n:pos.count});});
  (nd.children||[]).forEach(function(c){walk(c,w);});}
 g.scenes[g.scene||0].nodes.forEach(function(r){walk(r,IDENT);});
 if(!prims.length)throw new Error("GLB has no triangle meshes");
 var sy=Math.max(mx[1]-mn[1],1e-6),H=(ent.height_m||n.top),s=H/sy,sx=(mx[0]-mn[0])*s,sz=(mx[2]-mn[2])*s,cap=Math.max(n.w,n.d3)*1.6,cur=Math.max(sx,sz);
 if(cur>cap)s*=cap/cur;
 var cx=(mn[0]+mx[0])/2,cz=(mn[2]+mx[2])/2,yaw=ent.yaw||0,cs=Math.cos(yaw),sn=Math.sin(yaw);
 var M=m4mul(new Float32Array([cs*s,0,-sn*s,0,0,s,0,0,sn*s,0,cs*s,0,n.x,0,n.z,1]),new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,-cx,-mn[1],-cz,1]));
 var hw=(mx[0]-mn[0])/2*s,hd=(mx[2]-mn[2])/2*s;if(yaw){var ex=Math.abs(cs)*hw+Math.abs(sn)*hd,ez=Math.abs(sn)*hw+Math.abs(cs)*hd;hw=ex;hd=ez;}
 var tp=[],mats=(g.materials||[]).map(function(m){var pb=m.pbrMetallicRoughness||{},o={base:pb.baseColorFactor||[1,1,1,1],tex:null};
  if(pb.baseColorTexture){tp.push(loadImg(g,bin,g.textures[pb.baseColorTexture.index].source).then(function(bm){o.tex=mkTex(bm);}));}return o;});
 return Promise.all(tp).then(function(){
  var out=prims.map(function(p){var iv=new Float32Array(p.n*8),i;for(i=0;i<p.n;i++){iv[i*8]=p.pos[i*3];iv[i*8+1]=p.pos[i*3+1];iv[i*8+2]=p.pos[i*3+2];iv[i*8+3]=p.nrm[i*3];iv[i*8+4]=p.nrm[i*3+1];iv[i*8+5]=p.nrm[i*3+2];iv[i*8+6]=p.uv?p.uv[i*2]:0;iv[i*8+7]=p.uv?p.uv[i*2+1]:0;}
   var big=p.idx instanceof Uint32Array;if(big&&!u32)throw new Error("32-bit indices are not supported by this browser");
   var vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,iv,gl.STATIC_DRAW);var ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,p.idx,gl.STATIC_DRAW);
   return {vb:vb,ib:ib,count:p.idx.length,type:big?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,mat:(p.mat!==undefined&&mats[p.mat])?mats[p.mat]:{base:[.8,.8,.8,1],tex:null}};});
  return {prims:out,M:M,hw:hw,hd:hd,h:H};});}
function drawModels(eye){if(!pM)return;var any=false;NODES.concat([SPIRE]).forEach(function(n){if(n.model)any=true;});if(!any)return;
 gl.useProgram(pM);gl.uniformMatrix4fv(U(pM,"uVP"),false,VP);gl.uniform3fv(U(pM,"uCam"),eye);gl.uniform3fv(U(pM,"uFog"),[.72,.82,.93]);gl.uniform3fv(U(pM,"uSun"),SUN);gl.uniform1f(U(pM,"uSm"),hiQ?1:0);
 gl.uniform4fv(U(pM,"uBA[0]"),SHA);gl.uniform1fv(U(pM,"uBH[0]"),SHH);gl.uniform1i(U(pM,"uTex"),0);
 NODES.concat([SPIRE]).forEach(function(n){if(!n.model)return;var dim=(n!==SPIRE&&filter!=="all"&&filter!==n.d);
  gl.uniformMatrix4fv(U(pM,"uM"),false,n.model.M);gl.uniform2f(U(pM,"uSelf"),n.x,n.z);gl.uniform1f(U(pM,"uDim"),dim?1:0);
  n.model.prims.forEach(function(p){gl.uniform4fv(U(pM,"uBase"),p.mat.base);
   if(p.mat.tex){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,p.mat.tex);gl.uniform1f(U(pM,"uHas"),1);}else gl.uniform1f(U(pM,"uHas"),0);
   gl.bindBuffer(gl.ARRAY_BUFFER,p.vb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,32,12);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.FLOAT,false,32,24);gl.disableVertexAttribArray(3);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ib);gl.drawElements(gl.TRIANGLES,p.count,p.type,0);});});
 gl.useProgram(pS);}
function loadModels(){if(!gl||!pM||!window.fetch||!window.createImageBitmap)return;
 fetch("city-models.json").then(function(r){return r.ok?r.json():null;}).then(function(man){if(!man||!man.models||!man.models.length)return;
  return Promise.all(man.models.map(function(ent){var n=ent.id==="spire"?SPIRE:NODES.filter(function(x){return x.id===ent.id;})[0];
   if(!n||n.ev==="specified")return null;
   return fetch(ent.model).then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.arrayBuffer();}).then(function(b){return buildModel(b,n,ent);}).then(function(m){n.model=m;n.modelSrc=ent.source||"";}).catch(function(e){console.warn("model "+ent.id+": "+e.message);});}));
 }).then(function(){var k=NODES.concat([SPIRE]).filter(function(n){return n.model;}).length;if(k){buildStatic();dirty=true;}}).catch(function(e){console.warn("models: "+e.message);});}
function render(){`;
 rep("function render(){",LOADER);
 rep(" drawTri(bufTri,nTri);"+NL+" dynScene(t);"," drawTri(bufTri,nTri);"+NL+" drawModels(eye);"+NL+" dynScene(t);");
 rep("+"+Q+"</p>"+Q+";}"+NL+"function showChar","+"+Q+"</p>"+Q+"+(n.model?"+Q+"<p class=meta>Shown with a 3D model"+Q+"+(n.modelSrc?"+Q+" ("+Q+"+esc(n.modelSrc)+"+Q+")"+Q+":"+Q+""+Q+")+"+Q+". It is a concept illustration and does not represent a real building. The evidence level above is unchanged by it.</p>"+Q+":"+Q+""+Q+");}"+NL+"function showChar");
 var w0=src.indexOf("if(gl)panel.innerHTML="+Q+"<h2>Welcome</h2>");
 if(w0<0)throw new Error("anchor mismatch: welcome");
 var w1=src.indexOf("</p>"+Q+";"+NL+"",w0)+7;
 var WEL=String.raw`function welcome(){panel.innerHTML="<h2>Welcome</h2><p>Drag to orbit, scroll to zoom, click a building or a figure. The Guide will walk over and explain what it is, why a reviewer might care, and what is not yet true.</p><p class=meta>Unlabeled background buildings, cars, drones and small walking figures are decoration. They are not nodes, products or running agents."+(reduced?" Movement is paused because your device asks for reduced motion.":"")+" Try the Geometry lens to see the proportions used in the architecture.</p>";}
if(gl)welcome();
`;
 src=src.slice(0,w0)+WEL+src.slice(w1);
 rep("var list=document.getElementById("+Q+"list"+Q+")",String.raw`if(qb&&qb.parentNode){var lb=document.createElement("button");lb.type="button";lb.id="lens";lb.textContent="Geometry lens: Off";lb.setAttribute("aria-pressed","false");
 lb.addEventListener("click",function(){lens=!lens;lb.textContent="Geometry lens: "+(lens?"On":"Off");lb.setAttribute("aria-pressed",lens);
  if(lens){panel.innerHTML="<h2>Geometry lens</h2><p>Gold lines show the proportions used in the architecture. They are design motifs only.</p><h3>What you are seeing</h3><p>Golden ratio (1.618): tower tiers of width 11, 6.8, 4.2 and 2.6, split points at 50 divided by 1.618 and 19.1 divided by 1.618, and a nested golden-rectangle spiral on the plaza. Euclid, Book I: a vesica from two circles and an equilateral triangle in a circle. Proposition 47: a 3-4-5 right triangle inlaid in the plaza paving, with squares of 6, 8 and 10 on its sides. Two bronze-colored pillars at the north of the plaza with stem to capital in the ratio 18 to 5, after the pillars Jachin and Boaz described in 1 Kings 7. A tetractys of ten points in rows of 1, 2, 3 and 4.</p><p class=meta>These are architectural motifs. They do not indicate any Masonic affiliation or endorsement, and they do not change any evidence level.</p>";}
  else if(selected&&selected.kind!=="char")showNode(selected);else welcome();dirty=true;});
 qb.parentNode.insertBefore(lb,qb.nextSibling);}
var list=document.getElementById("list")`);
 rep("window.__city={nodes:NODES.length,","window.__city={fillers:function(){return FB.slice();},nodeBoxes:function(){return NODES.map(function(n){return [n.x,n.z,n.w,n.d3];});},models:function(){return NODES.concat([SPIRE]).filter(function(n){return n.model;}).length;},movers:function(){return AMB.length+SPK.length+CARS.length+DRN.length;},dynVerts:function(){return D.length/STRIDE;},lensOn:function(){return lens;},toggleLens:function(){var b=document.getElementById("+Q+"lens"+Q+");if(b)b.click();},nodes:NODES.length,");
 rep("resize();if(gl){buildStatic();requestAnimationFrame(frame);}","resize();if(gl){buildStatic();loadModels();requestAnimationFrame(frame);}");
 return src;
}
fetch("city.js").then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.text();}).then(function(src){
 var out;try{out=patch(src);new Function(out);}catch(e){console.warn("city upgrade skipped: "+e.message);out=src;}
 inject(out);
}).catch(function(e){console.warn("city upgrade fetch failed: "+e.message);plain();});
})();
