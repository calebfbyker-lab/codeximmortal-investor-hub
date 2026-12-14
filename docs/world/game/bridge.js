/* world/game/bridge.js: joins the Lots life sim (world/lots/sim.js) to the house kernel (world/game/kernel.js) so ONE crown race is decided, by the kernel, from what the sims actually do.
   Pure logic apart from install(): no DOM, no network, no storage, no randomness. Same Lots game + same kernel + same moodShare give the same result. Loads as window.LotsKernelBridge and with require() in Node.
   WHY: Lots (sim.js) scores seven households every week and hands out its own crown; the kernel scores seven houses every season and hands out another. They never talk. Here the kernel stays the single crown authority.
   TIME: a Lots week is 10,080 sim minutes and a kernel season is tune.seasonTicks kernel ticks (100), so one kernel tick is 10080 / seasonTicks sim minutes (100.8). The bridge steps the kernel to floor(Lots minutes / 100.8), so
   the kernel season boundary lands on the Lots week boundary. It needs a NEW kernel (tick 0) and a NEW Lots game (week 0), and it stops (fails closed) if anything else steps the kernel.
   WHAT LOTS GIVES THE KERNEL, once per week, just before the kernel's season tick (set as house.ext, removed right after the season; needs the one-line kernel hook in tools/world_game/patch_kernel_ext.js):
     cap   = average of the four skills (0 to 10) over the household's sims; the kernel adds 0.1 per certified item
     links = friendships at 20 or more, per sim; added to the kernel's own trade links
     earn  = wages earned that week, per sim (Lots resets its own counter at the week boundary, so the bridge accumulates it as it goes); replaces the kernel's own earnings figure
     mood  = average mood / 100; blended into the kernel's war-resilience part: res = (1 - moodShare) * res + moodShare * mood (moodShare 0.5 is a starting guess)
   WHAT THE KERNEL GIVES LOTS: each house's kingship score K goes into Lots' houses[i].K, the kernel's king becomes Lots' crown house, Lots' own crown log lines for that week are dropped, and one standings line is added to the Lots log.
   Things it does NOT do: it never touches canon, never commits, never changes steward actions, and does not move cash between the two games (Lots funds and kernel treasury stay separate).
   It adds nothing to either state except the temporary house.ext (keys: cap, links, earn, mood, moodShare). Bridge state lives in the bridge, not in either game.
   API: create({Sim, Kernel, ks, moodShare}) -> {check, after, report, standings, state}; install(root, {getKernel}) hooks it to the city when the address has ?game=on&bridge=on.
   Tests: node --test tools/world_game/bridge.test.js */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.LotsKernelBridge=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var WEEK=10080,SK=["logic","creativity","fitness","charisma"],LINK_MIN=20,MAX_NOTES=40;
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function r2(v){return Math.round(v*100)/100;}
function pairKey(a,b){return a<b?a+"|"+b:b+"|"+a;}
function create(o){
 o=o||{};
 var Sim=o.Sim,K=o.Kernel,ks=o.ks,ms,n,earn=[],last=[],i,st;
 if(!Sim||typeof Sim.state!=="function"||!Sim.CAST||!K||typeof K.step!=="function"||!ks||!Array.isArray(ks.houses)||!Array.isArray(ks.agents)||!ks.tune)return null;
 ms=o.moodShare===undefined?0.5:Number(o.moodShare);if(!isFinite(ms))ms=0.5;ms=clamp(ms,0,1);
 n=ks.houses.length;for(i=0;i<n;i++){earn.push(0);last.push(0);}
 st={stopped:null,lastTick:ks.tick,seasons:0,lastKing:null,notes:[]};
 function tickMin(){return WEEK/ks.tune.seasonTicks;}
 function note(t){st.notes.unshift(t);if(st.notes.length>MAX_NOTES)st.notes.pop();}
 function check(){
  var pb=[],S=Sim.state(),j;
  if(Sim.CAST.length!==n)pb.push("Lots has "+Sim.CAST.length+" households but the kernel has "+n+" houses");
  else for(j=0;j<n;j++)if(Sim.CAST[j].n!==ks.houses[j].name)pb.push("house "+j+": Lots says \""+Sim.CAST[j].n+"\", the kernel says \""+ks.houses[j].name+"\"");
  if(ks.tick!==0)pb.push("the kernel is at tick "+ks.tick+"; the bridge needs a new kernel (tick 0) so its seasons line up with Lots weeks");
  if(!(ks.tune.seasonTicks>=1))pb.push("the kernel has no seasonTicks setting");
  if(S.season!==0)pb.push("Lots is already in week "+S.season+"; start the bridge with a new Lots game");
  if(!S.sims||!S.sims.length)pb.push("Lots has no sims");
  return {ok:pb.length===0,problems:pb};}
 function inputs(h){
  var S=Sim.state(),mem=S.sims.filter(function(s){return s.h===h;}),cap=0,mood=0,lk=0;
  mem.forEach(function(s){var sum=0;SK.forEach(function(k){sum+=s.skill[k];});cap+=sum/SK.length;mood+=s.mood;
   S.sims.forEach(function(t){if(t.id===s.id)return;var r=S.rel[pairKey(s.id,t.id)];if(r&&r.f>=LINK_MIN)lk++;});});
  var m=Math.max(1,mem.length);
  return {cap:r2(clamp(cap/m,0,10)),links:r2(lk/m),earn:r2(earn[h]/m),mood:r2(clamp(mood/m/100,0,1)),moodShare:ms};}
 function collect(S){var j,cur;for(j=0;j<n;j++){cur=S.houses[j].earn;if(cur>last[j])earn[j]+=cur-last[j];last[j]=cur;}}
 function applyInputs(){var j;for(j=0;j<n;j++)ks.houses[j].ext=inputs(j);}
 function dropLotsCrownLog(S){var j;for(j=S.log.length-1;j>=0;j--)if(S.log[j].m>=S.min-1&&/crown/i.test(S.log[j].t))S.log.splice(j,1);}
 function standings(){
  var out=ks.houses.map(function(h,j){return {i:j,name:h.name,K:h.K,crown:ks.king.house===h.id};});
  return out.sort(function(a,b){return b.K-a.K||a.i-b.i;});}
 function settle(S){
  var j,idx,prev=st.lastKing,changed,top,line;
  for(j=0;j<n;j++){delete ks.houses[j].ext;S.houses[j].K=ks.houses[j].K;earn[j]=0;}
  if(ks.season!==S.season){st.stopped="season counters differ (kernel "+ks.season+", Lots "+S.season+")";return;}
  idx=Number(String(ks.king.house).slice(1));
  if(!(idx>=0&&idx<n)){st.stopped="the kernel has no king after the season";return;}
  changed=prev!==null&&prev!==idx;if(changed)S.crown.changes=(S.crown.changes||0)+1;
  S.crown.house=idx;S.crown.since=ks.king.since;S.crown.lead={h:null,n:0};st.lastKing=idx;st.seasons++;
  dropLotsCrownLog(S);
  top=standings().slice(0,3).map(function(x){return x.name+" "+x.K;}).join(", ");
  line="Week "+S.season+": "+ks.houses[idx].name+" holds the crown"+(changed?" (it passed from "+ks.houses[prev].name+")":"")+". Standings: "+top;
  S.log.unshift({m:S.min,t:line,toast:true});if(S.log.length>80)S.log.pop();note(line);}
 function report(){
  var S=Sim.state();
  return {ok:!st.stopped,stopped:st.stopped,kernelTick:ks.tick,lotsMinutes:Math.round(S.min*100)/100,tickMinutes:r2(tickMin()),seasons:st.seasons,moodShare:ms,
   crown:S.crown.house===null?null:S.houses[S.crown.house].n,standings:standings(),notes:st.notes.slice(0,5)};}
 function after(){
  if(st.stopped)return report();
  try{
   var S=Sim.state(),tm=tickMin(),target,guard=0,boundary;
   if(ks.tick!==st.lastTick){st.stopped="the kernel was stepped by something else";return report();}
   collect(S);
   target=Math.floor(S.min/tm+1e-9);
   if(ks.tick>target){st.stopped="the kernel clock is ahead of the Lots clock";return report();}
   while(ks.tick<target&&guard++<2000&&!st.stopped){
    boundary=(ks.tick+1)%ks.tune.seasonTicks===0;
    if(boundary)applyInputs();
    K.step(ks);st.lastTick=ks.tick;
    if(boundary)settle(S);}
  }catch(e){st.stopped="error: "+(e&&e.message?e.message:String(e));}
  return report();}
 return {check:check,after:after,report:report,standings:standings,inputs:inputs,state:function(){return {stopped:st.stopped,seasons:st.seasons,lastTick:st.lastTick,earn:earn.slice()};},moodShare:ms};}
