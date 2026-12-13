/* Tests for the knowledge base tools (tools/knowledge). Fixture trees are built in a temp folder; the history for the model is SYNTHETIC
   (generated in the test) and says nothing about this repository. Run: node --test "tools/world_game/*.test.js" */
'use strict';
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
const M=require('../knowledge/manifest.js'),G=require('../knowledge/graph.js'),B=require('../knowledge/build.js'),P=require('../knowledge/predict.js'),L=require('../knowledge/loop.js'),F=require('../knowledge/preflight.js');
function tmp(){return fs.mkdtempSync(path.join(os.tmpdir(),'kb-'));}
function put(root,rel,text){const f=path.join(root,rel);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,text);}
function fixture(){
 const r=tmp();
 put(r,'docs/world/game/kernel.js','module.exports={};\n');
 put(r,'tools/world_game/kernel.test.js',"require('../../docs/world/game/kernel.js');\n");
 put(r,'tools/world_game/patch_x.js',"path.join(ROOT,'docs','world','game','kernel.js');\n");
 put(r,'docs/index.html','<script src="world/game/kernel.js"></script> ?game=on&world=on\n');
 put(r,'docs/notes.md','See CI-058 and CI-032.\n');
 put(r,'.git/ignored.txt','x');put(r,'node_modules/m/i.js','x');put(r,'knowledge/generated/manifest.json','{}');
 return r;}
test('blobSha matches git for a known value',function(){assert.strictEqual(M.blobSha(Buffer.from('hello\n')),'ce013625030ba8dba906f756967f9e9ca394464a');});
test('kind and area rules',function(){
 assert.strictEqual(M.kindOf('tools/world_game/patch_page.test.js'),'test');
 assert.strictEqual(M.kindOf('tools/world_game/patch_game_steward.js'),'patcher');
 assert.strictEqual(M.kindOf('tools/knowledge/build.js'),'tool');
 assert.strictEqual(M.kindOf('docs/world/game/kernel.js'),'source');
 assert.strictEqual(M.kindOf('knowledge/runbooks/RB-001-x.md'),'runbook');
 assert.strictEqual(M.kindOf('knowledge/runbooks/README.md'),'doc');
 assert.strictEqual(M.kindOf('.github/workflows/game-tests.yml'),'workflow');
 assert.strictEqual(M.areaOf('docs/world/lots/ui/hud.js'),'lots-ui');
 assert.strictEqual(M.areaOf('docs/world/game/kernel.js'),'world-game');});
test('manifest is sorted, deterministic and skips .git, node_modules and its own output',function(){
 const r=fixture(),a=M.buildManifest(r),b=M.buildManifest(r);
 assert.deepStrictEqual(a,b);
 const ps=a.files.map(function(f){return f.path;});
 assert.deepStrictEqual(ps,ps.slice().sort());
 assert.ok(ps.indexOf('docs/world/game/kernel.js')>=0);
 assert.ok(!ps.some(function(p){return /^(\.git|node_modules|knowledge\/generated)/.test(p);}));
 assert.strictEqual(a.counts.files,ps.length);});
test('graph finds tests, patches, loads and flags',function(){
 const r=fixture(),m=M.buildManifest(r),g=G.buildGraph(r,m);
 const has=function(f,t,ty){return g.edges.some(function(e){return e.from===f&&e.to===t&&e.type===ty;});};
 assert.ok(has('tools/world_game/kernel.test.js','docs/world/game/kernel.js','tests'));
 assert.ok(has('tools/world_game/patch_x.js','docs/world/game/kernel.js','patches'));
 assert.ok(has('docs/index.html','docs/world/game/kernel.js','loads'));
 assert.deepStrictEqual(g.nodes.find(function(n){return n.id==='docs/index.html';}).flags,['game','world']);
 assert.deepStrictEqual(g.nodes.find(function(n){return n.id==='docs/notes.md';}).ci,['CI-032','CI-058']);
 assert.strictEqual(g.manifestDigest,m.digest);});
