/* world/lots/brain.js: tiny transformer that picks a sim's next object action. Pure JS, no DOM, no network, no eval, no storage.
   Tokens: one state token (needs, time, traits, skills, mood, funds) + one token per candidate action + one idle token. Attention lets every candidate see the sim's state and the other candidates.
   Weights come from tools/world_game/train_brain.js (docs/world/lots/brain.json). Simulation only. */
(function(root,factory){var a=factory();if(typeof module==="object"&&module.exports)module.exports=a;else root.LotsBrain=a;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var CFG={d:16,heads:2,layers:1,ffn:32};
var ACTS=["sleep","nap","eat","shower","toilet","tv","game","logic","paint","workout","read","relax","cafe"];
var NK=["hunger","energy","social","fun","hygiene","bladder"];
var TR=["genius","social","lazy","neat","active","creative","foodie","ambitious"];
var SK=["logic","creativity","fitness","charisma"];
var DS=NK.length+2+TR.length+SK.length+2,DF=NK.length+ACTS.length+5;
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function off(cfg){var d=cfg.d,f=cfg.ffn,o={},n=0,l;function a(k,s){o[k]=n;n+=s;}
 a("Es",DS*d);a("Eb",d);a("Cs",DF*d);a("Cb",d);
 for(l=0;l<cfg.layers;l++){["Wq","Wk","Wv","Wo"].forEach(function(w){a(w+l,d*d);});["bq","bk","bv","bo","g1","h1","g2","h2"].forEach(function(w){a(w+l,d);});a("W1"+l,d*f);a("c1"+l,f);a("W2"+l,f*d);a("c2"+l,d);}
 a("Wh",d);a("bh",1);o.total=n;return o;}
function init(cfg,randn){var O=off(cfg),th=new Float64Array(O.total),l,i,d=cfg.d;
 function fill(k,n,fan){for(i=0;i<n;i++)th[O[k]+i]=randn()/Math.sqrt(fan);}
 fill("Es",DS*d,DS);fill("Cs",DF*d,DF);
 for(l=0;l<cfg.layers;l++){["Wq","Wk","Wv","Wo"].forEach(function(w){fill(w+l,d*d,d);});fill("W1"+l,d*cfg.ffn,d);fill("W2"+l,cfg.ffn*d,cfg.ffn);for(i=0;i<d;i++){th[O["g1"+l]+i]=1;th[O["g2"+l]+i]=1;}}
 fill("Wh",d,d);return th;}
function lin(th,W,b,x,inn,out){var y=new Float64Array(out),i,j;for(j=0;j<out;j++)y[j]=th[b+j];for(i=0;i<inn;i++){var xi=x[i];if(xi!==0)for(j=0;j<out;j++)y[j]+=xi*th[W+i*out+j];}return y;}
function ln(th,v,g,b,d){var m=0,s=0,j,y=new Float64Array(d);for(j=0;j<d;j++)m+=v[j];m/=d;for(j=0;j<d;j++)s+=(v[j]-m)*(v[j]-m);s=Math.sqrt(s/d+1e-5);for(j=0;j<d;j++)y[j]=(v[j]-m)/s*th[g+j]+th[b+j];return y;}
function forward(cfg,th,sv,cm){var O=off(cfg),d=cfg.d,H=cfg.heads,dh=d/H,T=cm.length+1,x=[],l,t,j,u,hd;
 x.push(lin(th,O.Es,O.Eb,sv,DS,d));for(t=0;t<cm.length;t++)x.push(lin(th,O.Cs,O.Cb,cm[t],DF,d));
 for(l=0;l<cfg.layers;l++){
  var h=x.map(function(v){return ln(th,v,O["g1"+l],O["h1"+l],d);});
  var q=h.map(function(v){return lin(th,O["Wq"+l],O["bq"+l],v,d,d);}),k=h.map(function(v){return lin(th,O["Wk"+l],O["bk"+l],v,d,d);}),vv=h.map(function(v){return lin(th,O["Wv"+l],O["bv"+l],v,d,d);}),ao=[];
  for(t=0;t<T;t++){var o=new Float64Array(d);
   for(hd=0;hd<H;hd++){var sc=new Float64Array(T),mx=-1e9,s=0;
    for(u=0;u<T;u++){var dot=0;for(j=0;j<dh;j++)dot+=q[t][hd*dh+j]*k[u][hd*dh+j];sc[u]=dot/Math.sqrt(dh);if(sc[u]>mx)mx=sc[u];}
    for(u=0;u<T;u++){sc[u]=Math.exp(sc[u]-mx);s+=sc[u];}
    for(u=0;u<T;u++)for(j=0;j<dh;j++)o[hd*dh+j]+=sc[u]/s*vv[u][hd*dh+j];}
   ao.push(lin(th,O["Wo"+l],O["bo"+l],o,d,d));}
  for(t=0;t<T;t++)for(j=0;j<d;j++)x[t][j]+=ao[t][j];
  for(t=0;t<T;t++){var h2=ln(th,x[t],O["g2"+l],O["h2"+l],d),f1=lin(th,O["W1"+l],O["c1"+l],h2,d,cfg.ffn);for(j=0;j<f1.length;j++)if(f1[j]<0)f1[j]=0;var f2=lin(th,O["W2"+l],O["c2"+l],f1,cfg.ffn,d);for(j=0;j<d;j++)x[t][j]+=f2[j];}}
 var out=[];for(t=1;t<T;t++){var z=th[O.bh];for(j=0;j<d;j++)z+=th[O.Wh+j]*x[t][j];out.push(z);}return out;}
function stateVec(Sim,s){var S=Sim.state(),v=new Float64Array(DS),i=0,a=Sim.hour()/24*2*Math.PI;
 NK.forEach(function(k){v[i++]=s.needs[k]/100;});v[i++]=Math.sin(a);v[i++]=Math.cos(a);
 TR.forEach(function(t){v[i++]=Sim.has(s,t)?1:0;});SK.forEach(function(k){v[i++]=s.skill[k]/10;});
 v[i++]=s.mood/100;v[i++]=clamp(S.houses[s.h].funds/1000,-1,2);return v;}
function candVec(Sim,s,c,idle){var v=new Float64Array(DF),i=0,a,o;
 if(idle){v[DF-1]=1;return v;}
 a=Sim.ACT[c.id];o=c.o;
 NK.forEach(function(k){v[i++]=clamp((a.fx[k]||0)*a.dur/100,-1,1);});
 ACTS.forEach(function(n){v[i++]=n===c.id?1:0;});
 v[i++]=clamp((Math.abs(o.x-s.px)+Math.abs(o.y-s.py))/60,0,2);v[i++]=s.lastAuto===c.id?1:0;v[i++]=(a.cost||0)/200;
 v[i++]=s.wants.some(function(w){return w.t==="skill"&&w.k===a.skill;})?1:0;return v;}
function candMatrix(Sim,s,cs){var m=cs.map(function(c){return candVec(Sim,s,c,false);});m.push(candVec(Sim,s,null,true));return m;}
function pick(cfg,th,Sim,s,cs){if(!cs.length)return null;var sc=forward(cfg,th,stateVec(Sim,s),candMatrix(Sim,s,cs)),b=0,i;
 for(i=1;i<sc.length;i++)if(sc[i]>sc[b])b=i;return b===cs.length?null:cs[b];}
return {CFG:CFG,DS:DS,DF:DF,off:off,init:init,forward:forward,stateVec:stateVec,candMatrix:candMatrix,pick:pick};
});
