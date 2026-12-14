'use strict';
/* patch_game_steward.js: adds steward upgrade and evolve actions and two HUD fixes with exact, anchored edits, so no file is rewritten.
   kernel.js: steward actions upgradeLab, buildMesh and evolveItem (the lab design routine takes an optional forced parent).
   panel.js: exposes its act function as window.__game.act, so the actions are saved and replayed like the panel's own buttons.
   lots/ui/hud.js: hides the portrait rail's scrollbar so its second column is not cut off, and lets the toast box fit its text.
   Every anchor in all three files is checked first. It writes nothing unless every anchor is found exactly once (or its edit is already present), so it can be run twice safely.
   Run from the repo root: node tools/world_game/patch_game_steward.js */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','..');
const FILES={kernel:path.join(ROOT,'docs','world','game','kernel.js'),panel:path.join(ROOT,'docs','world','game','panel.js'),hud:path.join(ROOT,'docs','world','lots','ui','hud.js')};
const NEWCASES=String.raw`case 'upgradeLab':h=s.houses[Number(String(a.house).slice(1))];if(!h)return {ok:false,reason:'unknown house'};if(s.freeze.lab)return {ok:false,reason:'the lab is frozen by the steward'};if(h.fault)return {ok:false,reason:'clear the containment fault first'};if(h.lab>=5)return {ok:false,reason:'the Weapon Lab is already at level 5'};n=Math.round(t.labUpCost*h.lab);if(h.treasury<n)return {ok:false,reason:'needs '+n+' Codex cash and the house has '+Math.floor(h.treasury)};h.treasury-=n;h.lab++;log(s,'build',h.id,'steward raised the Weapon Lab of '+h.name+' to level '+h.lab+' for '+n+' Codex cash');return {ok:true}; case 'buildMesh':h=s.houses[Number(String(a.house).slice(1))];if(!h)return {ok:false,reason:'unknown house'};if(h.mesh)return {ok:false,reason:'the house already has a Space-Kinetic Mesh watch station'};n=Math.round(t.meshCost);if(h.treasury<n)return {ok:false,reason:'needs '+n+' Codex cash and the house has '+Math.floor(h.treasury)};h.treasury-=n;h.mesh=true;log(s,'build',h.id,'steward built a Space-Kinetic Mesh watch station for '+h.name+' for '+n+' Codex cash');return {ok:true}; case 'evolveItem':it=itemById(s,a.id);if(!it||(it.status!=='tested'&&it.status!=='certified'))return {ok:false,reason:'only a tested or certified item can be evolved'};if(s.freeze.lab)return {ok:false,reason:'the lab is frozen by the steward'};h=hh(s,it.house);if(h.fault)return {ok:false,reason:'clear the containment fault first'};if(it.depth>=t.itemDepthCap)return {ok:false,reason:'this lineage is at the depth cap of '+t.itemDepthCap};if(it.children>=t.variantsPerParent)return {ok:false,reason:'this item already has '+t.variantsPerParent+' variants'};if(owned(s,h.id)>=capOf(s,h.id))return {ok:false,reason:'the arsenal is full at '+capOf(s,h.id)};if(h.treasury<t.designCost)return {ok:false,reason:'needs '+t.designCost+' Codex cash and the house has '+Math.floor(h.treasury)};k=simAlive(s,h);if(!k.length)return {ok:false,reason:'no simulation agent is alive to staff the lab'};design(s,h,k,it);log(s,'design',it.id,'steward ordered a variant of '+it.id);return {ok:true}; `;
const KERNEL_EDITS=[
 {id:'design takes a forced parent',marker:'function design(s,h,staff,forced){',from:'function design(s,h,staff){',to:'function design(s,h,staff,forced){'},
 {id:'design uses the forced parent',marker:'if(forced){parent=forced;',from:String.raw`if(cand.length&&R(s,salt+1)<0.6)parent=cand[Math.floor(R(s,salt+2)*cand.length)];`,to:String.raw`if(forced){parent=forced;cls=forced.cls;salt+=s.next.item*7;}else if(cand.length&&R(s,salt+1)<0.6)parent=cand[Math.floor(R(s,salt+2)*cand.length)];`},
 {id:'steward cases',marker:"case 'upgradeLab':",from:String.raw`case "freeze":`,to:NEWCASES+String.raw`case "freeze":`}];
const PANEL_EDITS=[
 {id:'expose act',marker:'render:render,act:act',from:String.raw`W.__game={state:function(){return s;},render:render,select:function(id){selHouse=id;render();}};`,to:String.raw`W.__game={state:function(){return s;},render:render,act:act,select:function(id){selHouse=id;render();}};`}];
const HUD_EDITS=[
 {id:'rail scrollbar',marker:'N.rail.style.scrollbarWidth',from:String.raw`N.rail.style.overflowY="auto";}else N.rail.style.overflowY="hidden";`,to:String.raw`N.rail.style.overflowY="auto";N.rail.style.scrollbarWidth="none";}else N.rail.style.overflowY="hidden";`},
 {id:'toast height',marker:'n.style.height="auto"',from:String.raw`n.style.height=Math.round(r.h)+"px";});`,to:String.raw`n.style.height=Math.round(r.h)+"px";if(p[0]==="toasts"){n.style.height="auto";n.style.maxHeight=Math.round(r.h)+"px";}});`}];
function count(s,t){return s.split(t).length-1;}
function applyEdits(text,edits,name,out){
 let t=text;
 for(const e of edits){
  if(t.indexOf(e.marker)>=0)continue;
  const n=count(t,e.from);
  if(n!==1){out.error=name+': the anchor for '+e.id+' was found '+n+' times, expected 1';return text;}
  t=t.replace(e.from,function(){return e.to;});out.changed[name]=true;}
 return t;}
function patch(texts){
 const out={kernel:texts.kernel,panel:texts.panel,hud:texts.hud,changed:{kernel:false,panel:false,hud:false},error:null},next={};
 [['kernel',KERNEL_EDITS],['panel',PANEL_EDITS],['hud',HUD_EDITS]].forEach(function(p){if(!out.error)next[p[0]]=applyEdits(texts[p[0]],p[1],p[0],out);});
 if(!out.error){try{Object.keys(next).forEach(function(k){new Function(next[k]);});}catch(e){out.error='a patched file does not parse: '+e.message;}}
 if(out.error){out.changed={kernel:false,panel:false,hud:false};return out;}
 out.kernel=next.kernel;out.panel=next.panel;out.hud=next.hud;return out;}
module.exports={patch:patch,FILES:FILES};
if(require.main===module){
 const texts={};Object.keys(FILES).forEach(function(k){texts[k]=fs.readFileSync(FILES[k],'utf8');});
 const r=patch(texts);
 if(r.error){console.error('patch_game_steward: '+r.error+'. Nothing was written.');process.exit(1);}
 const names=Object.keys(FILES).filter(function(k){return r.changed[k];});
 if(!names.length){console.log('patch_game_steward: already patched, nothing to do.');process.exit(0);}
 names.forEach(function(k){fs.writeFileSync(FILES[k],r[k]);});
 console.log('patch_game_steward: patched '+names.join(', '));}
