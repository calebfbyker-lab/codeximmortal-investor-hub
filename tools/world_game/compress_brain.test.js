const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const Brain=require("../../docs/world/lots/brain.js"),C=require("./compress_brain.js"),L=require("./lib_rollout.js");
function net(seed){const r=L.mulberry(seed||3);return Brain.init(Brain.CFG,()=>{let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r());});}
test("the tensors tile the weight vector exactly and only weight matrices are prunable",()=>{const s=C.segments(Brain);assert.equal(s[0].start,0);for(let i=1;i<s.length;i++)assert.equal(s[i].start,s[i-1].end);
 assert.equal(s[s.length-1].end,Brain.off(Brain.CFG).total);const p=s.filter(x=>C.prunable(x.name)).map(x=>x.name);
 for(const n of ["Es","Cs","Wq0","Wk0","Wv0","Wo0","W10","W20","Wh"])assert.ok(p.includes(n),n);for(const n of ["Eb","Cb","bq0","g10","h10","c10","c20","bh"])assert.ok(!p.includes(n),n);});
test("pruning zeroes exactly the smallest weight-matrix entries and leaves biases and gains alone",()=>{const th=net(),pr=C.prune(Brain,th,0.5);
 assert.equal(pr.zeroed,Math.floor(0.5*pr.prunable));let zeros=0;for(const s of C.segments(Brain))for(let i=s.start;i<s.end;i++){if(C.prunable(s.name)){if(pr.theta[i]===0)zeros++;}else assert.equal(pr.theta[i],th[i],s.name);}
 assert.ok(zeros>=pr.zeroed);const kept=[],gone=[];for(const s of C.segments(Brain))if(C.prunable(s.name))for(let i=s.start;i<s.end;i++)(pr.theta[i]===0?gone:kept).push(Math.abs(th[i]));
 assert.ok(Math.max(...gone)<=Math.min(...kept)+1e-12);assert.deepEqual(Array.from(C.prune(Brain,th,0.5).theta),Array.from(pr.theta));});
test("quantization stays within half a step per tensor and packs and unpacks exactly",()=>{const th=net(),qz=C.quantize(Brain,th),de=C.dequantize(Brain,qz.q,qz.scales);
 C.segments(Brain).forEach((s,j)=>{for(let i=s.start;i<s.end;i++)assert.ok(Math.abs(de[i]-th[i])<=qz.scales[j]/2+1e-12);});
 const file=JSON.parse(JSON.stringify(C.pack(Brain,qz,{sparsity:0,adopt:false}))),back=C.unpack(Brain,file);
 C.segments(Brain).forEach((s,j)=>{for(let i=s.start;i<s.end;i++)assert.ok(Math.abs(back[i]-de[i])<=Math.abs(de[i])*1e-6+1e-9);});});
test("int8 alone keeps the same choice on at least 95% of decisions, and the packed file is far smaller than decimal text",()=>{
 const th=net(),c=C.compress(Brain,th,{sparsity:0}),data=C.syntheticDecisions(Brain,300,1),par=C.parity(Brain,th,c.lite,data);
 assert.ok(par.top1>=0.95,"top1 "+par.top1);assert.ok(par.meanAbsDiff<0.05,"diff "+par.meanAbsDiff);
 const dec=JSON.stringify({version:1,cfg:Brain.CFG,theta:Array.from(th,v=>Math.round(v*1e5)/1e5)}),lite=JSON.stringify(C.pack(Brain,c.qz,{sparsity:0}));
 assert.ok(Buffer.byteLength(lite)<Buffer.byteLength(dec)/4,Buffer.byteLength(lite)+" vs "+Buffer.byteLength(dec));});
test("the decision rule refuses low agreement, rule violations and a fitness drop over 2%, and accepts a tie",()=>{
 assert.equal(C.decide({top1:0.95},1,1,0).adopt,true);assert.equal(C.decide({top1:0.95},1,1.2,0).adopt,true);assert.equal(C.decide({top1:0.85},1,1,0).adopt,false);
 assert.equal(C.decide({top1:0.95},1,1,2).adopt,false);assert.equal(C.decide({top1:0.95},1,0.97,0).adopt,false);assert.equal(C.decide({top1:0.95},1,0.99,0).adopt,true);assert.equal(C.decide({top1:0.95},null,null,0).adopt,true);});
test("unpack refuses a wrong version, config, size or scale list",()=>{const qz=C.quantize(Brain,net()),f=C.pack(Brain,qz,{sparsity:0});
 assert.throws(()=>C.unpack(Brain,Object.assign({},f,{version:1})),/version 2/);assert.throws(()=>C.unpack(Brain,Object.assign({},f,{cfg:{d:1}})),/config/);
 assert.throws(()=>C.unpack(Brain,Object.assign({},f,{q:"AAAA"})),/count/);assert.throws(()=>C.unpack(Brain,Object.assign({},f,{scales:[1]})),/scales/);});
test("compress_brain.js uses no network, eval or storage",()=>{const t=fs.readFileSync(path.join(__dirname,"compress_brain.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");assert.ok(!/fetch\(|XMLHttpRequest|\beval\(|localStorage|sessionStorage|Math\.random/.test(t));});
