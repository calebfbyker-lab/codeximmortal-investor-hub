const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const G=require("./brain_gate.js");
const row=(o)=>Object.assign({mood:77,crit:0.0166,pairs:8.2,wishes:5.5,stuck:0.1,away:0},o||{});
const rows=(n,o)=>[...Array(n)].map((_,i)=>row(Object.assign({mood:77+(i%3)*0.1},o||{})));
test("fitness v2 weighs wishes three times and critical need twice as much as the first fitness",()=>{
 assert.equal(G.W.wish,0.03);assert.equal(G.W.crit,4);const a=G.fit2(row({wishes:0})),b=G.fit2(row({wishes:5}));assert.ok(Math.abs(b-a-0.15)<1e-9);
 const c=G.fit2(row({crit:0.02})),d=G.fit2(row({crit:0.03}));assert.ok(Math.abs(c-d-0.04)<1e-9);});
test("the first brain's league profile (mood up, wishes zero, critical need up) is refused with the reasons named",()=>{
 const u=rows(32),b=rows(32,{mood:85.6,wishes:0,crit:0.0258,pairs:7.91,stuck:0});const ev=G.evaluate(u,b);assert.equal(ev.adopt,false);
 const failed=ev.checks.filter(c=>!c.pass).map(c=>c.name);assert.ok(failed.includes("wishes kept"));assert.ok(failed.includes("critical need not higher"));assert.ok(!failed.includes("mood not lower"));assert.match(G.report(ev),/FAIL wishes kept/);});
test("a brain that keeps every metric and beats the utility AI on fitness is adopted",()=>{
 const u=rows(32),b=rows(32,{mood:80,wishes:5.6,crit:0.0160,pairs:8.4,stuck:0});const ev=G.evaluate(u,b);assert.equal(ev.adopt,true,G.report(ev));assert.equal(ev.wins,32);assert.ok(ev.margin>=0.005);});
test("each check can fail on its own",()=>{const u=rows(32),good=()=>rows(32,{mood:80,wishes:5.6,crit:0.0160,pairs:8.4,stuck:0}),f=(o)=>G.evaluate(u,rows(32,Object.assign({mood:80,wishes:5.6,crit:0.0160,pairs:8.4,stuck:0},o)));
 assert.equal(G.evaluate(u,good()).adopt,true);assert.equal(f({mood:70}).adopt,false);assert.equal(f({crit:0.03}).adopt,false);assert.equal(f({wishes:3}).adopt,false);assert.equal(f({pairs:6}).adopt,false);assert.equal(f({stuck:0.5}).adopt,false);
 assert.equal(G.evaluate(u,rows(32,{mood:77,wishes:5.5,crit:0.0166,pairs:8.2,stuck:0.1})).adopt,false,"a tie has no margin");});
test("rule violations and too few seeds refuse adoption",()=>{const u=rows(32),b=rows(32,{mood:80,wishes:5.6,crit:0.0160,pairs:8.4,stuck:0});b[3]={bad:1,why:"mood"};const ev=G.evaluate(u,b);assert.equal(ev.adopt,false);assert.ok(ev.checks.find(c=>c.name==="no rule violations").pass===false);
 const few=G.evaluate(rows(8),rows(8,{mood:80,wishes:5.6,crit:0.0160,pairs:8.4,stuck:0}));assert.equal(few.adopt,false);assert.equal(G.evaluate(rows(8),rows(8,{mood:80,wishes:5.6,crit:0.0160,pairs:8.4,stuck:0}),{minSeeds:8}).adopt,true);});
test("the win-rate check needs 60% of seeds, not just a good average",()=>{const u=rows(10),b=rows(10,{mood:80,wishes:5.6,crit:0.0160,pairs:8.4,stuck:0});
 for(let i=0;i<5;i++)b[i]=row({mood:60,wishes:5.5,crit:0.0166,pairs:8.2,stuck:0.1});const ev=G.evaluate(u,b,{minSeeds:10,moodSlack:100,critRel:10,wishFrac:0,pairFrac:0,margin:-1});assert.equal(ev.wins,5);assert.equal(ev.adopt,false);});
test("the module is pure: no files, network, eval or randomness",()=>{const t=fs.readFileSync(path.join(__dirname,"brain_gate.js"),"utf8").replace(/\/\*[\s\S]*?\*\//,"");assert.ok(!/require\(|fetch\(|\beval\(|localStorage|Math\.random/.test(t));});
