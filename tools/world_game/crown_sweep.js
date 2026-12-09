"use strict";
/* tools/world_game/crown_sweep.js: measures how often the crown changes hands for different crown-race settings. Offline, deterministic, no network.
   Usage: node tools/world_game/crown_sweep.js [--seeds 24] [--seasons 10] [--out crown-sweep.json]
   For every combination of the levers below it plays the same seeds (so seed luck cancels: every row is a paired comparison against the default row),
   with the kernel's own steward bot, and reports per game: crown changes, distinct kings, and the longest reign as a share of the seasons.
   A row counts as good when all of these hold: the kernel rule checks are clean, the game is not quieter than the default (at least 70% of its wars, trades and certified items),
   and the mean number of crown changes per game is above 1.0 and at most 4.0 (a coup every other season is chaos, not a fix; the 4.0 cap is a judgment call, change BAND to move it).
   "robust" means the mean minus two standard errors is still above 1.0. The recommendation is the good row that changes the fewest levers, preferring robust ones.
   The first value of every lever is the current default in docs/world/game/tuning.js (a test checks this). Everything it measures is about the simulation. */
const LEVERS={margin:[0.05,0.03,0.01],challengeSeasons:[2,1],kingSeasons:[3,2,1],noConfidence:[0.6,0.5,0.4],rubber:[0.5,0.7]};
const BAND={lo:1.0,hi:4.0},QUIET=0.7;
function mean(a){var s=0,i;if(!a.length)return 0;for(i=0;i<a.length;i++)s+=a[i];return s/a.length;}
function se(a){var m,s=0,i;if(a.length<2)return 0;m=mean(a);for(i=0;i<a.length;i++)s+=(a[i]-m)*(a[i]-m);return Math.sqrt(s/(a.length-1))/Math.sqrt(a.length);}
function r3(v){return Math.round(v*1000)/1000;}
function kingStats(kings){var changes=0,run=1,best=1,first=null,set={},i;if(!kings.length)return {changes:0,distinct:0,longest:0,first:null};set[kings[0]]=1;
 for(i=1;i<kings.length;i++){set[kings[i]]=1;if(kings[i]!==kings[i-1]){changes++;if(first===null)first=i+1;run=1;}else{run++;if(run>best)best=run;}}
 return {changes:changes,distinct:Object.keys(set).length,longest:best/kings.length,first:first};}
function cartesian(levers){var keys=Object.keys(levers),out=[{}],k,next;
 keys.forEach(function(key){next=[];out.forEach(function(o){levers[key].forEach(function(v){var c=Object.assign({},o);c[key]=v;next.push(c);});});out=next;});return out;}
function gini(vals){var v=vals.slice().sort(function(a,b){return a-b;}),n=v.length,t=v.reduce(function(x,y){return x+y;},0)||1,g=0;v.forEach(function(x,i){g+=(2*(i+1)-n-1)*x;});return g/(n*t);}
function play(d,seed,tune,seasons){var s=d.G.create({seed:seed,registry:d.REG,tune:tune}),st=s.tune.seasonTicks,kings=[],n=seasons*st,t,k;
 for(t=0;t<n;t++){d.G.step(s);d.G.bot(s);if(s.tick%st===0)kings.push(s.king.house);}
 k=kingStats(kings);
 return {changes:k.changes,distinct:k.distinct,longest:k.longest,wars:s.stats.wars,trades:s.stats.trades,cert:s.stats.certified,gini:gini(s.houses.map(function(h){return h.treasury;})),problems:d.G.problems(s).length,crown:s.houses.map(function(h){return h.crowned;})};}
function distance(tune,levers){var n=0,steps=0;Object.keys(levers).forEach(function(k){var i=levers[k].indexOf(tune[k]);if(i>0){n++;steps+=i;}});return {n:n,steps:steps};}
function evalConfig(d,tune,seeds,seasons,levers){var per={changes:[],distinct:[],longest:[],wars:[],trades:[],cert:[],gini:[]},problems=0,crown=null,i,g,dist=distance(tune,levers),all;
 for(i=0;i<seeds.length;i++){g=play(d,seeds[i],tune,seasons);per.changes.push(g.changes);per.distinct.push(g.distinct);per.longest.push(g.longest);per.wars.push(g.wars);per.trades.push(g.trades);per.cert.push(g.cert);per.gini.push(g.gini);problems+=g.problems;
  if(!crown)crown=g.crown.map(function(){return 0;});g.crown.forEach(function(c,j){crown[j]+=c;});}
 all=crown.reduce(function(x,y){return x+y;},0)||1;
 return {tune:tune,leversChanged:dist.n,steps:dist.steps,changes:r3(mean(per.changes)),changesSe:r3(se(per.changes)),gamesWithChange:r3(per.changes.filter(function(c){return c>0;}).length/per.changes.length),
  distinctKings:r3(mean(per.distinct)),longestReign:r3(mean(per.longest)),maxCrownShare:r3(Math.max.apply(null,crown)/all),gini:r3(mean(per.gini)),wars:r3(mean(per.wars)),trades:r3(mean(per.trades)),certified:r3(mean(per.cert)),problems:problems,perSeedChanges:per.changes};}
