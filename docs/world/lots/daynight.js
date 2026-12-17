/* world/lots/daynight.js: the day/night cycle for the World v2 renderer. Pure curves, no randomness: one number, the time of day, decides the sun and the haze.
   WHAT IT MOVES: sun direction (drives the surface shader's light and shadows, and the sky shader's sun disk) and fog color (drives the sky's horizon, the haze on distant buildings and the clear color). Nothing else: geometry, materials and the camera are untouched.
   THE CURVES: sunrise at f=.25, noon at f=.5, sunset at f=.75. The sun travels east to west; at noon the fog is exactly the renderer's own default [.78,.87,.96], so a page that never installs this module looks exactly as before. At the horizon the haze goes warm; at night it goes dark blue and the sun sits below the horizon, so the surface shader's diffuse term falls to zero and only ambient light remains.
   WHERE IT RUNS: install() registers one CityAPI frame hook (the v2 api of world/cityapi.js) that writes window.WorldLotsEnv each frame; the patched world/renderer.js picks it up in draw(). It loads only with ?world=on (the World v2 preview), and daynight=off turns it off.
   THE CLOCK: by default the day advances on the frame time (c.tm seconds), one full day every cycleSec seconds (default 240, about four minutes, so the cycle is visible); pass {clock:function(c){return hours;}} to bind it to the simulation's clock instead.
   Loads as window.LotsDayNight and with require() in Node. Tests: node --test tools/world_game/daynight.test.js */
(function(root,factory){var a=factory();if(typeof module==="object"&&module.exports)module.exports=a;else root.LotsDayNight=a;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var DAY=[.78,.87,.96],NIGHT=[.06,.08,.15],DAWN=[.93,.58,.42];
function smooth(a,b,x){x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x);}
function env(f){f=((f%1)+1)%1;
 var th=2*Math.PI*(f-.25),e=Math.sin(th),h=Math.cos(th);
 var su=[h,e,.42],L=Math.sqrt(su[0]*su[0]+su[1]*su[1]+su[2]*su[2])||1;
 su=[su[0]/L,su[1]/L,su[2]/L];
 var dl=smooth(-.12,.18,e),warm=Math.max(0,1-Math.abs(e)/.16),fog=[0,0,0],i,v;
 for(i=0;i<3;i++){v=NIGHT[i]+(DAY[i]-NIGHT[i])*dl;fog[i]=v+(DAWN[i]-v)*warm*.7;}
 return {sun:su,fog:fog,night:1-dl,f:f};}
function ofHours(h){return ((h%24)+24)%24/24;}
function enabled(search){var s=String(search||"");return /[?&]world=on\b/.test(s)&&!/[?&]daynight=off\b/.test(s);}
function install(root,opt){root=root||(typeof window!=="undefined"?window:self);opt=opt||{};
 if(!enabled(root.location&&root.location.search))return null;
 var api=root.CityAPI;
 if(!api||typeof api.onFrame!=="function")return null;
 var clock=typeof opt.clock==="function"?opt.clock:null,cycle=opt.cycleSec>0?opt.cycleSec:240,phase=opt.phase===undefined?.35:opt.phase;
 api.onFrame("lots-daynight",function(c){var hours=null,f;
  if(clock){try{hours=clock(c);}catch(e){hours=null;}}
  f=clock?(hours==null||!isFinite(hours)?null:ofHours(hours)):(((c&&c.tm)||0)/cycle+phase)%1;
  if(f==null||!isFinite(f))return;
  var e=env(f);root.WorldLotsEnv={sun:e.sun,fog:e.fog};});
 return true;}
return {DAY:DAY,NIGHT:NIGHT,DAWN:DAWN,env:env,ofHours:ofHours,enabled:enabled,install:install};
});
