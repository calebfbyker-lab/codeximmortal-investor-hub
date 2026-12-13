/* Tests for tools/agents/render.js. A fake fetch stands in for the model, so no model is needed. */
'use strict';
const test=require('node:test'),assert=require('node:assert');
const R=require('../agents/render.js');
const report={agent:'Sandbox',did:'I tried "Fix the label" in a throwaway copy of the repo and it passed',why:'the label overlapped the roof in docs/world/lots/ui/labels.js',
 evidence:['Tests before: 120 passed, 0 failed','Tests after: 124 passed, 0 failed'],unsure:['Passing tests does not prove the change looks right'],need:['Read the patch and tell me whether to keep it']};
const fakeModel=function(text){return async function(){return {ok:true,json:async function(){return {message:{content:JSON.stringify({text:text})}};}};};};
const good='Hi, it is Sandbox. I tried the label fix in a throwaway copy and all 124 tests passed, up from 120. The label was overlapping the roof in docs/world/lots/ui/labels.js. I am not sure it looks right, since passing tests does not prove that. Could you read the patch and tell me whether to keep it?';
test('render writes a first-person message with every section and the proposal footer',function(){
 const r=R.render(report);assert.strictEqual(r.ok,true);
 assert.match(r.text,/^Hi, it's Sandbox\. I tried/);assert.match(r.text,/Here is why: The label overlapped/);
 assert.match(r.text,/What I checked:\n- Tests before: 120 passed, 0 failed\./);assert.match(r.text,/What I am not sure about:/);assert.match(r.text,/What I need from you:/);
 assert.ok(r.text.endsWith(R.FOOTER));});
test('render says plainly when there is nothing uncertain or needed, and is deterministic',function(){
 const r=R.render(Object.assign({},report,{unsure:[],need:[],evidence:[]}));
 assert.match(r.text,/I have no checks to report\./);assert.match(r.text,/I have not flagged anything as uncertain\./);assert.match(r.text,/I do not need anything from you right now\./);
 assert.strictEqual(R.render(report).text,R.render(report).text);});
test('render refuses a malformed report',function(){
 assert.strictEqual(R.render({agent:'x'}).ok,false);
 assert.strictEqual(R.render(Object.assign({},report,{extra:1})).ok,false);});
test('guard accepts a faithful rewrite',function(){assert.deepStrictEqual(R.guard(report,good),{ok:true});});
test('guard rejects invented numbers, invented file names and overclaims',function(){
 assert.match(R.guard(report,good.replace('124 tests','130 tests')).reason,/added the number 130/);
 assert.match(R.guard(report,good.replace('labels.js','roofs.js')).reason,/added the file name/);
 assert.match(R.guard(report,good+' It is definitely correct.').reason,/overclaims/);});
test('guard rejects a rewrite that hides the uncertainty or drops the request',function(){
 const noDoubt='Hi, it is Sandbox. I tried the label fix and all 124 tests passed, up from 120, so the label stops overlapping the roof in docs/world/lots/ui/labels.js. Could you read the patch?';
 assert.match(R.guard(report,noDoubt).reason,/hid the uncertainty/);
 const noAsk='Hi, it is Sandbox. I tried the label fix and all 124 tests passed, up from 120. I am not sure it looks right, since tests cannot show that, in docs/world/lots/ui/labels.js.';
 assert.match(R.guard(report,noAsk).reason,/dropped the request/);
 assert.strictEqual(R.guard(report,'too short').ok,false);
 assert.strictEqual(R.guard(report,good+'\n```js\nx\n```').ok,false);});
test('polish uses the model text when it passes the guard and appends the footer itself',async function(){
 const r=await R.polish(report,{fetchImpl:fakeModel(good)});
 assert.strictEqual(r.source,'model');assert.ok(r.text.startsWith(good));assert.ok(r.text.endsWith(R.FOOTER));});
test('polish falls back to the template when the model adds a number',async function(){
 const r=await R.polish(report,{fetchImpl:fakeModel(good.replace('120','121'))});
 assert.strictEqual(r.source,'template');assert.match(r.reason,/model text rejected: it added the number 121/);assert.strictEqual(r.text,R.render(report).text);});
test('polish falls back to the template when the model is unreachable',async function(){
 const r=await R.polish(report,{host:'http://127.0.0.1:1',timeoutMs:3000});
 assert.strictEqual(r.ok,true);assert.strictEqual(r.source,'template');assert.match(r.reason,/could not reach the model server/);});
