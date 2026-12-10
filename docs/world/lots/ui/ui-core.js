/* world/lots/ui/ui-core.js: pure, DOM-free logic for the Lots game UI (spec: design/GAME-UI-SPEC.md). Loads as window.LotsUI and with require() in Node.
   HUD:      the element registry (tiers P persistent, C contextual, A ambient, D on-demand), visibility rules, a layout solver and validation.
   MENUS:    radial layout with edge clamping and grid fallback, pointer and key picking, grid layout and arrow-key navigation.
   FEEDBACK: a per-control state machine (idle, hover, pressed, pending, success, rejected, disabled) that maps each state to an animation, duration and sound cue,
             with a reduced-motion mapping. A DOM layer reads view() and applies classes; nothing here touches the page.
   COLOR:    contrast ratio helper used by the tests to check the design tokens.
   No network, eval, storage or DOM access. */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.LotsUI=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var MARGIN=12,TOP=56,CENTER=.4,MAX_PERSISTENT=5,COMPACT_BELOW=1024;
var ANCHORS=["top-left","top-center","top-right","left-rail","bottom-left","bottom-after-card","bottom-right","top-center-below","right-edge","center-modal","top-left-after-rail"];
var ELEMENTS=[
 {id:"clock",tier:"P",anchor:"top-left",w:264,h:56,label:"Clock and speed"},
 {id:"badge",tier:"P",anchor:"top-center",w:168,h:24,label:"Simulation badge"},
 {id:"score",tier:"P",anchor:"top-right",w:248,h:56,label:"Crown and household score"},
 {id:"rail",tier:"P",anchor:"left-rail",w:84,h:284,label:"Sim portrait rail"},
 {id:"camera",tier:"P",anchor:"bottom-right",w:120,h:40,label:"Camera chips"},
 {id:"simcard",tier:"C",anchor:"bottom-left",w:288,h:196,compact:{w:220,h:72},show:"selection",label:"Selected sim card"},
 {id:"ctxbar",tier:"C",anchor:"bottom-after-card",w:400,h:64,show:"selection",label:"Context bar"},
 {id:"toasts",tier:"A",anchor:"top-center-below",w:320,h:120,show:"toast",label:"Event toasts"},
 {id:"build",tier:"D",anchor:"right-edge",w:320,show:"panel:build",label:"Build drawer"},
 {id:"details",tier:"D",anchor:"right-edge",w:320,show:"panel:details",label:"Sim details"},
 {id:"diag",tier:"D",anchor:"top-left-after-rail",w:240,h:64,show:"diag",label:"Diagnostics"},
 {id:"settings",tier:"D",anchor:"center-modal",w:420,h:360,show:"panel:settings",label:"Settings and help"}];
function visible(e,s){s=s||{};var r=e.show;if(!r)return true;if(r==="selection")return !!s.selected;if(r==="toast")return (s.toasts|0)>0;if(r==="diag")return !!s.diag;
 if(r.indexOf("panel:")===0)return s.panel===r.slice(6);return false;}
function intersects(a,b){return a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;}
function centerZone(vw,vh){var w=vw*CENTER,h=vh*CENTER;return {x:(vw-w)/2,y:(vh-h)/2,w:w,h:h};}
function validate(list){list=list||ELEMENTS;var out=[],ids={},p=0;
 list.forEach(function(e){if(ids[e.id])out.push("duplicate id "+e.id);ids[e.id]=1;if(ANCHORS.indexOf(e.anchor)<0)out.push("unknown anchor "+e.anchor+" on "+e.id);
  if("PCAD".indexOf(e.tier)<0)out.push("bad tier on "+e.id);if(e.tier==="P")p++;if(e.tier!=="P"&&!e.show)out.push(e.id+" is not persistent but has no show rule");});
 if(p>MAX_PERSISTENT)out.push("persistent core has "+p+" elements, the limit is "+MAX_PERSISTENT);return out;}
function layout(vw,vh,state){var compact=vw<COMPACT_BELOW,rects={},M=MARGIN,card=null;
 ELEMENTS.forEach(function(e){if(!visible(e,state))return;var w=e.w,h=e.h,x=0,y=0;if(compact&&e.compact){w=e.compact.w;h=e.compact.h;}
  switch(e.anchor){
   case "top-left":x=M;y=M;break;case "top-center":x=(vw-w)/2;y=M;break;case "top-right":x=vw-M-w;y=M;break;
   case "left-rail":x=M;y=M+TOP+M;break;case "bottom-left":x=M;y=vh-M-h;break;
   case "bottom-after-card":x=card?card.x+card.w+M:M;y=vh-M-h;w=Math.min(w,vw-M-x);break;
   case "bottom-right":x=vw-M-w;y=vh-M-h;break;case "top-center-below":x=(vw-w)/2;y=M+24+8;break;
   case "right-edge":w=Math.min(w,vw-2*M);x=vw-M-w;y=M+TOP+M;h=Math.max(0,vh-(M+TOP+M)-84);break;
   case "top-left-after-rail":x=M+84+8;y=M+TOP+M;break;
   case "center-modal":x=(vw-w)/2;y=(vh-h)/2;break;}
  rects[e.id]={x:x,y:y,w:w,h:h,tier:e.tier};if(e.id==="simcard")card=rects[e.id];});
 return {mode:compact?"compact":"full",rects:rects};}
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function radial(n,o){o=o||{};var r=o.radius||84,size=o.size||44,m=o.margin||MARGIN,vw=o.vw,vh=o.vh,max=o.maxItems||8,need=r+size/2+m,count=Math.min(n,max),cx,cy,i,items=[];
 if(!(n>0))return {mode:"none",count:0,items:[]};
 if(vw<2*need||vh<2*need)return {mode:"grid",count:n};
 cx=clamp(o.cx,need,vw-need);cy=clamp(o.cy,need,vh-need);
 for(i=0;i<count;i++){var a=(-90+360*i/count)*Math.PI/180;items.push({i:i,x:cx+r*Math.cos(a),y:cy+r*Math.sin(a),more:n>max&&i===count-1});}
 return {mode:"radial",center:{x:cx,y:cy},radius:r,size:size,count:count,total:n,overflowFrom:n>max?count-1:-1,clamped:cx!==o.cx||cy!==o.cy,items:items};}
