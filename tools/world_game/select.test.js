'use strict';
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const G=require('../../docs/world/game/kernel.js'),REG=require('../../docs/crx-agents.json'),G3=require('../../docs/world/game/city3d.js'),S=require('../../docs/world/game/select.js'),P=require('./patch_select_page.js');
const root=path.join(__dirname,'..','..'),HOUSES=7;
function game(){const s=G.create({seed:1,registry:REG});for(let i=0;i<150;i++){G.step(s);G.bot(s);}return s;}
function mkEl(tag){return {tag:tag,style:{},children:[],textContent:'',attrs:{},ls:{},parentNode:null,id:'',
 appendChild(c){c.parentNode=this;this.children.push(c);return c;},
 removeChild(c){const i=this.children.indexOf(c);if(i>=0)this.children.splice(i,1);c.parentNode=null;return c;},
 setAttribute(k,v){this.attrs[k]=v;},addEventListener(t,f){(this.ls[t]=this.ls[t]||[]).push(f);},
 get firstChild(){return this.children[0]||null;}};}
function fakeDoc(){const stage=mkEl('div');return {stage:stage,createElement:mkEl,getElementById:id=>id==='stage'?stage:null};}
function text(e){return [e.textContent].concat(e.children.map(text)).join(' ');}
function rig(){
 const s=game(),doc=fakeDoc(),calls=[];
 const rt={document:doc,CityAPI:{},location:{search:'?game=on'},WorldGame3D:G3,__game:{state:()=>s},__game3d:{layout:()=>G3.layout(HOUSES),flyTo:id=>{calls.push(id);return true;}}};
 const ctrl=S.create(rt),proj=(x,y,z)=>[500+x*10,300+z*5-y],c={proj:proj,box(){c.boxes++;},D:[],boxes:0};
 return {s:s,doc:doc,ctrl:ctrl,c:c,calls:calls,proj:proj};}
test('describeHouse reports a house, its agents and its crown',()=>{
 const s=game(),d=S.describeHouse(s,'H0'),mine=s.agents.filter(a=>a.house==='H0');
 assert.equal(d.id,'H0');assert.equal(d.ev,'simulation');
 assert.equal(d.registry+d.sim,mine.length);assert.equal(d.alive+d.dead,mine.length);
 assert.equal(d.crown,!!(s.king&&s.king.house==='H0'));
 assert.ok(d.top.length>0&&d.top.length<=5);
 for(let i=1;i<d.top.length;i++)assert.ok(d.top[i-1].cap>=d.top[i].cap);
 assert.equal(S.describeHouse(s,'H99'),null);});
test('describeAgent labels registry figures as illustrations and marks the house leader',()=>{
 const s=game(),lead=S.describeAgent(s,s.houses[0].leader);
 assert.equal(lead.leader,true);assert.equal(lead.ev,'illustration');
 const sim=s.agents.find(a=>a.kind==='sim'),d=S.describeAgent(s,sim.id);
 assert.equal(d.ev,'simulation');assert.equal(d.leader,false);
 assert.equal(S.describeAgent(s,'nope'),null);});
test('pick returns the nearest point inside the radius and skips unprojectable points',()=>{
 const c=[{id:'A',pts:[[100,100],null]},{id:'B',pts:[null,[130,100]]}];
 assert.equal(S.pick(c,110,100),'A');assert.equal(S.pick(c,128,100),'B');assert.equal(S.pick(c,400,400),null);assert.equal(S.pick(c,120,100,5),null);});
test('a click on a house selects it, shows its card and draws a ring',()=>{
 const r=rig(),pos=G3.layout(HOUSES),p=r.proj(pos[2].x,.16+G3.height(r.s.houses[2])/2,pos[2].z);
 r.ctrl.click(p[0],p[1]);r.ctrl.frame(r.c);
 assert.deepEqual(r.ctrl.selection(),{house:'H2',agent:null});
 const t=text(r.doc.stage);assert.ok(t.includes(r.s.houses[2].name)&&t.includes('simulation'));assert.ok(r.c.boxes>=1);});
test('a click on empty space clears the selection and hides the card',()=>{
 const r=rig();r.ctrl.select({house:'H1'});assert.ok(text(r.doc.stage).includes(r.s.houses[1].name));
 r.ctrl.click(-900,-900);r.ctrl.frame(r.c);assert.equal(r.ctrl.selection(),null);
 assert.equal(r.doc.stage.children[0].style.display,'none');});
test('the card lists agents, opens one, goes back, flies and closes',()=>{
 const r=rig();r.ctrl.select({house:'H3'});
 const top=S.describeHouse(r.s,'H3').top[0];
 r.ctrl.hooks.agent(top.id);assert.deepEqual(r.ctrl.selection(),{house:'H3',agent:top.id});
 const t=text(r.doc.stage);assert.ok(t.includes(top.name));assert.ok(t.includes('illustration')||t.includes('simulation'));
 r.ctrl.hooks.back();assert.deepEqual(r.ctrl.selection(),{house:'H3',agent:null});
 r.ctrl.hooks.fly();assert.deepEqual(r.calls,['H3']);
 r.ctrl.hooks.close();assert.equal(r.ctrl.selection(),null);});
test('the frame hook is harmless before the game or the 3D layer is ready',()=>{
 const ctrl=S.create({document:fakeDoc(),location:{search:'?game=on'}});
 ctrl.click(1,1);ctrl.frame({proj(){return [0,0];}});assert.equal(ctrl.selection(),null);});
test('boot does nothing without ?game=on or without CityAPI, and registers one frame hook with both',()=>{
 const a={location:{search:''}};assert.equal(S.boot(a),null);assert.equal(a.__gameSelect.active(),false);
 const b={location:{search:'?game=on'},document:fakeDoc()};assert.equal(S.boot(b),null);assert.equal(b.__gameSelect.active(),false);
 const names=[],c={location:{search:'?game=on'},document:fakeDoc(),CityAPI:{onFrame:(n,f)=>{names.push(n);return true;}}};
 assert.ok(S.boot(c));assert.deepEqual(names,['game-select']);assert.equal(c.__gameSelect.active(),true);});
test('the source uses no network, eval, storage or innerHTML',()=>{
 const src=fs.readFileSync(path.join(root,'docs','world','game','select.js'),'utf8').replace(/\/\*[\s\S]*?\*\//,'');
 ['fetch(','XMLHttpRequest','WebSocket','eval(','localStorage','sessionStorage','innerHTML','document.write','child_process'].forEach(w=>assert.ok(!src.includes(w),'uses '+w));});
test('the page patcher inserts the loader once and refuses a missing anchor',()=>{
 const r=P.patch('<body>\n'+P.BEFORE+'\n</body>');assert.ok(r.changed&&r.html.includes('world/game/select.js'));
 assert.equal(P.patch(r.html).changed,false);assert.ok(P.patch('<body></body>').error);});
