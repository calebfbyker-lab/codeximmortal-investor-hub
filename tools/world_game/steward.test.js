'use strict';
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path'),Module=require('module');
const Patch=require('./patch_game_steward.js'),S=require('../../docs/world/game/select.js'),G3=require('../../docs/world/game/city3d.js'),REG=require('../../docs/crx-agents.json');
const root=path.join(__dirname,'..','..'),FILES=Patch.FILES;
const src={kernel:fs.readFileSync(FILES.kernel,'utf8'),panel:fs.readFileSync(FILES.panel,'utf8'),hud:fs.readFileSync(FILES.hud,'utf8')},patched=Patch.patch(src);
function load(text,file){const m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(path.dirname(file));m._compile(text,file);return m.exports;}
const G=load(patched.kernel,FILES.kernel);
function game(){const s=G.create({seed:1,registry:REG});for(let i=0;i<300;i++){G.step(s);G.bot(s);}return s;}
function parentOf(s){return s.items.find(i=>(i.status==='certified'||i.status==='tested')&&i.depth<s.tune.itemDepthCap&&i.children<s.tune.variantsPerParent);}
function rich(s,h){h.treasury=100000;h.fault=false;s.freeze.lab=false;G.act(s,{type:'setCap',house:h.id,cap:20});}
function mkEl(tag){return {tag:tag,style:{},children:[],textContent:'',value:'',attrs:{},ls:{},parentNode:null,id:'',
 appendChild(c){c.parentNode=this;this.children.push(c);return c;},
 removeChild(c){const i=this.children.indexOf(c);if(i>=0)this.children.splice(i,1);c.parentNode=null;return c;},
 setAttribute(k,v){this.attrs[k]=v;},addEventListener(t,f){(this.ls[t]=this.ls[t]||[]).push(f);},
 get firstChild(){return this.children[0]||null;}};}
function fakeDoc(){const stage=mkEl('div');return {stage:stage,createElement:mkEl,getElementById:id=>id==='stage'?stage:null};}
function text(e){return [e.textContent,e.value||''].concat(e.children.map(text)).join(' ');}
function rig(withAct){
 const s=game(),doc=fakeDoc(),rt={document:doc,location:{search:'?game=on'},WorldGame3D:G3,__game:{state:()=>s,render(){}},__game3d:{layout:()=>G3.layout(7),flyTo(){return true;}}};
 if(withAct)rt.__game.act=a=>G.act(s,a);
 return {s:s,doc:doc,ctrl:S.create(rt)};}
test('the patcher finds every anchor in the real files',()=>{assert.equal(patched.error,null);});
test('running the patcher twice changes nothing the second time',()=>{
 const again=Patch.patch({kernel:patched.kernel,panel:patched.panel,hud:patched.hud});
 assert.equal(again.error,null);assert.deepEqual(again.changed,{kernel:false,panel:false,hud:false});});
test('the patcher refuses a missing anchor and returns the text untouched',{skip:src.kernel.includes("case 'upgradeLab':")&&'kernel already patched'},()=>{
 const bad=src.kernel.replace('function design(s,h,staff){','function design(s,h){'),r=Patch.patch({kernel:bad,panel:src.panel,hud:src.hud});
 assert.ok(r.error);assert.equal(r.kernel,bad);});
test('the patched hud and panel carry the fixes',()=>{
 assert.ok(patched.hud.includes('N.rail.style.scrollbarWidth="none"'));assert.ok(patched.hud.includes('n.style.height="auto"'));
 assert.ok(patched.panel.includes('render:render,act:act'));});
test('upgradeLab raises the lab, charges the house and logs the cause',()=>{
 const s=game(),h=s.houses[0];rich(s,h);h.lab=1;
 const before=h.treasury,r=G.act(s,{type:'upgradeLab',house:'H0'});
 assert.equal(r.ok,true);assert.equal(h.lab,2);assert.equal(h.treasury,before-s.tune.labUpCost);
 assert.ok(s.log[s.log.length-1].cause.includes('level 2'));assert.deepEqual(G.problems(s),[]);});
test('upgradeLab says why it refuses',()=>{
 const s=game(),h=s.houses[0];rich(s,h);
 h.lab=5;assert.ok(G.act(s,{type:'upgradeLab',house:'H0'}).reason.includes('level 5'));
 h.lab=1;h.treasury=10;assert.ok(G.act(s,{type:'upgradeLab',house:'H0'}).reason.includes('needs'));
 h.treasury=100000;h.fault=true;assert.ok(G.act(s,{type:'upgradeLab',house:'H0'}).reason.includes('containment'));
 h.fault=false;s.freeze.lab=true;assert.ok(G.act(s,{type:'upgradeLab',house:'H0'}).reason.includes('frozen'));
 s.freeze.lab=false;assert.equal(G.act(s,{type:'upgradeLab',house:'H99'}).ok,false);assert.equal(h.lab,1);});
