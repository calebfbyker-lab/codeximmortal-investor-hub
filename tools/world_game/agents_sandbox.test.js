/* Tests for tools/agents/sandbox.js. They build a throwaway git repo with its own tiny test suite and run the real sandbox (real git, real node --test) against it. */
'use strict';
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
const X=require('../agents/sandbox.js'),R=require('../agents/render.js');
let hasGit=true;try{cp.execFileSync('git',['--version'],{stdio:'ignore'});}catch(e){hasGit=false;}
function tmp(){return fs.mkdtempSync(path.join(os.tmpdir(),'sbxt-'));}
function put(r,rel,t){const f=path.join(r,rel);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,t);}
function g(r){cp.execFileSync('git',['-c','user.email=t@t','-c','user.name=t','-c','commit.gpgsign=false'].concat(Array.from(arguments).slice(1)),{cwd:r,stdio:'ignore'});}
const TEST="const test=require('node:test'),assert=require('node:assert');const a=require('../docs/a.js');test('f is 1',function(){assert.strictEqual(a.f(),1);});\n";
function repo(failing){
 const r=tmp();put(r,'docs/a.js','exports.f=function(){return 1;};\n');put(r,'tests/a.test.js',failing?TEST.replace('a.f(),1','a.f(),99'):TEST);put(r,'.gitignore','secret.txt\n');
 g(r,'init','-q');g(r,'add','.');g(r,'commit','-q','-m','one');return r;}
const P=function(edits,extra){return Object.assign({title:'Add g',reason:'a helper is needed',edits:edits},extra);};
const ADD=[{path:'docs/a.js',find:'exports.f=function(){return 1;};',replace:'exports.f=function(){return 1;};\nexports.g=function(){return 2;};'}];
test('policy blocks protected paths, traversal, existing tests, package files and brain.json',function(){
 const bad=function(path_,extra){return X.checkPolicy(P([Object.assign({path:path_,find:'a',replace:'b'},extra)]));};
 assert.match(bad('.github/workflows/x.yml')[0],/protected/);assert.match(bad('knowledge/runbooks/RB-001.md')[0],/protected/);
 assert.match(bad('tools/knowledge/predict.js')[0],/protected/);assert.match(bad('tools/agents/sandbox.js')[0],/protected/);
 assert.match(bad('../x.js')[0],/not clean/);assert.match(bad('/etc/x')[0],/relative/);assert.match(bad('docs\\a.js')[0],/forward slashes/);
 assert.match(bad('tools/world_game/kernel.test.js')[0],/outside the allowed|denied|existing tests/);
 assert.ok(bad('docs/x.test.js').some(function(m){return /existing tests/.test(m);}));
 assert.match(bad('docs/package.json')[0],/denied/);assert.match(bad('docs/world/lots/brain.json')[0],/denied/);assert.match(bad('docs/world/proposals/p.md')[0],/denied/);
 assert.match(bad('README.md')[0],/outside the allowed/);
 assert.deepStrictEqual(X.checkPolicy(P(ADD)),[]);
 assert.match(X.checkPolicy(P([{path:'docs/a.js',find:'a'}]))[0],/exactly one of/);
 assert.match(X.checkPolicy(P([{path:'docs/a.js',append:'x',create:'y'}]))[0],/exactly one of/);
 assert.match(X.checkPolicy(P([{path:'docs/x.test.js',append:'x'}]))[0],/existing tests cannot be edited/);
 assert.deepStrictEqual(X.checkPolicy(P([{path:'docs/a.js',append:'// more\n'}])),[]);
 assert.match(X.checkPolicy(P([]))[0],/no edits/);});
test('protected paths cannot be unlocked by a caller policy',function(){
 const why=X.checkPolicy(P([{path:'knowledge/x.md',create:'x'}]),{allow:['knowledge/','docs/'],deny:[]});assert.match(why[0],/protected/);});