function pick(lay,px,py){if(!lay||lay.mode!=="radial")return -1;var dx=px-lay.center.x,dy=py-lay.center.y,d=Math.sqrt(dx*dx+dy*dy);
 if(d<24||d>lay.radius+lay.size*1.5)return -1;var s=360/lay.count,ang=(Math.atan2(dy,dx)*180/Math.PI+90+360)%360;return Math.round(ang/s)%lay.count;}
function keyIndex(key,count){var k=parseInt(key,10);return k>=1&&k<=8&&k<=count?k-1:-1;}
function grid(n,o){o=o||{};var tile=o.tile||64,gap=o.gap||8,maxW=o.maxW||320,cols=Math.max(1,Math.min(n,Math.floor((maxW+gap)/(tile+gap)))),cells=[],i;
 for(i=0;i<n;i++)cells.push({i:i,x:(i%cols)*(tile+gap),y:Math.floor(i/cols)*(tile+gap),w:tile,h:tile});
 return {cols:cols,rows:Math.ceil(n/cols),w:cols*tile+(cols-1)*gap,h:Math.ceil(n/cols)*(tile+gap)-gap,cells:cells};}
function navigate(index,key,cols,count){var d={ArrowRight:1,ArrowLeft:-1,ArrowDown:cols,ArrowUp:-cols}[key];if(d===undefined)return index;
 if((key==="ArrowRight"&&index%cols===cols-1)||(key==="ArrowLeft"&&index%cols===0))return index;var n=index+d;return n<0||n>=count?index:n;}
var SPEC={idle:{anim:"none",dur:0,sound:null},hover:{anim:"lift",dur:120,sound:null},pressed:{anim:"press",dur:80,sound:"tick"},pending:{anim:"progress",dur:0,sound:null,spinnerAfter:400},
success:{anim:"pulse",dur:200,sound:"ok",hold:600},rejected:{anim:"shake",dur:240,sound:"no",hold:900},disabled:{anim:"dim",dur:0,sound:null}};
var REDUCED={none:"none",lift:"tint",press:"tint",progress:"dots",pulse:"tint",shake:"flash",dim:"dim"};
function createFeedback(o){o=o||{};var reduced=!!o.reducedMotion,now=o.now||function(){return Date.now();},state=o.disabled?"disabled":"idle",since=now(),inside=false,reason=null,disabled=!!o.disabled;
 function go(s,r){state=s;since=now();reason=r||null;}
 function rest(){return disabled?"disabled":inside?"hover":"idle";}
 function send(ev,p){p=p||{};
  if(ev==="pointerenter"){inside=true;if(state==="idle")go("hover");return state;}
  if(ev==="pointerleave"){inside=false;if(state==="hover"||state==="pressed")go("idle");return state;}
  if(ev==="disable"){disabled=true;if(state!=="rejected")go("disabled");return state;}
  if(ev==="enable"){disabled=false;if(state==="disabled")go(inside?"hover":"idle");return state;}
  if(state==="disabled"){if(ev==="pointerdown")go("rejected",p.reason||"Unavailable");return state;}
  if((state==="idle"||state==="hover")&&(ev==="pointerdown"||ev==="activate")){go("pressed");return state;}
  if(state==="pressed"){if(ev==="release")go("pending");else if(ev==="resolve")go("success");else if(ev==="reject")go("rejected",p.reason||"Not now");return state;}
  if(state==="pending"){if(ev==="resolve")go("success");else if(ev==="reject")go("rejected",p.reason||"Not now");else if(ev==="cancel")go(rest());return state;}
  return state;}
 function tick(t){var s=SPEC[state];if(s.hold&&t-since>=s.hold)go(rest());return state;}
 function view(t){var s=SPEC[state],anim=reduced?REDUCED[s.anim]:s.anim,dur=reduced?Math.min(s.dur,80):s.dur;t=t===undefined?now():t;
  return {state:state,anim:anim,dur:dur,sound:s.sound,reason:reason,spinner:state==="pending"&&s.spinnerAfter!==undefined&&t-since>=s.spinnerAfter,ariaBusy:state==="pending",ariaDisabled:state==="disabled"};}
 return {send:send,tick:tick,view:view,state:function(){return state;}};}
function lum(hex){var n=parseInt(String(hex).replace("#",""),16),c=[(n>>16)&255,(n>>8)&255,n&255].map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);});return .2126*c[0]+.7152*c[1]+.0722*c[2];}
function contrast(a,b){var la=lum(a),lb=lum(b),hi=Math.max(la,lb),lo=Math.min(la,lb);return (hi+.05)/(lo+.05);}
return {MARGIN:MARGIN,MAX_PERSISTENT:MAX_PERSISTENT,ELEMENTS:ELEMENTS,SPEC:SPEC,REDUCED:REDUCED,visible:visible,validate:validate,layout:layout,centerZone:centerZone,intersects:intersects,
 radial:radial,pick:pick,keyIndex:keyIndex,grid:grid,navigate:navigate,createFeedback:createFeedback,contrast:contrast};
});