test('a bare name that exists twice is skipped, not guessed',function(){
 const r=tmp();put(r,'a/sim.js','');put(r,'b/sim.js','');put(r,'c/user.js',"require('sim.js')");
 const g=G.buildGraph(r,M.buildManifest(r));assert.strictEqual(g.edges.length,0);});
test('build writes only inside knowledge/generated and --check detects stale files',function(){
 const r=fixture(),before=M.walk(r);
 B.write(r,B.generate(r));
 const after=fs.readdirSync(path.join(r,'knowledge','generated')).sort();
 assert.deepStrictEqual(after,['graph.json','manifest.json']);
 assert.deepStrictEqual(M.walk(r),before);
 assert.deepStrictEqual(B.stale(r,B.generate(r)),[]);
 put(r,'docs/new.js','x');
 assert.strictEqual(B.stale(r,B.generate(r)).length,2);});
test('--check rebuilds the way the committed manifest was built',function(){
 const r=fixture();
 B.write(r,B.generate(r,{commit:'abc1234'}));
 const prev=B.recorded(r);
 assert.strictEqual(prev.source,'abc1234');assert.strictEqual(prev.hashedBy,'disk-bytes');
 assert.deepStrictEqual(B.stale(r,B.generate(r,{commit:prev.source})),[]);});
function synthetic(){
 const c=[];let g=0;
 for(let i=0;i<200;i++){if(i%2===0){g=(g*7+3)%10;c.push({id:'c'+i,files:['g'+g+'_a.js','g'+g+'_b.js','g'+g+'_c.js'].sort()});}else c.push({id:'c'+i,files:['n1.js','n2.js']});}
 return c;}
test('model beats the baseline on synthetic history and is adopted',function(){
 const r=P.evaluate(synthetic(),null,{});
 assert.ok(r.usable>=30);assert.ok(r.recall.model>r.recall.baseline);assert.strictEqual(r.adopt,true);});
test('too little history gives UNKNOWN and no adoption',function(){
 const r=P.evaluate(synthetic().slice(0,20),null,{});
 assert.strictEqual(r.adopt,false);assert.match(r.reason,/^UNKNOWN/);});
test('suggest uses the baseline unless the evaluation adopted the model',function(){
 const h=synthetic(),ev=P.evaluate(h,null,{});
 const withModel=P.suggest(h,null,['g1_a.js'],ev,5),without=P.suggest(h,null,['g1_a.js'],{adopt:false,reason:'UNKNOWN: x'},5);
 assert.strictEqual(withModel.mode,'model');assert.strictEqual(without.mode,'baseline');
 assert.ok(withModel.label.indexOf('not a decision')>0);
 assert.ok(withModel.ranked.indexOf('g1_b.js')>=0&&withModel.ranked.indexOf('g1_b.js')<2);});
test('parseLog drops bulk commits and generated files and orders oldest first',function(){
 const bulk=Array.from({length:50},function(_,i){return 'f'+i+'.js';}).join('\n');
 const t='\x1ebbb\nb.js\na.js\nknowledge/generated/graph.json\n\n\x1eccc\n'+bulk+'\n\n\x1eaaa\na.js\n';
 const r=P.parseLog(t);
 assert.strictEqual(r.bulk,1);assert.deepStrictEqual(r.commits.map(function(c){return c.id;}),['aaa','bbb']);
 assert.deepStrictEqual(r.commits[1].files,['a.js','b.js']);});
