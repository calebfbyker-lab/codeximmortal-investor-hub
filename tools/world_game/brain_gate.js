/* tools/world_game/brain_gate.js: the no-regression adoption gate for a trained Lots brain (and the v2 fitness it is trained on). Pure logic: no files, no sim, no randomness.
   WHY: the first brain passed a fitness-margin gate yet never completed a wish (0.00 against 5.53 for the utility AI over 32 seeds) and spent more time in critical need (0.0258 against 0.0166). A single score let it trade those away for mood.
   FITNESS v2 (per game): mood/100 + 0.01*friendship pairs + 0.03*wishes - 4*critical-need share - 0.02*stuck sims. Wishes now count three times as much as before, and critical need twice as much.
   THE GATE: the brain is adopted only if ALL of these hold over the same held-out seeds (at least 32 unless told otherwise): no rule violations; mood not more than 0.5 under the utility AI; critical need not more than 10% (+0.001) over it;
   wishes at least 80% of its wishes; friendship pairs at least 90% of its pairs; stuck sims no more than its; mean fitness-v2 margin at least +0.005; and the brain wins at least 60% of the seeds on fitness v2.
   evaluate() returns every check with its numbers, so a failed adoption says exactly what failed. Simulation only. Tests: node --test tools/world_game/brain_gate.test.js */
"use strict";
const W={pair:0.01,wish:0.03,crit:4,stuck:0.02},LIM={moodSlack:0.5,critRel:1.10,critAbs:0.001,wishFrac:0.8,pairFrac:0.9,margin:0.005,winFrac:0.6,minSeeds:32};
function fit2(r){return r.mood/100+W.pair*r.pairs+W.wish*r.wishes-W.crit*r.crit-W.stuck*r.stuck;}
function mean(a){return a.length?a.reduce((x,y)=>x+y,0)/a.length:0;}
function summarize(rows){const ok=rows.filter(r=>!r.bad),m=k=>mean(ok.map(r=>r[k]));
 return {n:ok.length,violations:rows.length-ok.length,mood:m("mood"),crit:m("crit"),pairs:m("pairs"),wishes:m("wishes"),stuck:m("stuck"),away:m("away"),f2:mean(ok.map(fit2))};}
function evaluate(uRows,bRows,opt){const L=Object.assign({},LIM,opt||{}),u=summarize(uRows),b=summarize(bRows),checks=[];let wins=0,of=0,i;
 for(i=0;i<Math.min(uRows.length,bRows.length);i++){if(uRows[i].bad||bRows[i].bad)continue;of++;if(fit2(bRows[i])>fit2(uRows[i]))wins++;}
 const add=(name,pass,detail)=>checks.push({name,pass:!!pass,detail});
 add("enough seeds",of>=L.minSeeds,of+" paired seeds, need "+L.minSeeds);
 add("no rule violations",b.violations===0,b.violations+" violations");
 add("mood not lower",b.mood>=u.mood-L.moodSlack,b.mood.toFixed(2)+" vs "+u.mood.toFixed(2));
 add("critical need not higher",b.crit<=u.crit*L.critRel+L.critAbs,b.crit.toFixed(4)+" vs "+u.crit.toFixed(4));
 add("wishes kept",b.wishes>=u.wishes*L.wishFrac,b.wishes.toFixed(2)+" vs "+u.wishes.toFixed(2));
 add("friendships kept",b.pairs>=u.pairs*L.pairFrac,b.pairs.toFixed(2)+" vs "+u.pairs.toFixed(2));
 add("no more stuck sims",b.stuck<=u.stuck,b.stuck.toFixed(2)+" vs "+u.stuck.toFixed(2));
 add("fitness margin",b.f2-u.f2>=L.margin,(b.f2-u.f2).toFixed(4)+", need "+L.margin);
 add("seed win rate",of>0&&wins/of>=L.winFrac,wins+"/"+of+", need "+Math.round(L.winFrac*100)+"%");
 return {adopt:checks.every(c=>c.pass),checks,utility:u,brain:b,wins,of,margin:b.f2-u.f2};}
function report(ev){return ev.checks.map(c=>(c.pass?"PASS ":"FAIL ")+c.name.padEnd(26)+c.detail).join("\n")+"\n"+(ev.adopt?"ADOPT":"do not adopt")+" (fitness-v2 utility "+ev.utility.f2.toFixed(4)+", brain "+ev.brain.f2.toFixed(4)+")";}
module.exports={W,LIM,fit2,summarize,evaluate,report};
