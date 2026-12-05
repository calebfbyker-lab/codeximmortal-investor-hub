/* city-engine.js: the seeded simulation engine for the model city. Pure logic: no DOM, no network, no storage, no AI calls.
   It is the sandbox layer described in docs/DESIGN.md section 3. Everything it produces is synthetic and labeled evidence "simulation".
   Time never ends, but state is bounded: buildings cycle through propose, build, age, renovate and retire, and retired buildings
   become short text entries in a capped archive. Same seed + same tick + same policy always gives the same city.
   It never creates money, customers, revenue or the capabilities blocked by CI-068 (see FORBIDDEN). Buildings named from canon
   skip any entry whose vis is "private". Nothing is saved: the seed, tick and policy are carried by the address (see parseQuery).
   Not yet connected to the page. Tests: node --test tools/city_engine/ */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.CityEngine=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var VERSION=1,
 LIMITS={maxActive:24,maxAgentsPerDistrict:6,maxArchive:60,maxLog:120,maxTick:200000,buildTicks:6,ageTicks:40,ageJitter:20,renovateTicks:4,maxRenovations:2},
 FORBIDDEN=["brokerage","contract_execution","custody","customer_messaging","e_signature","email_send","exchange_order","live_connector","money_movement","payment","production_deploy","refund","trade_execution","wallet"],
 BANNED_KEY=/revenue|customer|price|payment|money|wallet|salary|profit/i;
function mix(a,b,c){var h=(a|0)^0x9e3779b9;h=Math.imul(h^(b|0),0x85ebca6b);h^=h>>>13;h=Math.imul(h^(c|0),0xc2b2ae35);h^=h>>>16;return h>>>0;}
function rnd(seed,tick,salt){var t=(mix(seed,tick,salt)+0x6D2B79F5)|0;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;}
function clamp(v,lo,hi,d){v=Number(v);if(!isFinite(v))return d;return v<lo?lo:v>hi?hi:v;}
function int(v,lo,hi,d){v=Math.floor(Number(v));if(!isFinite(v))return d;return v<lo?lo:v>hi?hi:v;}
function cleanCanon(list){var out=[],seen={},i,n;if(!Array.isArray(list))return out;
 for(i=0;i<list.length;i++){n=list[i];
  if(!n||typeof n.id!=="string"||typeof n.name!=="string"||!n.name||n.id.length>60||n.name.length>80)continue;
  if(n.vis==="private"||seen[n.id])continue;seen[n.id]=1;
  out.push({id:n.id,name:n.name,d:typeof n.d==="string"&&n.d.length<=30?n.d:"sandbox"});}
 return out;}
function create(opts){opts=opts||{};var p=opts.policy||{};
 return {v:VERSION,seed:int(opts.seed,0,2147483647,1),tick:0,
  policy:{growth:Math.round(clamp(p.growth,0,1,.5)*100)/100,caution:Math.round(clamp(p.caution,0,1,.3)*100)/100},
  canon:cleanCanon(opts.canon),next:1,b:[],archive:[],log:[]};}
function log(s,type,id,cause){s.log.push({tick:s.tick,type:type,id:id,cause:cause});if(s.log.length>LIMITS.maxLog)s.log.splice(0,s.log.length-LIMITS.maxLog);}
function archive(s,b,cause){s.archive.push({id:b.id,name:b.name,canon:b.canon,d:b.d,born:b.born,retired:s.tick,note:"Simulated building retired: "+cause+"."});
 if(s.archive.length>LIMITS.maxArchive)s.archive.splice(0,s.archive.length-LIMITS.maxArchive);}
function retire(s,b,cause){var i=s.b.indexOf(b);if(i>=0)s.b.splice(i,1);archive(s,b,cause);log(s,"retire",b.id,cause);}
function agentsIn(s,d,except){var k,t=0;for(k=0;k<s.b.length;k++)if(s.b[k].d===d&&s.b[k]!==except&&(s.b[k].phase==="active"||s.b[k].phase==="renovating"))t+=s.b[k].agents;return t;}
function oldest(s){var best=null,k,b;for(k=0;k<s.b.length;k++){b=s.b[k];
 if(!best||b.born<best.born||(b.born===best.born&&(b.links.length<best.links.length||(b.links.length===best.links.length&&b.id<best.id))))best=b;}return best;}