test('applyEdits needs exactly one match, refuses to overwrite, and rejects JavaScript that would not parse',function(){
 const r=repo();
 assert.deepStrictEqual(X.applyEdits(r,ADD).errs,[]);
 assert.match(X.applyEdits(r,[{path:'docs/a.js',find:'nope',replace:'x'}]).errs[0],/matches 0 times/);
 put(r,'docs/b.js','x;x;\n');assert.match(X.applyEdits(r,[{path:'docs/b.js',find:'x;',replace:'y;'}]).errs[0],/matches 2 times/);
 assert.match(X.applyEdits(r,[{path:'docs/a.js',create:'x'}]).errs[0],/already exists/);
 assert.match(X.applyEdits(r,[{path:'docs/zzz.js',find:'a',replace:'b'}]).errs[0],/file not found/);
 assert.match(X.applyEdits(r,[{path:'docs/a.js',find:'return 1;',replace:'return 1;}}}'}]).errs[0],/would not parse/);
 put(r,'docs/crlf.js','var a=1;\r\nvar b=2;\r\n');assert.deepStrictEqual(X.applyEdits(r,[{path:'docs/crlf.js',find:'var a=1;\nvar b=2;',replace:'var a=1;\nvar b=3;'}]).errs,[]);});
test('a malformed proposal or a rule-breaking one is rejected before anything is copied',function(){
 const r=repo();
 const a=X.runProposal(r,{title:'x'});assert.strictEqual(a.verdict,'rejected');assert.match(a.reasons[0],/malformed/);
 const b=X.runProposal(r,P([{path:'.github/workflows/x.yml',create:'x'}]));assert.strictEqual(b.verdict,'rejected');assert.strictEqual(b.tests,null);});
test('a good change passes, includes uncommitted work, leaves the real repo alone and cleans up',{skip:!hasGit&&'git not available'},function(){
 const r=repo(),root=tmp();
 put(r,'docs/a.js','exports.f=function(){return 1;};\n// edited locally\n');put(r,'secret.txt','nope');
 const before=fs.readFileSync(path.join(r,'docs/a.js'),'utf8');
 const res=X.runProposal(r,P([{path:'docs/a.js',find:'// edited locally',replace:'// edited locally\nexports.g=function(){return 2;};'},{path:'tests/b.test.js',create:"require('node:test')('b',function(){});\n"}]),{tmpRoot:root,policy:{allow:['docs/','tests/']}});
 assert.strictEqual(res.verdict,'pass',JSON.stringify(res.reasons));assert.strictEqual(res.base.dirty,true);
 assert.strictEqual(res.tests.before.pass,1);assert.strictEqual(res.tests.after.pass,2);assert.strictEqual(res.tests.after.fail,0);
 assert.match(res.patch,/\+exports\.g=function\(\)\{return 2;\};/);assert.match(res.patch,/b\/tests\/b\.test\.js/);
 assert.strictEqual(fs.readFileSync(path.join(r,'docs/a.js'),'utf8'),before);assert.ok(!fs.existsSync(path.join(r,'tests/b.test.js')));
 assert.deepStrictEqual(fs.readdirSync(root),[]);});
test('a change that breaks a test fails and is not exported',{skip:!hasGit&&'git not available'},function(){
 const r=repo(),root=tmp();
 const res=X.runProposal(r,P([{path:'docs/a.js',find:'return 1;',replace:'return 2;'}]),{tmpRoot:root});
 assert.strictEqual(res.verdict,'fail');assert.match(res.reasons.join(' '),/1 test\(s\) fail/);assert.strictEqual(res.patch,null);
 const rep=X.buildReport(res,'Sandbox');assert.match(R.render(rep).text,/it did not pass/);
 assert.strictEqual(X.exportProposal(r,res,'msg'),null);
 assert.strictEqual(fs.readdirSync(path.join(r,'knowledge/local/proposals')).length,0);
 assert.match(fs.readFileSync(path.join(r,'knowledge/local/agent-log.jsonl'),'utf8'),/"verdict":"fail"/);
 assert.deepStrictEqual(fs.readdirSync(root),[]);});
test('it refuses to judge a change when the baseline is already red',{skip:!hasGit&&'git not available'},function(){
 const res=X.runProposal(repo(true),P(ADD));
 assert.strictEqual(res.verdict,'rejected');assert.match(res.reasons[0],/baseline is not green/);});
