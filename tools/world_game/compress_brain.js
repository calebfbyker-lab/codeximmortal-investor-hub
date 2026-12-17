/* tools/world_game/compress_brain.js: shrinks the Lots brain (docs/world/lots/brain.json) by magnitude pruning and int8 quantization, and checks that it still plays the same.
   PRUNE: the smallest weights of the weight matrices are set to zero (global magnitude pruning; biases and layer-norm gains are kept). QUANTIZE: each tensor gets one scale and its weights become int8 (-127..127).
   OUTPUT: docs/world/lots/brain-lite.json, version 2: the config, the scale of every tensor and the int8 weights packed as base64 (about 3 KB for the 3009 weights of today's net, against about 25 KB of decimal text).
   The page loader reads version 1 only, so brain-lite.json is not used by the game until a loader that unpacks it is added (unpack() below is the reference); "adopt" is false until the checks pass.
   CHECKS: parity on decisions (how often the lite net picks the same action as the full net, and the mean difference of the scores) and, when the sim hooks exist, whole-game fitness on held-out seeds.
   ADOPT only if top-1 agreement is at least 0.9, there are no rule violations, and fitness is within 2% of the full net (or better).
   Node only, no dependencies, no network. Simulation only.
   Run from the repo root:  node tools/world_game/compress_brain.js --sparsity 0.5 --seeds 8 --days 2     (add --synthetic to check parity on random inputs without the sim, --sweep to see agreement at sparsity 0 to 0.5; pruning without fine-tuning can cost accuracy, so pick the highest sparsity that still passes) */
"use strict";
const fs=require("fs"),path=require("path"),zlib=require("zlib"),L=require("./lib_rollout.js");
const QMAX=127;
function segments(Brain){const O=Brain.off(Brain.CFG),keys=Object.keys(O).filter(k=>k!=="total").sort((a,b)=>O[a]-O[b]);
 return keys.map((k,i)=>({name:k,start:O[k],end:i+1<keys.length?O[keys[i+1]]:O.total}));}
function prunable(name){return /^(Es|Cs|W[qkvo12h])/.test(name);}
function prune(Brain,theta,sparsity){const out=Float64Array.from(theta),idx=[];
 for(const s of segments(Brain))if(prunable(s.name))for(let i=s.start;i<s.end;i++)idx.push(i);
 idx.sort((a,b)=>Math.abs(out[a])-Math.abs(out[b])||a-b);const k=Math.floor(sparsity*idx.length);
 for(let i=0;i<k;i++)out[idx[i]]=0;return {theta:out,zeroed:k,prunable:idx.length};}
function quantize(Brain,theta){const segs=segments(Brain),q=new Int8Array(theta.length),scales=[];
 for(const s of segs){let m=0;for(let i=s.start;i<s.end;i++)m=Math.max(m,Math.abs(theta[i]));const sc=m>0?m/QMAX:1;scales.push(sc);
  for(let i=s.start;i<s.end;i++)q[i]=Math.max(-QMAX,Math.min(QMAX,Math.round(theta[i]/sc)));}
 return {q,scales};}
function dequantize(Brain,q,scales){const th=new Float64Array(q.length);segments(Brain).forEach((s,j)=>{for(let i=s.start;i<s.end;i++)th[i]=q[i]*scales[j];});return th;}
function pack(Brain,qz,meta){return {version:2,kind:"lots-brain-lite",note:"simulation only; int8 weights, one scale per tensor; the page loader reads version 1 only",cfg:Brain.CFG,params:qz.q.length,
 bits:8,scales:qz.scales.map(v=>Number(v.toPrecision(7))),q:Buffer.from(qz.q.buffer,qz.q.byteOffset,qz.q.byteLength).toString("base64"),sparsity:meta.sparsity,eval:meta.eval||null,adopt:!!meta.adopt};}
function unpack(Brain,j){if(!j||j.version!==2||j.kind!=="lots-brain-lite")throw new Error("not a version 2 brain-lite file");
 if(JSON.stringify(j.cfg)!==JSON.stringify(Brain.CFG))throw new Error("config mismatch");
 const raw=Buffer.from(j.q,"base64"),n=Brain.off(Brain.CFG).total;if(raw.length!==n||j.params!==n)throw new Error("weight count mismatch");
 if(!Array.isArray(j.scales)||j.scales.length!==segments(Brain).length||j.scales.some(v=>!(v>0)&&v!==1))throw new Error("bad scales");
 return dequantize(Brain,new Int8Array(raw.buffer,raw.byteOffset,raw.length),j.scales);}
function syntheticDecisions(Brain,n,seed){const r=L.mulberry(seed),out=[];
 for(let i=0;i<n;i++){const sv=new Float64Array(Brain.DS).map(()=>r()),m=3+Math.floor(r()*7),cm=[];
  for(let c=0;c<m;c++){const v=new Float64Array(Brain.DF).map(()=>r()>.7?r():0);cm.push(v);}
  const idle=new Float64Array(Brain.DF);idle[Brain.DF-1]=1;cm.push(idle);out.push({sv,cm});}
 return out;}
function realDecisions(Sim,Brain,theta,n,seed){const data=[];let sd=seed;
 while(data.length<n){Sim.newGame(sd++);Sim.setBrain((s,cs)=>{if(data.length<n)data.push({sv:Brain.stateVec(Sim,s),cm:Brain.candMatrix(Sim,s,cs)});return Brain.pick(Brain.CFG,theta,Sim,s,cs);});
  for(let k=0;k<48*3&&data.length<n;k++)Sim.advance(30);}
 Sim.setBrain(null);return data;}
