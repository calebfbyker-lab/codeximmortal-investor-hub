/* city-style.js: visual polish layer for the 3D city. Load it after city-motion-fix.js and before city-upgrade.js.
   It wraps fetch("city.js") like the other layers and makes four display-only changes:
   1) colour grading at the end of the main shader: a little more saturation and a soft contrast curve;
   2) low-level haze, so far buildings sit in the air instead of ending at a hard edge;
   3) a soft warm glow along the sky horizon;
   4) a stone plinth, a second step, four lamp posts and two planters under every building that is not "specified".
      Unverified buildings get a plain concrete plinth with no lamps or planters.
   None of this changes an evidence label, a building's shape class, or any text. Add ?style=off to the page address to switch it off.
   Each change is applied only if its anchor text appears exactly once. Otherwise it logs a warning that starts with "city style: skipped" and that change is left out. */
(function(){
"use strict";
if(/[?&]style=off\b/.test(location.search))return;
var of=window.fetch;if(!of)return;
function one(s,a,b,nm){var i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0){console.warn("city style: skipped "+nm);return s;}return s.slice(0,i)+b+s.slice(i+a.length);}
var BLD=[
"if(!ghost){var sr=rnd(n.seed+404),pw=n.w/2+1,pd=n.d3/2+1;",
"box(T,x,0,z,n.w+2,.18,n.d3+2,unv?CONC:PAVE,[3,1,0,fade]);",
"box(T,x,.18,z,n.w+1,.1,n.d3+1,unv?CONC:SAND2,[1,n.seed,0,fade]);",
"if(!unv){[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(s){var lx=x+s[0]*(pw-.3),lz=z+s[1]*(pd-.3);box(T,lx,.28,lz,.14,2.4,.14,[.25,.25,.3],[1,0,0,fade]);box(T,lx,2.68,lz,.4,.14,.4,[1,.95,.8],[2,0,0,0]);});",
"[-1,1].forEach(function(s){var px=x+s[0]*(pw-.7);box(T,px,.28,z,.8,.4,1.6,SAND2,[1,n.seed,0,fade]);box(T,px,.68,z,.64,.5,1.4,FOL,[9,sr(),0,fade]);});}}"
].join("");
function patch(src){
 src=one(src,"col=pow(clamp(col,0.,1.),vec3(.62));gl_FragColor=vec4(col,alpha);}","col=pow(clamp(col,0.,1.),vec3(.62));float lm=dot(col,vec3(.299,.587,.114));col=clamp(mix(vec3(lm),col,1.1),0.,1.);col=mix(col,col*col*(3.-2.*col),.35);gl_FragColor=vec4(col,alpha);}","grading");
 src=one(src,"float fg=1.-exp(-dist*.0042);","float fg=1.-exp(-dist*.0042);fg=max(fg,.3*exp(-max(vP.y,0.)*.045)*smoothstep(40.,150.,dist));","haze");
 src=one(src,"if(h<0.)c=hor*.95;","if(h<0.)c=hor*.95;c=mix(c,vec3(.97,.92,.82),exp(-abs(h)*16.)*.3);","horizon");
 var A="if(!ghost&&!unv){var top2=n.top-1.2;box(T,x,top2,z,.1,.1,.1,acc,[2,0,0,0]);}";
 src=one(src,A,A+BLD,"plinths");
 return src;}
window.fetch=function(u,o){
 if(u==="city.js"){return of.call(this,u,o).then(function(r){if(!r.ok)return r;return r.text().then(function(t){var out;
  try{out=patch(t);new Function(out);}catch(e){console.warn("city style: skipped all, "+e.message);out=t;}
  return new Response(out,{status:200,headers:{"Content-Type":"text/javascript"}});});});}
 return of.apply(this,arguments);};
})();
