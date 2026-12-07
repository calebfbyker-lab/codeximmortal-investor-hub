"use strict";
const test=require("node:test"),assert=require("node:assert");
const Dock=require("../../docs/city-dock.js"),Con=require("../../docs/city-console.js");
function spy(search,state){const calls=[];const doc={readyState:state||"loading",getElementById(){calls.push("get");return null;},querySelector(){calls.push("query");return null;},createElement(){calls.push("create");throw new Error("must not build");},addEventListener(t){calls.push("listen:"+t);}};
 return {calls:calls,root:{location:{search:search},document:doc,CityEngine:{}}};}
function withNodes(fn){global.NODES=[];try{fn();}finally{delete global.NODES;}}
test("with ?game=on the sandbox dock does not start at all",function(){
 withNodes(function(){["?game=on&seed=3","?layers=on&game=on","?game=on&sim3d=on","?x=1&game=on&y=2"].forEach(function(q){const s=spy(q);Dock.boot(s.root);assert.deepEqual(s.calls,[],q);assert.equal(s.root.__dock,undefined,q);});});});
test("without game=on the dock still waits for the page to load, as before",function(){
 withNodes(function(){["","?layers=on","?game=off","?gamer=on","?sim3d=on"].forEach(function(q){const s=spy(q);Dock.boot(s.root);assert.deepEqual(s.calls,["listen:DOMContentLoaded"],q);});});});
test("a root with no location still behaves as before",function(){
 withNodes(function(){const s=spy("");delete s.root.location;Dock.boot(s.root);assert.deepEqual(s.calls,["listen:DOMContentLoaded"]);});});
test("the console builds nothing when the dock was not built, so ?game=on shows no sandbox console either",function(){
 withNodes(function(){const s=spy("?game=on","complete");Dock.boot(s.root);Con.boot(s.root);assert.deepEqual(s.calls,[]);assert.equal(s.root.__console,undefined);});});
