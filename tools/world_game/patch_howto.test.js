"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),P=require("./patch_howto.js");
const FIX='/* panel header. Tests: node --test "tools/world_game/*.test.js" */\n(function(){\n"use strict";\nfunction start(){\n sec.appendChild(el("p",G.BANNER+" Codex cash is a simulation score, not money. Registry figures are illustrations, not running agents. The houses are also drawn in violet beside their districts in the 3D city above; use Fly to move the camera to one.","margin:0 0 8px;font-size:13px"));\n var ctl=el("div",null,"margin-bottom:6px");\n}\n})();\n';
test("the how-to block lands after the intro paragraph and parses",()=>{
 const r=P.patch(FIX);
 assert.equal(r.error,null);
 assert.ok(r.changes.indexOf("inserted the how-to-play block")>=0);
 const i=r.text.indexOf(P.INTRO);
 assert.ok(r.text.indexOf("How to play (the steward role)")>i,"the block follows the intro");
 assert.ok(r.text.indexOf("var ctl")>r.text.indexOf("sec.appendChild(how);"),"the rest of start() is untouched");
 new Function(r.text);});
test("patching twice changes nothing the second time",()=>{
 const once=P.patch(FIX);const twice=P.patch(once.text);
 assert.equal(twice.changes.length,0);assert.equal(twice.text,once.text);});
test("a panel without the anchor is refused, not mangled",()=>{
 const r=P.patch("(function(){var noPanel=true;})();\n");
 assert.equal(r.error!==null,true);assert.equal(r.text,"(function(){var noPanel=true;})();\n");});