function paired(a,b){var d=a.map(function(x,i){return x-b[i];});return {meanDiff:r3(mean(d)),se:r3(se(d))};}
function judge(r,base){var clean=r.problems===0,live=r.wars>=QUIET*base.wars&&r.trades>=QUIET*base.trades&&r.certified>=QUIET*base.certified,inBand=r.changes>BAND.lo&&r.changes<=BAND.hi,robust=r.changes-2*r.changesSe>BAND.lo;
 return {clean:clean,live:live,inBand:inBand,robust:inBand&&robust,ok:clean&&live&&inBand};}
function recommend(rows){var c=rows.filter(function(r){return r.flags.ok;}).sort(function(a,b){return a.leversChanged-b.leversChanged||a.steps-b.steps||a.changesSe-b.changesSe;}),rb=c.filter(function(r){return r.flags.robust;});
 return {pick:rb[0]||c[0]||null,robust:!!rb[0],candidates:c};}
function defaults(){return {G:require("../../docs/world/game/kernel.js"),T:require("../../docs/world/game/tuning.js"),REG:require("../../docs/crx-agents.json")};}
function sweep(o,d){o=o||{};d=d||defaults();var n=o.seeds||24,seasons=o.seasons||10,levers=o.levers||LEVERS,seeds=[],i,rows,base,rec;
 for(i=1;i<=n;i++)seeds.push(i);
 rows=cartesian(levers).map(function(c){return evalConfig(d,c,seeds,seasons,levers);});base=rows[0];
 rows.forEach(function(r){r.paired=paired(r.perSeedChanges,base.perSeedChanges);r.flags=judge(r,base);});rec=recommend(rows);
 return {version:1,args:{seeds:n,seasons:seasons},levers:levers,band:BAND,baseline:base,rows:rows,recommended:rec.pick,recommendedRobust:rec.robust,goodRows:rec.candidates.length,
  note:"Simulation only. Same seeds for every row, so differences are paired. Crown changes are counted at season boundaries."};}
module.exports={LEVERS:LEVERS,BAND:BAND,QUIET:QUIET,kingStats:kingStats,cartesian:cartesian,judge:judge,recommend:recommend,paired:paired,sweep:sweep,defaults:defaults};
if(require.main===module){var a=process.argv.slice(2),o={},out=null,i,res,d=defaults(),line;
 for(i=0;i<a.length;i+=2){if(a[i]==="--out")out=a[i+1];else o[a[i].replace(/^--/,"")]=Number(a[i+1]);}
 res=sweep(o,d);
 line=function(r){return "changes "+r.changes+"+-"+r.changesSe+" | distinct kings "+r.distinctKings+" | longest reign "+r.longestReign+" | max crown share "+r.maxCrownShare+" | gini "+r.gini+" | wars "+r.wars+" trades "+r.trades+" cert "+r.certified+" | problems "+r.problems+" | "+(d.T.toQuery(r.tune)||"(defaults)");};
 console.log("seeds",res.args.seeds,"seasons",res.args.seasons,"rows",res.rows.length,"good rows",res.goodRows);
 console.log("DEFAULTS:",line(res.baseline));
 console.log("-- one lever at a time (paired difference in crown changes vs defaults)");
 res.rows.filter(function(r){return r.leversChanged===1;}).sort(function(x,y){return y.changes-x.changes;}).forEach(function(r){console.log(" ",line(r)," | diff "+r.paired.meanDiff+"+-"+r.paired.se);});
 console.log("-- good rows, fewest levers first");
 res.rows.filter(function(r){return r.flags.ok;}).sort(function(x,y){return x.leversChanged-y.leversChanged||x.steps-y.steps||x.changesSe-y.changesSe;}).slice(0,10).forEach(function(r){console.log(" ",line(r),r.flags.robust?"| robust":"| not robust");});
 console.log(res.recommended?"RECOMMENDED ("+(res.recommendedRobust?"robust":"NOT robust: more seeds needed")+"): "+line(res.recommended):"RECOMMENDED: none; no row met the target with clean rules and a lively game");
 if(out){var fs=require("fs");fs.writeFileSync(out,JSON.stringify(res,null,1)+"\n");console.log("wrote",out);}}
