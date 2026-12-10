/* world/game/persist.js: opt-in save of the game in this browser only. Nothing is sent anywhere.
   It saves the seed, the tuning, a checksum of the registry, the tick, and the list of steward actions with the tick of each (a few KB).
   Loading replays that list into a fresh game, so the kernel's internal layout is never stored. A save is refused if the seed, tuning or registry differ,
   if the checksum fails, if the replay disagrees with the kernel, or if the kernel's rule check (problems) is not empty.
   This is the only game file that touches browser storage; the checksum catches accidental damage only, since anyone can edit their own browser storage.
   Used by panel.js when this file is loaded first; without it the panel stores nothing. Tests: node --test "tools/world_game/*.test.js" */
(function(root,factory){"use strict";var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.WorldGamePersist=api;})(typeof window!=="undefined"?window:null,function(){
"use strict";
var KEY="codeximmortal.game.save.v1",VERSION=1,MAX_CHARS=200000,MAX_ACTIONS=2000,MAX_TICKS=60000;
function sum(str){var h1=0xdeadbeef,h2=0x41c6ce57,i,ch;
 for(i=0;i<str.length;i++){ch=str.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677);}
 h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
 h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
 return (4294967296*(2097151&h2)+(h1>>>0)).toString(16);}
function defaultStore(){try{if(typeof window!=="undefined"&&window.localStorage)return window.localStorage;}catch(e){}return null;}
function isInt(n){return typeof n==="number"&&isFinite(n)&&Math.floor(n)===n&&n>=0;}
function session(o){
 var G=o.game,store=o.store!==undefined?o.store:defaultStore(),key=o.key||KEY,log=[],overflow=false,tune=o.tune||{},reg=sum(JSON.stringify(o.registry===undefined?null:o.registry));
 function note(s,a){if(log.length>=MAX_ACTIONS){overflow=true;return false;}try{log.push([s.tick,JSON.parse(JSON.stringify(a))]);return true;}catch(e){overflow=true;return false;}}
 function has(){try{return !!store&&store.getItem(key)!==null;}catch(e){return false;}}
 function forget(){try{if(store)store.removeItem(key);}catch(e){}}
 function clear(){forget();log=[];overflow=false;}
 function save(s){
  if(!store)return {ok:false,reason:"browser storage is not available"};
  if(overflow)return {ok:false,reason:"too many steward actions to save"};
  if(!isInt(s.tick)||s.tick>MAX_TICKS)return {ok:false,reason:"the game is too long to save"};
  var d=JSON.stringify({v:VERSION,seed:o.seed,tune:tune,reg:reg,tick:s.tick,log:log}),out=JSON.stringify({d:d,c:sum(d)});
  if(out.length>MAX_CHARS)return {ok:false,reason:"the save would be too large"};
  try{store.setItem(key,out);}catch(e){return {ok:false,reason:(e&&e.name==="QuotaExceededError")?"browser storage is full":"the browser refused to store it"};}
  return {ok:true,tick:s.tick,chars:out.length};}
 function fail(reason){return {ok:false,reason:reason};}
 function load(){
  var raw,outer,b,s,i,r,p,k;
  if(!store)return fail("browser storage is not available");
  try{raw=store.getItem(key);}catch(e){return fail("browser storage could not be read");}
  if(raw===null)return fail("no saved game");
  if(typeof raw!=="string"||raw.length>MAX_CHARS)return fail("the saved game is damaged");
  try{outer=JSON.parse(raw);}catch(e){return fail("the saved game is damaged");}
  if(!outer||typeof outer.d!=="string"||outer.c!==sum(outer.d))return fail("the saved game is damaged");
  try{b=JSON.parse(outer.d);}catch(e){return fail("the saved game is damaged");}
  if(!b||b.v!==VERSION)return fail("the saved game is from another version");
  if(b.seed!==o.seed)return fail("the saved game used seed "+b.seed);
  if(b.reg!==reg)return fail("the agent registry has changed since it was saved");
  if(JSON.stringify(b.tune)!==JSON.stringify(tune))return fail("the tuning has changed since it was saved");
  if(!isInt(b.tick)||b.tick>MAX_TICKS||!Array.isArray(b.log)||b.log.length>MAX_ACTIONS)return fail("the saved game is damaged");
  p=0;for(k=0;k<b.log.length;k++){r=b.log[k];if(!Array.isArray(r)||r.length!==2||!isInt(r[0])||r[0]>b.tick||r[0]<p||!r[1]||typeof r[1]!=="object"||typeof r[1].type!=="string")return fail("the saved game is damaged");p=r[0];}
  try{
   s=G.create({seed:o.seed,registry:o.registry,tune:o.tune});i=0;
   for(;;){
    while(i<b.log.length&&b.log[i][0]===s.tick){r=G.act(s,b.log[i][1]);if(r&&r.ok===false)return fail("replay disagreed with the game rules");i++;}
    if(s.tick>=b.tick)break;
    G.step(s);}
   if(i<b.log.length)return fail("replay disagreed with the game rules");
   p=G.problems(s);if(p&&p.length)return fail("the rule check failed after loading: "+p[0]);
  }catch(e){return fail("replay failed: "+(e&&e.message?e.message:"error"));}
  log=b.log;overflow=false;
  return {ok:true,state:s,tick:b.tick};}
 return {note:note,save:save,load:load,has:has,forget:forget,clear:clear};}
return {session:session,sum:sum,KEY:KEY,VERSION:VERSION,MAX_ACTIONS:MAX_ACTIONS,MAX_TICKS:MAX_TICKS};
});