test('readHistory reads a real throwaway git repository',function(t){
 try{cp.execFileSync('git',['--version'],{stdio:'ignore'});}catch(e){t.skip('git not available');return;}
 const r=tmp(),g=function(){cp.execFileSync('git',Array.from(arguments),{cwd:r,stdio:'ignore'});};
 g('init','-q');g('config','user.email','t@example.com');g('config','user.name','t');g('config','commit.gpgsign','false');
 put(r,'a.js','1');put(r,'b.js','1');g('add','.');g('commit','-q','-m','one');
 put(r,'a.js','2');g('add','.');g('commit','-q','-m','two');
 const h=P.readHistory(r);
 assert.strictEqual(h.commits.length,2);assert.deepStrictEqual(h.commits[0].files,['a.js','b.js']);assert.deepStrictEqual(h.commits[1].files,['a.js']);});

test('the evaluation gates cannot be lowered by a caller',function(){
 const g=P.gates({minTest:1,margin:0});assert.strictEqual(g.minTest,30);assert.strictEqual(g.margin,0.02);
 const r=P.evaluate(synthetic().slice(0,20),null,{minTest:1,margin:0});assert.strictEqual(r.adopt,false);assert.match(r.reason,/^UNKNOWN/);});
test('tune keeps or adopts settings and always reports the final held-out result',function(){
 const t=P.tune(synthetic(),null,{});
 assert.ok(['kept','adopted','rolled-back'].indexOf(t.decision)>=0);
 assert.ok(t.params.alpha>0&&t.params.beta>=0);assert.strictEqual(t.final.adopt,true);});
test('tune does not adopt a model when the final window shows no real pattern',function(){
 const h=synthetic().slice(0,160);for(let i=0;i<40;i++)h.push({id:'z'+i,files:['u'+i+'.js','v'+i+'.js']});
 const t=P.tune(h,null,{});assert.strictEqual(t.final.adopt,false);});
test('preflight lists related files, covering tests, score and a not-a-decision label',function(){
 const g={nodes:[{id:'a.js',kind:'source'},{id:'a.test.js',kind:'test'},{id:'RB.md',kind:'runbook'}],edges:[{from:'a.test.js',to:'a.js',type:'tests'}]};
 const b=F.brief(synthetic(),g,['g1_a.js','a.js'],{adopt:false,reason:'UNKNOWN: x',recall:{},usable:0},null,5);
 assert.deepStrictEqual(b.testsToRun,['a.test.js']);assert.strictEqual(b.mode,'baseline');assert.ok(b.label.indexOf('not a decision')>0);assert.deepStrictEqual(b.runbooks,['RB.md']);});
test('the loop writes only to knowledge/generated and knowledge/local, never to runbooks, and proposes instead',function(){
 const r=fixture();put(r,'knowledge/runbooks/RB-900-x.md','keep me\n');
 const before=fs.readFileSync(path.join(r,'knowledge/runbooks/RB-900-x.md'),'utf8');
 const out=L.runOnce(r,{history:synthetic(),minTest:1,margin:0});
 assert.strictEqual(fs.readFileSync(path.join(r,'knowledge/runbooks/RB-900-x.md'),'utf8'),before);
 assert.ok(out.proposal&&/^knowledge\/local\/proposals\//.test(out.proposal.split(path.sep).join('/')));
 assert.match(fs.readFileSync(path.join(r,out.proposal),'utf8'),/not canon/);
 const names=fs.readdirSync(path.join(r,'knowledge/generated')).sort();
 assert.deepStrictEqual(names,['graph.json','manifest.json','predict-eval.json','predict-params.json']);
 const again=L.runOnce(r,{history:synthetic()});assert.strictEqual(again.proposal,null);});

test('missing or invalid gate values fall back to the defaults, never weaken them',function(){
 const g=P.gates({minTest:undefined,margin:NaN,k:'x',alpha:undefined});
 assert.strictEqual(g.minTest,30);assert.strictEqual(g.margin,0.02);assert.strictEqual(g.k,5);assert.strictEqual(g.alpha,1);
 const r=P.evaluate(synthetic().slice(0,20),null,{minTest:undefined,margin:undefined});
 assert.strictEqual(r.adopt,false);assert.match(r.reason,/^UNKNOWN/);});
