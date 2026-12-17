/* tools/world_game/league.js: the league runner. Plays the same seeded Lots games with the built-in utility AI and with the brain (docs/world/lots/brain.json) and writes one JSON report.
   Measures per policy: fitness (the trainer's formula), mood, share of sims in a critical need, friendships, wishes, share of time away on trips, stuck sims, rule violations and wall-clock milliseconds,
   plus head-to-head wins of the brain over the utility AI on the same seeds. This is the baseline every later model (brain v2, brain-lite, a nightly candidate) has to beat.
   Node only, no dependencies, no network. Needs the sim hooks from tools/world_game/patch_sim_brain.js. Simulation only.
   Run from the repo root:  node tools/world_game/league.js --seeds 8 --days 2     (options: --start 2000 --brain path --out path --no-brain) */
"use strict";
const fs=require("fs"),path=require("path"),L=require("./lib_rollout.js");
const KEYS=["f","mood","crit","pairs","wishes","away","stuck","ms"];
function league(deps,o){
 const {Sim,Brain,theta}=deps;L.need(Sim);
 const seeds=[...Array(o.seeds)].map((_,i)=>o.start+i),pol=[{name:"utility",theta:null}];if(theta)pol.push({name:"brain",theta});
 const rows={};for(const p of pol)rows[p.name]=[];
 for(const sd of seeds)for(const p of pol)rows[p.name].push(Object.assign({seed:sd},L.rollout(Sim,Brain,p.theta,sd,o.days,deps.clock)));
 const out={version:1,note:"simulation only; baseline for brain, brain-lite and nightly candidates",config:{seeds:o.seeds,start:o.start,days:o.days},policies:{}};
 for(const p of pol){const ok=rows[p.name].filter(r=>!r.bad),agg={n:ok.length,violations:rows[p.name].length-ok.length,why:rows[p.name].filter(r=>r.bad).map(r=>r.seed+": "+r.why)};
  for(const k of KEYS){const v=ok.map(r=>r[k]);agg[k]=L.mean(v);if(k==="f")agg.fSd=L.stdev(v);}out.policies[p.name]=agg;}
 if(theta){let wins=0,n=0;for(let i=0;i<seeds.length;i++){const u=rows.utility[i],b=rows.brain[i];if(u.bad||b.bad)continue;n++;if(b.f>u.f)wins++;}
  out.headToHead={brainWins:wins,of:n,margin:out.policies.brain.f-out.policies.utility.f};}
 return out;}
function fmt(v,k){return k==="ms"?String(Math.round(v)):v.toFixed(k==="f"||k==="mood"||k==="crit"||k==="away"?4:2);}
function table(rep){const names=Object.keys(rep.policies),lines=["metric            "+names.map(n=>n.padStart(12)).join("")];
 for(const k of KEYS)lines.push(k.padEnd(18)+names.map(n=>fmt(rep.policies[n][k],k).padStart(12)).join(""));
 lines.push("violations        "+names.map(n=>String(rep.policies[n].violations).padStart(12)).join(""));
 if(rep.headToHead)lines.push("brain wins "+rep.headToHead.brainWins+"/"+rep.headToHead.of+", fitness margin "+rep.headToHead.margin.toFixed(4));return lines.join("\n");}
function args(argv){const o={seeds:8,days:2,start:2000,brain:"docs/world/lots/brain.json",out:"docs/world/lots/reports/league-latest.json",noBrain:false};
 for(let i=0;i<argv.length;i++){const a=argv[i];if(a==="--no-brain"){o.noBrain=true;continue;}if(!a.startsWith("--"))continue;const k=a.slice(2),v=argv[++i];o[k]=(k==="brain"||k==="out")?v:Number(v);}return o;}
function main(){const o=args(process.argv.slice(2)),Sim=require("../../docs/world/lots/sim.js"),Brain=require("../../docs/world/lots/brain.js");let theta=null,note="";
 if(!o.noBrain){try{const r=L.loadTheta(Brain,JSON.parse(fs.readFileSync(o.brain,"utf8")));if(r.theta){theta=r.theta;note="brain loaded from "+o.brain+(r.adopt?" (adopted)":" (not adopted)");}else note="brain skipped: "+r.why;}catch(e){note="brain skipped: "+e.message;}}
 console.log(note||"utility AI only");const rep=league({Sim,Brain,theta,clock:()=>Date.now()},o);console.log(table(rep));
 fs.mkdirSync(path.dirname(o.out),{recursive:true});fs.writeFileSync(o.out,JSON.stringify(rep,null,1));console.log("wrote "+o.out);}
if(require.main===module)main();
module.exports={league,table,args,KEYS};
