/* Tests that the game 3D boot loads the road join and the renovation proposals once each, and only when they are missing. Pure logic; no browser. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const C3=require("../../docs/world/game/city3d.js");
function node(tag){const n={tag:tag,children:[],style:{},src:"",_t:"",
 appendChild(c){n.children.push(c);return c;},removeChild(c){n.children.splice(n.children.indexOf(c),1);return c;},get firstChild(){return n.children[0]||null;},addEventListener(){},
 set textContent(v){n._t=String(v);},get textContent(){return n._t;}};return n;}
function boot(extra){const body=node("body"),stage=node("div"),root=Object.assign({location:{search:"?game=on"},CityAPI:{onFrame(){return true;},flyTo(){}},
 document:{body:body,createElement:node,getElementById:id=>id==="stage"?stage:null},__game:{state:()=>null}},extra||{});C3.boot(root);return {root:root,body:body};}
const srcs=b=>b.children.map(c=>c.src);
test("with nothing loaded the boot adds the roads, the road join and the proposals scripts, once each",()=>{
 const b=boot();assert.deepEqual(srcs(b.body).sort(),["world/game/roadjoin.js","world/game/proposals.js","world/game/roads.js"].sort());});
test("a script that is already loaded is not added again",()=>{
 const b=boot({WorldRoads:{},WorldRoadJoin:{}});assert.deepEqual(srcs(b.body),["world/game/proposals.js"]);
 const c=boot({WorldRoads:{},WorldRoadJoin:{},WorldGameProposals:{}});assert.deepEqual(srcs(c.body),[]);});
test("without ?game=on nothing is loaded, and a page with no body still boots",()=>{
 const off=boot({location:{search:""}});assert.deepEqual(srcs(off.body),[]);
 const nb=boot();const root={location:{search:"?game=on"},CityAPI:{onFrame(){return true;},flyTo(){}},document:{createElement:node,getElementById:()=>null},__game:{state:()=>null}};
 assert.doesNotThrow(()=>C3.boot(root));assert.equal(root.__game3d.active(),true);});