function install(root,opts){
 root=root||(typeof window!=="undefined"?window:typeof self!=="undefined"?self:this);opts=opts||{};
 var search=(root.location&&root.location.search)||"";
 if(!/[?&]game=on\b/.test(search)||!/[?&]bridge=on\b/.test(search))return null;
 var api=root.CityAPI,k=typeof opts.getKernel==="function"?opts.getKernel():null,b,c;
 function warn(t){try{root.console.warn("bridge: "+t);}catch(e){}}
 if(!api||typeof api.onTick!=="function"){warn("no CityAPI tick hook; bridge off");return null;}
 if(!root.LotsSim||!k||!k.ks||!k.Kernel){warn("needs LotsSim and the kernel state from the panel (opts.getKernel); bridge off");return null;}
 b=create({Sim:root.LotsSim,Kernel:k.Kernel,ks:k.ks});if(!b){warn("could not create; bridge off");return null;}
 c=b.check();if(!c.ok){warn("not started: "+c.problems.join("; "));return null;}
 api.onTick("lots-kernel-bridge",function(){var r=b.after();if(!r.ok&&typeof api.off==="function"){warn("stopped: "+r.stopped);api.off("lots-kernel-bridge");}});
 root.LotsKernelBridgeInstance=b;try{root.console.info("bridge: on; one kernel tick per "+r2(WEEK/k.ks.tune.seasonTicks)+" sim minutes");}catch(e){}
 return b;}
return {create:create,install:install,WEEK:WEEK};
});