function propose(s){var g=s.policy.growth,seq=s.next,c,canon,parent,cands,k,b;
 if(!s.canon.length||rnd(s.seed,s.tick,1)>=g*.6)return;
 canon=s.canon[Math.floor(rnd(s.seed,s.tick,2)*s.canon.length)];
 log(s,"propose","sim-"+seq,"growth policy "+g+" and canon idea "+canon.id);
 s.next++;
 if(rnd(s.seed,s.tick,3)<s.policy.caution*.8){log(s,"reject","sim-"+seq,"caution policy "+s.policy.caution);return;}
 if(s.b.length>=LIMITS.maxActive){var o=oldest(s);if(o)retire(s,o,"city at its cap of "+LIMITS.maxActive+" buildings");}
 cands=[];for(k=0;k<s.b.length;k++)if(s.b[k].d===canon.d&&s.b[k].phase==="active")cands.push(s.b[k]);
 parent=cands.length&&rnd(s.seed,s.tick,4)<.5?cands[Math.floor(rnd(s.seed,s.tick,5)*cands.length)]:null;
 b={id:"sim-"+seq,canon:canon.id,name:canon.name+" (simulated annex "+seq+")",d:canon.d,phase:"building",born:s.tick,at:s.tick,reno:0,
  life:LIMITS.ageTicks+Math.floor(rnd(s.seed,s.tick,7)*LIMITS.ageJitter),agents:0,
  links:[parent?{type:"sim",id:parent.id}:{type:"canon",id:canon.id}],ev:"simulation",synthetic:true};
 s.b.push(b);log(s,"start",b.id,parent?"grown from "+parent.id:"named from canon "+canon.id);}
function advance(s){var k,b,room,want;
 for(k=s.b.length-1;k>=0;k--){b=s.b[k];
  if(b.phase==="building"&&s.tick-b.at>=LIMITS.buildTicks){
   room=LIMITS.maxAgentsPerDistrict-agentsIn(s,b.d,b);want=1+Math.floor(rnd(s.seed,s.tick,6+16*b.born)*3);
   b.agents=Math.max(0,Math.min(want,room));b.phase="active";b.at=s.tick;log(s,"complete",b.id,"build time of "+LIMITS.buildTicks+" ticks elapsed");}
  else if(b.phase==="active"&&s.tick-b.at>=b.life){
   if(b.reno<LIMITS.maxRenovations&&rnd(s.seed,s.tick,8+16*b.born)<.5){b.phase="renovating";b.at=s.tick;log(s,"renovate",b.id,"aged "+b.life+" ticks");}
   else retire(s,b,"reached the end of its life");}
  else if(b.phase==="renovating"&&s.tick-b.at>=LIMITS.renovateTicks){b.phase="active";b.reno++;b.at=s.tick;log(s,"complete",b.id,"renovation finished");}}}
function step(s){s.tick++;advance(s);propose(s);return s;}
function runTo(opts,tick){var s=create(opts),n=int(tick,0,LIMITS.maxTick,0),i;for(i=0;i<n;i++)step(s);return s;}
function snapshot(s){return JSON.parse(JSON.stringify(s));}
function digest(s){var str=JSON.stringify(s),h=2166136261,i;for(i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16);}
function summary(s){var out={tick:s.tick,total:s.b.length,archived:s.archive.length,phases:{building:0,active:0,renovating:0},districts:{},agents:0},k,b;
 for(k=0;k<s.b.length;k++){b=s.b[k];out.phases[b.phase]++;out.districts[b.d]=(out.districts[b.d]||0)+1;out.agents+=b.agents;}return out;}
function problems(s){var out=[],k,key,str=JSON.stringify(s),f;
 for(k=0;k<FORBIDDEN.length;k++){f=FORBIDDEN[k];if(str.indexOf('"'+f+'"')>=0)out.push("forbidden capability "+f);}
 (function walk(o){if(o&&typeof o==="object")for(key in o){if(BANNED_KEY.test(key))out.push("banned key "+key);walk(o[key]);}})(s);
 for(k=0;k<s.b.length;k++)if(s.b[k].ev!=="simulation"||s.b[k].synthetic!==true)out.push("unlabeled building "+s.b[k].id);
 if(s.b.length>LIMITS.maxActive)out.push("over the building cap");
 return out;}
function parseQuery(q){var o={seed:1,tick:0,growth:.5,caution:.3},m;q=String(q||"");
 function get(k){m=new RegExp("[?&]"+k+"=([^&]*)").exec(q);return m?m[1]:null;}
 if(get("seed")!==null&&/^\d{1,10}$/.test(m[1]))o.seed=int(m[1],0,2147483647,1);
 if(get("tick")!==null&&/^\d{1,7}$/.test(m[1]))o.tick=int(m[1],0,LIMITS.maxTick,0);
 if(get("growth")!==null&&/^(0(\.\d{1,2})?|1(\.0{1,2})?)$/.test(m[1]))o.growth=clamp(m[1],0,1,.5);
 if(get("caution")!==null&&/^(0(\.\d{1,2})?|1(\.0{1,2})?)$/.test(m[1]))o.caution=clamp(m[1],0,1,.3);
 return o;}
function toQuery(o){return "seed="+int(o.seed,0,2147483647,1)+"&tick="+int(o.tick,0,LIMITS.maxTick,0)+"&growth="+clamp(o.growth,0,1,.5)+"&caution="+clamp(o.caution,0,1,.3);}
return {VERSION:VERSION,LIMITS:LIMITS,FORBIDDEN:FORBIDDEN,create:create,step:step,runTo:runTo,snapshot:snapshot,digest:digest,summary:summary,problems:problems,parseQuery:parseQuery,toQuery:toQuery,rnd:rnd};
});
