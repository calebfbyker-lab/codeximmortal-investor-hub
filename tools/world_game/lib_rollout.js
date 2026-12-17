/* tools/world_game/lib_rollout.js: shared helpers for the league runner and the brain compressor. Node only, no dependencies, no network, no randomness except the seeded generator.
   rollout() plays one seeded Lots game headlessly and measures it. The fitness f is the same formula as tools/world_game/train_brain.js, so numbers from the league match the trainer.
   Extra measures: away (share of sim half-hours spent on a trip or errand), stuck (sims idle with nothing to do for 3 sim-hours or more) and ms (wall clock).
   Needs the sim hooks from tools/world_game/patch_sim_brain.js. Simulation only. */
"use strict";
const STUCK_STEPS=6,HOOKS=["setBrain","candidates","score","newGame","advance","state"];
function need(Sim){for(const f of HOOKS)if(typeof Sim[f]!=="function")throw new Error("sim.js is missing Sim."+f+"; run node tools/world_game/patch_sim_brain.js first");}
function mulberry(seed){let t=seed>>>0;return()=>{t=(t+0x6D2B79F5)>>>0;let r=Math.imul(t^(t>>>15),1|t);r=(r+Math.imul(r^(r>>>7),61|r))^r;return((r^(r>>>14))>>>0)/4294967296;};}
function mean(a){return a.length?a.reduce((x,y)=>x+y,0)/a.length:0;}
function stdev(a){if(a.length<2)return 0;const m=mean(a);return Math.sqrt(a.reduce((x,y)=>x+(y-m)*(y-m),0)/(a.length-1));}
function rollout(Sim,Brain,theta,seed,days,clock){
 Sim.newGame(seed);Sim.setBrain(theta?((s,cs)=>Brain.pick(Brain.CFG,theta,Sim,s,cs)):null);
 const S=Sim.state(),t0=clock?clock():0,idle={};let mood=0,n=0,crit=0,away=0,stuck=0,bad=null;
 for(let i=0;i<days*48&&!bad;i++){Sim.advance(30);
  for(const s of S.sims){
   if(!(s.mood>=0&&s.mood<=100)){bad="mood out of range";break;}
   mood+=s.mood;n++;let c=false;
   for(const k of Sim.NK){const v=s.needs[k];if(!(v>=0&&v<=100)){bad="need "+k+" out of range";break;}if(v<10)c=true;}
   if(bad)break;if(c)crit++;
   if(s.tr||s.errand||(s.chat&&s.chat.transit))away++;
   if(!s.act&&!s.chat&&!s.tr){idle[s.id]=(idle[s.id]||0)+1;if(idle[s.id]===STUCK_STEPS)stuck++;}else idle[s.id]=0;}}
 Sim.setBrain(null);
 if(bad)return {bad:1,why:bad};
 let pairs=0,pts=0;for(const k in S.rel)if(S.rel[k].f>=20)pairs++;for(const s of S.sims)pts+=s.pts||0;
 return {f:mood/n/100-2*crit/n+.01*pairs+.01*pts/50,mood:mood/n,crit:crit/n,pairs,wishes:pts/50,away:away/n,stuck,ms:clock?clock()-t0:0};}
function meanFit(Sim,Brain,theta,seeds,days){let t=0;for(const sd of seeds){const r=rollout(Sim,Brain,theta,sd,days);if(r.bad)return -1e9;t+=r.f;}return t/seeds.length;}
function loadTheta(Brain,j){if(!j||typeof j!=="object")return {why:"not an object"};if(j.version!==1)return {why:"unsupported version"};
 if(JSON.stringify(j.cfg)!==JSON.stringify(Brain.CFG))return {why:"config mismatch"};const n=Brain.off(Brain.CFG).total;
 if(!Array.isArray(j.theta)||j.theta.length!==n)return {why:"weight count mismatch"};
 for(let i=0;i<n;i++)if(typeof j.theta[i]!=="number"||!isFinite(j.theta[i]))return {why:"bad weight at "+i};
 return {theta:Float64Array.from(j.theta),adopt:j.adopt===true,eval:j.eval||null};}
module.exports={STUCK_STEPS,need,mulberry,mean,stdev,rollout,meanFit,loadTheta};
