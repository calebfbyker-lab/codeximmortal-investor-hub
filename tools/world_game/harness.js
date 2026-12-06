"use strict";
/* Balance harness: runs many seeded games with the steward bot and prints how the seven houses fare.
   Usage: node tools/world_game/harness.js [seeds=30] [seasons=30] [tune=key:value,...] */
const G=require("../../docs/world/game/kernel.js"),T=require("../../docs/world/game/tuning.js"),REG=require("../../docs/crx-agents.json");
const seeds=Number(process.argv[2])||30,seasons=Number(process.argv[3])||30,tune=T.parse("?tune="+(process.argv[4]||""));
const crown=new Array(7).fill(0),acc={wars:0,deaths:0,trades:0,cert:0,rej:0,esc:0,kings:0,fault:0};let sup10=0,supEnd=0,gini=0,bad=0;
const sum=s=>s.houses.reduce((x,h)=>x+h.treasury,0)+s.agents.reduce((x,a)=>x+a.cash,0);
for(let seed=1;seed<=seeds;seed++){
  const s=G.create({seed:seed,registry:REG,tune:tune});let last=null,changes=0;
  for(let t=0;t<seasons*s.tune.seasonTicks;t++){G.step(s);G.bot(s);if(s.tick===10*s.tune.seasonTicks)sup10+=sum(s);if(s.tick%s.tune.seasonTicks===0){if(last!==null&&s.king.house!==last)changes++;last=s.king.house;}}
  s.houses.forEach((h,i)=>crown[i]+=h.crowned);acc.wars+=s.stats.wars;acc.deaths+=s.stats.deaths;acc.trades+=s.stats.trades;acc.cert+=s.stats.certified;acc.rej+=s.stats.rejected;acc.esc+=s.stats.escalations;acc.kings+=changes;
  supEnd+=sum(s);const v=s.houses.map(h=>h.treasury).sort((a,b)=>a-b),n=v.length,tot=v.reduce((x,y)=>x+y,0)||1;let g=0;v.forEach((x,i)=>g+=(2*(i+1)-n-1)*x);gini+=g/(n*tot);bad+=G.problems(s).length;
}
const totalCrown=crown.reduce((x,y)=>x+y,0);
console.log("seeds",seeds,"seasons",seasons,"tune",process.argv[4]||"(defaults)");
console.log("crown share by house:",crown.map((c,i)=>"H"+i+" "+(100*c/totalCrown).toFixed(1)+"%").join("  "));
console.log("max crown share:",(100*Math.max.apply(null,crown)/totalCrown).toFixed(1)+"%","| crown changes per game:",(acc.kings/seeds).toFixed(2));
console.log("per game: wars",(acc.wars/seeds).toFixed(1),"deaths",(acc.deaths/seeds).toFixed(1),"trades",(acc.trades/seeds).toFixed(1),"certified",(acc.cert/seeds).toFixed(1),"rejected",(acc.rej/seeds).toFixed(1),"escalation cards",(acc.esc/seeds).toFixed(1));
console.log("Codex cash supply: season 10 avg",(sup10/seeds).toFixed(0),"-> end avg",(supEnd/seeds).toFixed(0),"| treasury gini",(gini/seeds).toFixed(2),"| rule problems",bad);