test('buildMesh builds once, charges the house, and refuses a second time or too little cash',()=>{
 const s=game(),h=s.houses[1];rich(s,h);h.mesh=false;
 const before=h.treasury,r=G.act(s,{type:'buildMesh',house:'H1'});
 assert.equal(r.ok,true);assert.equal(h.mesh,true);assert.equal(h.treasury,before-s.tune.meshCost);
 assert.ok(G.act(s,{type:'buildMesh',house:'H1'}).reason.includes('already'));
 const g=s.houses[2];g.mesh=false;g.treasury=1;assert.ok(G.act(s,{type:'buildMesh',house:'H2'}).reason.includes('needs'));
 assert.deepEqual(G.problems(s),[]);});
test('evolveItem makes a variant under the lineage caps',()=>{
 const s=game(),p=parentOf(s);assert.ok(p,'the game made no item to evolve');
 const h=s.houses.find(x=>x.id===p.house);rich(s,h);
 const kids=p.children,n=s.items.length,r=G.act(s,{type:'evolveItem',id:p.id});
 assert.equal(r.ok,true);assert.equal(p.children,kids+1);assert.equal(s.items.length,n+1);
 const c=s.items[s.items.length-1];
 assert.equal(c.parent,p.id);assert.equal(c.depth,p.depth+1);assert.equal(c.cls,p.cls);assert.equal(c.status,'draft');assert.equal(c.house,p.house);
 for(let i=0;i<40;i++){G.step(s);G.bot(s);}
 assert.deepEqual(G.problems(s),[]);});
test('evolveItem stops at the variant cap and refuses other items',()=>{
 const s=game(),p=parentOf(s),h=s.houses.find(x=>x.id===p.house);rich(s,h);
 const room=s.tune.variantsPerParent-p.children;let ok=0,last;
 for(let i=0;i<room+3;i++){last=G.act(s,{type:'evolveItem',id:p.id});if(last.ok)ok++;}
 assert.equal(ok,room);assert.ok(last.reason.includes('variants'));
 assert.equal(G.act(s,{type:'evolveItem',id:'nope'}).ok,false);
 p.status='recalled';assert.equal(G.act(s,{type:'evolveItem',id:p.id}).ok,false);
 assert.deepEqual(G.problems(s),[]);});
test('upgrade and evolve actions replay exactly',()=>{
 function run(){const s=G.create({seed:3,registry:REG});for(let i=0;i<120;i++){G.step(s);G.bot(s);if(i===60){s.houses[2].treasury=1000;G.act(s,{type:'upgradeLab',house:'H2'});G.act(s,{type:'buildMesh',house:'H2'});}}return JSON.stringify(s);}
 assert.equal(run(),run());});
test('an item card follows its lineage and offers Evolve for tested or certified items',()=>{
 const r=rig(true),p=parentOf(r.s),h=r.s.houses.find(x=>x.id===p.house);rich(r.s,h);
 assert.equal(G.act(r.s,{type:'evolveItem',id:p.id}).ok,true);
 const child=r.s.items[r.s.items.length-1],d=S.describeItem(r.s,child.id);
 assert.equal(d.chain[d.chain.length-1].id,child.id);assert.equal(d.chain[d.chain.length-2].id,p.id);
 assert.ok(S.describeItem(r.s,p.id).kids.some(k=>k.id===child.id));
 r.ctrl.select({house:p.house,item:p.id});assert.ok(text(r.doc.stage).includes('Evolve: order a variant'));
 assert.equal(S.describeItem(r.s,'nope'),null);});
test('the card shows steward buttons only when the game exposes act, and reports each result',()=>{
 const a=rig(false);a.ctrl.select({house:'H1'});assert.ok(!text(a.doc.stage).includes('Steward actions'));
 const r=rig(true),h=r.s.houses[1];rich(r.s,h);h.lab=1;h.mesh=false;
 r.ctrl.select({house:'H1'});const t=text(r.doc.stage);
 assert.ok(t.includes('Steward actions')&&t.includes('Raise Weapon Lab to level 2')&&t.includes('Build Space-Kinetic Mesh'));
 r.ctrl.hooks.act({type:'upgradeLab',house:'H1'},'Weapon Lab raised to level 2');
 assert.equal(h.lab,2);assert.ok(text(r.doc.stage).includes('Done: Weapon Lab raised to level 2'));
 h.treasury=0;r.ctrl.hooks.act({type:'upgradeLab',house:'H1'},'x');
 assert.ok(text(r.doc.stage).includes('Not done: needs'));assert.equal(h.lab,2);});
test('the proposal export is plain labeled text with no currency symbols',()=>{
 const s=game(),h=S.describeHouse(s,'H0'),a=S.proposalText(s,h,null),p=parentOf(s),b=S.proposalText(s,h,S.describeItem(s,p.id));
 [a,b].forEach(x=>{assert.ok(x.includes('SIMULATION PROPOSAL')&&x.includes('not canon'));assert.ok(!/[$\u20ac\u00a3\u00a5]/.test(x));assert.ok(x.includes('Reviewer decision'));});
 assert.ok(a.includes(h.name)&&b.includes(p.id));});
test('Export proposal text puts the text in the card',()=>{
 const r=rig(true);r.ctrl.select({house:'H0'});r.ctrl.hooks.exportText();
 assert.ok(text(r.doc.stage).includes('SIMULATION PROPOSAL'));r.ctrl.select({house:'H0'});assert.ok(!text(r.doc.stage).includes('SIMULATION PROPOSAL'));});