test('a score function must show an improvement for a pass',{skip:!hasGit&&'git not available'},function(){
 const r=repo(),seq=function(a,b){let n=0;return function(){return n++===0?a:b;};};
 const same=X.runProposal(r,P(ADD),{score:seq(5,5)});assert.strictEqual(same.verdict,'fail');assert.match(same.reasons[0],/did not improve/);
 const up=X.runProposal(r,P(ADD),{score:seq(5,6)});assert.strictEqual(up.verdict,'pass');assert.deepStrictEqual(up.score,{before:5,after:6});
 const small=X.runProposal(r,P(ADD),{score:seq(5,5.5),minGain:1});assert.strictEqual(small.verdict,'fail');});
test('tests can be swapped out, so the judging logic is checkable without running node',{skip:!hasGit&&'git not available'},function(){
 const r=repo(),calls=[];
 const fewer=X.runProposal(r,P(ADD),{runTests:function(){calls.push(1);return calls.length===1?{pass:5,fail:0}:{pass:4,fail:0};}});
 assert.strictEqual(fewer.verdict,'fail');assert.match(fewer.reasons[0],/fewer tests pass/);
 const broken=X.runProposal(r,P(ADD),{runTests:function(){return {error:'boom'};}});assert.strictEqual(broken.verdict,'rejected');assert.match(broken.reasons[0],/could not run/);});
test('a pass is exported as a message and a patch under knowledge/local/proposals, and nothing else is written',{skip:!hasGit&&'git not available'},function(){
 const r=repo(),res=X.runProposal(r,P(ADD)),msg=R.render(X.buildReport(res,'Sandbox')).text;
 const e=X.exportProposal(r,res,msg);
 assert.match(e.md.split(path.sep).join('/'),/^knowledge\/local\/proposals\/001-add-g\.md$/);
 const md=fs.readFileSync(path.join(r,e.md),'utf8');assert.match(md,/PROPOSAL \(not canon\)/);assert.match(md,/git apply --ignore-whitespace/);assert.match(md,/Reviewer decision/);
 assert.match(fs.readFileSync(path.join(r,e.patch),'utf8'),/exports\.g/);
 assert.strictEqual(fs.readFileSync(path.join(r,'docs/a.js'),'utf8'),'exports.f=function(){return 1;};\n');
 const out=cp.execFileSync('git',['status','--porcelain','--ignored'],{cwd:r}).toString();assert.ok(!/docs\/a\.js/.test(out));});
test('append adds text at the end, inserts a missing newline, keeps CRLF files consistent, and needs an existing file',function(){
 const r=repo();
 put(r,'docs/n.md','no newline at end');put(r,'docs/c.md','line one\r\nline two\r\n');
 const a=X.applyEdits(r,[{path:'docs/n.md',append:'## New\ntext'},{path:'docs/c.md',append:'## New\ntext\n'},{path:'docs/a.js',append:'exports.z=1;'}]);
 assert.deepStrictEqual(a.errs,[]);
 assert.strictEqual(a.mem['docs/n.md'],'no newline at end\n## New\ntext\n');
 assert.strictEqual(a.mem['docs/c.md'],'line one\r\nline two\r\n## New\r\ntext\r\n');
 assert.strictEqual(a.mem['docs/a.js'],'exports.f=function(){return 1;};\nexports.z=1;\n');
 assert.match(X.applyEdits(r,[{path:'docs/none.md',append:'x'}]).errs[0],/file not found/);
 assert.match(X.applyEdits(r,[{path:'docs/a.js',append:'}}}'}]).errs[0],/would not parse/);});
test('an appended section runs through the whole sandbox as a pass with a patch',{skip:!hasGit&&'git not available'},function(){
 const r=repo(),res=X.runProposal(r,P([{path:'docs/a.js',append:'exports.g=function(){return 2;};'}]),{tmpRoot:tmp()});
 assert.strictEqual(res.verdict,'pass',JSON.stringify(res.reasons));assert.match(res.patch,/\+exports\.g=function\(\)\{return 2;\};/);
 assert.strictEqual(fs.readFileSync(path.join(r,'docs/a.js'),'utf8'),'exports.f=function(){return 1;};\n');});