function parity(Brain,a,b,data){let same=0,diff=0,cnt=0,mx=0;
 for(const d of data){const za=Brain.forward(Brain.CFG,a,d.sv,d.cm),zb=Brain.forward(Brain.CFG,b,d.sv,d.cm);let ia=0,ib=0;
  for(let i=1;i<za.length;i++){if(za[i]>za[ia])ia=i;if(zb[i]>zb[ib])ib=i;}if(ia===ib)same++;
  for(let i=0;i<za.length;i++){const e=Math.abs(za[i]-zb[i]);diff+=e;cnt++;if(e>mx)mx=e;}}
 return {n:data.length,top1:data.length?same/data.length:0,meanAbsDiff:cnt?diff/cnt:0,maxAbsDiff:mx};}
function compress(Brain,theta,o){const pr=prune(Brain,theta,o.sparsity),qz=quantize(Brain,pr.theta),lite=dequantize(Brain,qz.q,qz.scales),measured=1-Array.from(pr.theta).filter(v=>v!==0).length/theta.length;
 return {lite,qz,pruned:pr,sparsityOfWeights:pr.zeroed/pr.prunable,sparsityOfAll:measured};}
function decide(par,fitFull,fitLite,violations){const reasons=[];
 if(par.top1<0.9)reasons.push("top-1 agreement "+par.top1.toFixed(3)+" is under 0.9");
 if(violations)reasons.push(violations+" rule violations");
 if(fitFull!==null&&fitLite!==null&&fitLite<fitFull-0.02*Math.abs(fitFull))reasons.push("fitness "+fitLite.toFixed(4)+" is more than 2% under "+fitFull.toFixed(4));
 return {adopt:reasons.length===0,reasons};}
function args(argv){const o={in:"docs/world/lots/brain.json",out:"docs/world/lots/brain-lite.json",sparsity:0.5,seeds:8,days:2,start:3000,samples:600,synthetic:false};
 for(let i=0;i<argv.length;i++){const a=argv[i];if(a==="--synthetic"){o.synthetic=true;continue;}if(a==="--sweep"){o.sweep=true;continue;}if(!a.startsWith("--"))continue;const k=a.slice(2),v=argv[++i];o[k]=(k==="in"||k==="out")?v:Number(v);}return o;}
function main(){const o=args(process.argv.slice(2)),Brain=require("../../docs/world/lots/brain.js"),src=fs.readFileSync(o.in,"utf8"),ld=L.loadTheta(Brain,JSON.parse(src));
 if(!ld.theta)throw new Error("cannot read "+o.in+": "+ld.why);
 const c=compress(Brain,ld.theta,o);let Sim=null,data,fitFull=null,fitLite=null,viol=0;
 if(!o.synthetic){try{Sim=require("../../docs/world/lots/sim.js");L.need(Sim);}catch(e){console.log("sim hooks missing ("+e.message+"); using synthetic inputs");Sim=null;}}
 data=Sim?realDecisions(Sim,Brain,ld.theta,o.samples,o.start):syntheticDecisions(Brain,o.samples,1);
 if(o.sweep){for(const sp of [0,0.1,0.2,0.3,0.4,0.5]){const cc=compress(Brain,ld.theta,{sparsity:sp}),pp=parity(Brain,ld.theta,cc.lite,data);console.log("sparsity "+sp+": same choice "+(pp.top1*100).toFixed(1)+"%, mean score difference "+pp.meanAbsDiff.toFixed(5));}return;}
 const par=parity(Brain,ld.theta,c.lite,data);
 if(Sim){const seeds=[...Array(o.seeds)].map((_,i)=>o.start+100+i);let a=0,b=0;
  for(const sd of seeds){const rf=L.rollout(Sim,Brain,ld.theta,sd,o.days),rl=L.rollout(Sim,Brain,c.lite,sd,o.days);if(rf.bad||rl.bad){viol+=(rl.bad?1:0);continue;}a+=rf.f;b+=rl.f;}
  const n=seeds.length-viol;fitFull=n?a/n:null;fitLite=n?b/n:null;}
 const d=decide(par,fitFull,fitLite,viol),ev={top1:par.top1,meanAbsDiff:par.meanAbsDiff,maxAbsDiff:par.maxAbsDiff,decisions:par.n,source:Sim?"sim":"synthetic",fitnessFull:fitFull,fitnessLite:fitLite,violations:viol,reasons:d.reasons};
 const lite=pack(Brain,c.qz,{sparsity:c.sparsityOfWeights,eval:ev,adopt:d.adopt&&!!Sim}),text=JSON.stringify(lite);fs.mkdirSync(path.dirname(o.out),{recursive:true});fs.writeFileSync(o.out,text);
 const gz=s=>zlib.gzipSync(Buffer.from(s)).length;
 console.log("weights "+ld.theta.length+", pruned "+(c.sparsityOfWeights*100).toFixed(1)+"% of the weight matrices");
 console.log("size: full "+Buffer.byteLength(src)+" bytes ("+gz(src)+" gzip) -> lite "+Buffer.byteLength(text)+" bytes ("+gz(text)+" gzip)");
 console.log("parity on "+par.n+" "+ev.source+" decisions: same choice "+(par.top1*100).toFixed(1)+"%, mean score difference "+par.meanAbsDiff.toFixed(5));
 if(Sim)console.log("fitness on "+o.seeds+" held-out seeds: full "+fitFull+" lite "+fitLite+", violations "+viol);
 console.log((d.adopt?(Sim?"ADOPT":"parity passes; run without --synthetic to adopt"):"do not adopt: "+d.reasons.join("; "))+"\nwrote "+o.out);}
if(require.main===module)main();
module.exports={segments,prunable,prune,quantize,dequantize,pack,unpack,parity,compress,decide,syntheticDecisions,args};
